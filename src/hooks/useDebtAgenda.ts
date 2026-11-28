import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  createDebt,
  deleteDebt,
  listDebts,
  setDebtStatus,
  updateDebt,
} from '../database/debtRepository';
import {
  cancelDebtReminder,
  syncDebtReminder,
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
    }, []),
  );

  const openCount = useMemo(
    () => debts.filter((debt) => debt.status === 'open').length,
    [debts],
  );
  const paidCount = debts.length - openCount;
  const visibleDebts = useMemo(
    () => debts.filter((debt) => debt.status === mode),
    [debts, mode],
  );

  async function saveDebt(draft: DebtDraft, editingDebt: Debt | null) {
    let savedDebt: Debt;
    if (editingDebt) {
      await updateDebt(editingDebt.id, draft);
      savedDebt = { ...editingDebt, ...draft };
    } else {
      const id = await createDebt(draft);
      savedDebt = {
        ...draft,
        id,
        status: 'open',
        paidAt: null,
      };
    }

    await refresh();
    try {
      handleReminderResult(await syncDebtReminder(savedDebt));
    } catch {
      showReminderError();
    }
  }

  function togglePaid(debt: Debt) {
    const nextStatus = debt.status === 'paid' ? 'open' : 'paid';
    const message =
      nextStatus === 'paid'
        ? `Marcar “${debt.title}” como paga?`
        : `Reabrir “${debt.title}” na sua agenda?`;

    Alert.alert('Atualizar dívida', message, [
      { text: 'Agora não', style: 'cancel' },
      {
        text: nextStatus === 'paid' ? 'Marcar como paga' : 'Reabrir',
        onPress: () => {
          void setDebtStatus(debt.id, nextStatus)
            .then(async () => {
              await refresh();
              const updatedDebt: Debt = {
                ...debt,
                status: nextStatus,
                paidAt: nextStatus === 'paid' ? new Date().toISOString() : null,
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

  function confirmDelete(debt: Debt) {
    Alert.alert('Excluir dívida', `“${debt.title}” será removida da agenda.`, [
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
    openCount,
    paidCount,
    loading,
    loadError,
    refresh,
    saveDebt,
    togglePaid,
    confirmDelete,
  };
}

function handleReminderResult(result: DebtReminderResult) {
  if (result === 'permission-denied') {
    Alert.alert(
      'Ative os lembretes',
      'A dívida foi salva, mas o Android não autorizou notificações. Você pode ativá-las nas configurações do app.',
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
      'A dívida foi salva, mas o horário das 09:00 de hoje já passou.',
    );
  }
}

function showReminderError() {
  Alert.alert(
    'Lembrete não agendado',
    'A dívida foi salva, mas o lembrete não pôde ser programado.',
  );
}

function showStorageError() {
  Alert.alert(
    'Não foi possível atualizar',
    'Não foi possível concluir agora. Tente novamente.',
  );
}
