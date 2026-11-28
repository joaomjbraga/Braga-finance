import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  clearCompletedHistory as removeCompletedHistory,
  createDebt,
  deleteDebt,
  addDebtPayment,
  listDebts,
  reverseDebtPayment,
  setDebtStatus,
  stopRecurringRule,
  updateDebt,
  updateInstallmentPlan,
} from '../database/debtRepository';
import {
  cancelDebtReminder,
  cancelDebtReminders,
  syncDebtReminder,
  syncDebtReminders,
} from '../notifications/debtReminders';
import type { DebtReminderResult } from '../notifications/debtReminders';
import type { Debt, DebtDraft, DebtStatus } from '../types/debt';
import { formatCurrency, localDateString } from '../utils/debtFormatting';

export function useDebtAgenda(mode: DebtStatus) {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const refresh = useCallback(async () => {
    const savedDebts = await listDebts();
    setDebts(savedDebts);
    setLoadError(false);
    return savedDebts;
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isFocused = true;

      listDebts()
        .then((savedDebts) => {
          if (isFocused) {
            setDebts(savedDebts);
            setLoadError(false);
            if (mode === 'open') {
              void syncDebtReminders(savedDebts, {
                requestPermission: false,
                replaceExisting: false,
              }).catch(showReminderError);
            }
          }
        })
        .catch(() => {
          if (isFocused) setLoadError(true);
        })
        .finally(() => {
          if (isFocused) setLoading(false);
        });

      return () => {
        isFocused = false;
      };
    }, [mode]),
  );

  const visibleDebts = useMemo(
    () =>
      mode === 'open'
        ? debts.filter(
            (debt) => debt.status === 'open' || debt.status === 'partial',
          )
        : debts.filter((debt) => debt.status === mode),
    [debts, mode],
  );

  async function saveDebt(
    draft: DebtDraft,
    editingDebt: Debt | null,
    installmentPlan?: Debt[],
  ) {
    let savedDebts: Debt[];
    if (installmentPlan?.length) {
      const groupId = installmentPlan[0].installmentGroupId;
      if (!groupId) throw new Error('Installment plan group is missing.');
      savedDebts = await updateInstallmentPlan(groupId, draft);
    } else if (editingDebt) {
      await updateDebt(editingDebt.id, draft);
      savedDebts = [{ ...editingDebt, ...draft }];
    } else {
      savedDebts = await createDebt(draft);
    }

    const refreshedDebts = await refresh();
    const savedIds = new Set(savedDebts.map((savedDebt) => savedDebt.id));
    const reminderDebts = refreshedDebts.filter(
      (savedDebt) =>
        savedIds.has(savedDebt.id) ||
        Boolean(savedDebt.recurrenceId),
    );
    try {
      await cancelDebtReminders([...savedIds]);
      handleReminderResult(
        await syncDebtReminders(reminderDebts, { replaceExisting: false }),
      );
    } catch {
      showReminderError();
    }
  }

  async function registerPayment(
    debt: Debt,
    amountCents: number,
    paidAt: string,
    notes: string,
  ) {
    await addDebtPayment(debt.id, amountCents, paidAt, notes);
    const refreshedDebts = await refresh();
    const updatedDebt = refreshedDebts.find((item) => item.id === debt.id);
    if (updatedDebt) {
      try {
        handleReminderResult(await syncDebtReminder(updatedDebt));
      } catch {
        showReminderError();
      }
    }
  }

  function undoPayment(debt: Debt, paymentId?: string) {
    const payment =
      paymentId
        ? debt.payments.find(
            (item) => item.id === paymentId && !item.reversedAt,
          )
        : [...debt.payments]
            .reverse()
            .find((item) => !item.reversedAt);
    if (!payment) return;

    Alert.alert(
      'Estornar pagamento?',
      `${formatCurrency(payment.amountCents)} será removido do saldo, mas o registro permanecerá no histórico.`,
      [
        { text: 'Manter', style: 'cancel' },
        {
          text: 'Estornar',
          style: 'destructive',
          onPress: () => {
            void reverseDebtPayment(debt.id, payment.id)
              .then(async () => {
                const refreshedDebts = await refresh();
                const updatedDebt = refreshedDebts.find(
                  (item) => item.id === debt.id,
                );
                if (updatedDebt) {
                  try {
                    handleReminderResult(await syncDebtReminder(updatedDebt));
                  } catch {
                    showReminderError();
                  }
                }
              })
              .catch(showStorageError);
          },
        },
      ],
    );
  }

  function stopRecurrence(debt: Debt) {
    if (!debt.recurrenceId || !debt.recurrenceActive) return;
    const recurrenceId = debt.recurrenceId;

    Alert.alert(
      'Parar recorrência mensal?',
      'Novos meses deixarão de ser gerados. Pendências futuras já criadas e com pagamentos registrados serão preservadas.',
      [
        { text: 'Continuar recorrendo', style: 'cancel' },
        {
          text: 'Parar recorrência',
          style: 'destructive',
          onPress: () => {
            void stopRecurringRule(recurrenceId, debt.id)
              .then(async (removedIds) => {
                await refresh();
                await cancelDebtReminders(removedIds).catch(showReminderError);
                Alert.alert(
                  'Recorrência encerrada',
                  'A pendência atual foi mantida e novos meses não serão criados.',
                );
              })
              .catch(showStorageError);
          },
        },
      ],
    );
  }

  async function clearCompletedDebtHistory(): Promise<{
    removedCount: number;
    reminderCleanupFailed: boolean;
  }> {
    const removedIds = await removeCompletedHistory();
    await refresh();
    let reminderCleanupFailed = false;
    try {
      await cancelDebtReminders(removedIds);
    } catch {
      reminderCleanupFailed = true;
    }
    return { removedCount: removedIds.length, reminderCleanupFailed };
  }

  function togglePaid(debt: Debt) {
    if (debt.status === 'paid') {
      undoPayment(debt);
      return;
    }
    const isCancelled = debt.status === 'cancelled';
    const nextStatus = isCancelled ? 'open' : 'paid';
    const message = isCancelled
      ? `Reativar “${debt.title}” na sua agenda?`
      : `Registrar um pagamento de ${formatCurrency(debt.remainingCents)} e quitar “${debt.title}”?`;

    Alert.alert(isCancelled ? 'Reativar parcela' : 'Quitar saldo restante', message, [
      { text: 'Agora não', style: 'cancel' },
      {
        text: isCancelled ? 'Reativar' : 'Registrar pagamento',
        onPress: () => {
          void (isCancelled
            ? setDebtStatus(debt.id, nextStatus)
            : addDebtPayment(
                debt.id,
                debt.remainingCents,
                localDateString(),
                '',
              ))
            .then(async () => {
              const refreshedDebts = await refresh();
              const updatedDebt = refreshedDebts.find(
                (item) => item.id === debt.id,
              );
              if (!updatedDebt) return;
              try {
                handleReminderResult(await syncDebtReminder(updatedDebt));
              } catch {
                showReminderError();
              }
            })
            .catch(showStorageError);
        },
      },
    ]);
  }

  function cancelInstallment(debt: Debt) {
    if (
      !debt.installmentGroupId ||
      (debt.status !== 'open' && debt.status !== 'partial')
    ) {
      return;
    }

    Alert.alert(
      'Cancelar parcela',
      `A parcela ${debt.installmentNumber} de ${debt.installmentCount} ficará no histórico como cancelada.`,
      [
        { text: 'Manter', style: 'cancel' },
        {
          text: 'Cancelar parcela',
          style: 'destructive',
          onPress: () => {
            void setDebtStatus(debt.id, 'cancelled')
              .then(async () => {
                await refresh();
                try {
                  await syncDebtReminder({
                    ...debt,
                    status: 'cancelled',
                    cancelledAt: new Date().toISOString(),
                  });
                } catch {
                  showReminderError();
                }
              })
              .catch(showStorageError);
          },
        },
      ],
    );
  }

  function confirmDelete(debt: Debt) {
    if (debt.installmentGroupId) {
      if (debt.status === 'open' || debt.status === 'partial') {
        cancelInstallment(debt);
      }
      return;
    }

    Alert.alert('Excluir pendência', `“${debt.title}” será removida da agenda.`, [
      { text: 'Manter', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => {
          void deleteDebt(debt.id)
            .then(async () => {
              await refresh();
              await cancelDebtReminder(debt.id).catch(showReminderError);
            })
            .catch(showStorageError);
        },
      },
    ]);
  }

  return {
    debts,
    visibleDebts,
    loading,
    loadError,
    refresh,
    saveDebt,
    registerPayment,
    undoPayment,
    stopRecurrence,
    clearCompletedDebtHistory,
    togglePaid,
    cancelInstallment,
    confirmDelete,
  };
}

function handleReminderResult(result: DebtReminderResult) {
  if (result === 'permission-denied') {
    Alert.alert(
      'Ative os lembretes',
      'Os registros foram salvos, mas o Android não autorizou notificações. Você pode ativá-las nas configurações do app.',
      [
        { text: 'Agora não', style: 'cancel' },
        {
          text: 'Abrir configurações',
          onPress: () => {
            void Linking.openSettings().catch(showReminderError);
          },
        },
      ],
    );
  } else if (result === 'time-passed') {
    Alert.alert(
      'Lembrete não agendado',
      'O registro foi salvo, mas o horário das 09:00 de hoje já passou.',
    );
  }
}

function showReminderError() {
  Alert.alert(
    'Lembrete não agendado',
    'Os registros foram salvos, mas os lembretes não puderam ser programados.',
  );
}

function showStorageError() {
  Alert.alert(
    'Não foi possível atualizar',
    'Não foi possível concluir agora. Tente novamente.',
  );
}
