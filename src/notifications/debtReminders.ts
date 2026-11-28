import * as Notifications from 'expo-notifications';
import { colors } from '../theme/colors';
import type { Debt } from '../types/debt';
import { formatCurrency, localDateString } from '../utils/debtFormatting';

const CHANNEL_ID = 'debt-reminders';
const REMINDER_KIND = 'debt-due-date';
const REMINDER_HOUR = 9;
const REMINDER_OFFSETS = [1, 0] as const;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type DebtReminderResult =
  | 'scheduled'
  | 'permission-denied'
  | 'time-passed'
  | 'not-needed';

async function ensureReminderChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Vencimentos',
    description: 'Lembretes na véspera e no dia do vencimento',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: colors.primary,
  });
}

export async function cancelDebtReminder(debtId: string): Promise<void> {
  await cancelDebtReminders([debtId]);
}

export async function cancelDebtReminders(debtIds: string[]): Promise<void> {
  if (!debtIds.length) return;

  const debtIdSet = new Set(debtIds);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const reminders = scheduled.filter((notification) => {
    const data = notification.content.data;
    return (
      data?.kind === REMINDER_KIND &&
      debtIdSet.has(String(data.debtId))
    );
  });

  await Promise.all(
    reminders.map((notification) =>
      Notifications.cancelScheduledNotificationAsync(notification.identifier),
    ),
  );
}

export async function syncDebtReminder(
  debt: Debt,
): Promise<DebtReminderResult> {
  return syncDebtReminders([debt]);
}

export async function syncDebtReminders(
  debts: Debt[],
  options: { requestPermission?: boolean; replaceExisting?: boolean } = {},
): Promise<DebtReminderResult> {
  const { requestPermission = true, replaceExisting = true } = options;
  if (!debts.length) return 'not-needed';

  const debtIds = new Set(debts.map((debt) => debt.id));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existing = scheduled.filter((notification) => {
    const data = notification.content.data;
    return data?.kind === REMINDER_KIND && debtIds.has(String(data.debtId));
  });

  if (replaceExisting) {
    await Promise.all(
      existing.map((notification) =>
        Notifications.cancelScheduledNotificationAsync(notification.identifier),
      ),
    );
  }

  const existingOffsets = new Map<string, Set<number>>();
  for (const notification of existing) {
    const data = notification.content.data;
    const debtId = String(data?.debtId);
    const offsets = existingOffsets.get(debtId) ?? new Set<number>();
    offsets.add(Number(data?.reminderOffsetDays ?? 0));
    existingOffsets.set(debtId, offsets);
  }

  const now = Date.now();
  const today = localDateString();
  let dueTodayTimePassed = false;
  const reminders: Array<{ debt: Debt; offset: number; date: Date }> = [];

  for (const debt of debts) {
    if (
      (debt.status !== 'open' && debt.status !== 'partial') ||
      debt.dueDate < today
    ) {
      continue;
    }

    const [year, month, day] = debt.dueDate.split('-').map(Number);
    const dueDate = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (
      !Number.isFinite(dueDate.getTime()) ||
      localDateString(dueDate) !== debt.dueDate
    ) {
      continue;
    }

    for (const offset of REMINDER_OFFSETS) {
      if (!replaceExisting && existingOffsets.get(debt.id)?.has(offset)) continue;

      const reminderDate = new Date(
        year,
        month - 1,
        day - offset,
        REMINDER_HOUR,
        0,
        0,
        0,
      );
      if (reminderDate.getTime() <= now) {
        if (offset === 0 && debt.dueDate === today) {
          dueTodayTimePassed = true;
        }
        continue;
      }

      reminders.push({ debt, offset, date: reminderDate });
    }
  }

  if (!reminders.length) {
    return dueTodayTimePassed ? 'time-passed' : 'not-needed';
  }

  await ensureReminderChannel();
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted' && requestPermission) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (permission.status !== 'granted') return 'permission-denied';

  await Promise.all(
    reminders.map(({ debt, offset, date }) => {
      const creditor = debt.creditor ? ` para ${debt.creditor}` : '';
      const installment =
        debt.installmentCount > 1
          ? `Parcela ${debt.installmentNumber} de ${debt.installmentCount} · `
          : '';

      return Notifications.scheduleNotificationAsync({
        content: {
          title:
            offset === 1
              ? 'Amanhã vence uma pendência'
              : 'Hoje vence uma pendência',
          body: `${installment}${debt.title}${creditor} · ${formatCurrency(debt.amountCents)}`,
          sound: 'default',
          color: colors.primary,
          data: {
            kind: REMINDER_KIND,
            debtId: debt.id,
            reminderOffsetDays: offset,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
          channelId: CHANNEL_ID,
        },
      });
    }),
  );

  return 'scheduled';
}
