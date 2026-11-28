import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  clearCompletedHistory as removeCompletedHistory,
  createDebt,
  deleteDebt,
  listDebts,
  setDebtStatus,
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

export function useDebtAgenda(mode: DebtStatus) {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const refresh = useCallback(async () => {
    const savedDebts = await listDebts();
    setDebts(savedDebts);
    setLoadError(false);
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
    () => debts.filter((debt) => debt.status === mode),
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

    await refresh();
    try {
      handleReminderResult(await syncDebtReminders(savedDebts));
    } catch {
      showReminderError();
    }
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
    const nextStatus =
      debt.status === 'cancelled'
        ? 'open'
        : debt.status === 'paid'
          ? 'open'
          : 'paid';
    const message = debt.status === 'cancelled'
      ? `Reativar “${debt.title}” na sua agenda?`
      : nextStatus === 'paid'
        ? `Marcar “${debt.title}” como paga?`
        : `Reabrir “${debt.title}” na sua agenda?`;
    const actionLabel =
      debt.status === 'cancelled'
        ? 'Reativar'
        : nextStatus === 'paid'
          ? 'Marcar como paga'
          : 'Reabrir';

    Alert.alert('Atualizar pendência', message, [
      { text: 'Agora não', style: 'cancel' },
      {
        text: actionLabel,
        onPress: () => {
          void setDebtStatus(debt.id, nextStatus)
            .then(async () => {
              await refresh();
              const updatedDebt: Debt = {
                ...debt,
                status: nextStatus,
                paidAt: nextStatus === 'paid' ? new Date().toISOString() : null,
                cancelledAt: null,
              };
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
    if (!debt.installmentGroupId || debt.status !== 'open') return;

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
      if (debt.status === 'open') {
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
