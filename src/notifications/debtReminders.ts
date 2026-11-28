import * as Notifications from 'expo-notifications';
import { colors } from '../theme/colors';
import type { Debt } from '../types/debt';
import { formatCurrency, localDateString } from '../utils/debtFormatting';

const CHANNEL_ID = 'debt-reminders';
const REMINDER_KIND = 'debt-due-date';
const REMINDER_HOUR = 9;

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
    description: 'Lembretes das pendências que vencem hoje',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: colors.primary,
  });
}

export async function cancelDebtReminder(debtId: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const reminders = scheduled.filter((notification) => {
    const data = notification.content.data;
    return data?.kind === REMINDER_KIND && data?.debtId === debtId;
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
  await cancelDebtReminder(debt.id);
  if (debt.status !== 'open') return 'not-needed';

  const [year, month, day] = debt.dueDate.split('-').map(Number);
  const reminderDate = new Date(year, month - 1, day, REMINDER_HOUR, 0, 0, 0);
  if (!Number.isFinite(reminderDate.getTime()) || debt.dueDate < localDateString()) {
    return 'not-needed';
  }
  if (reminderDate.getTime() <= Date.now()) {
    return 'time-passed';
  }

  await ensureReminderChannel();
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted') {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (permission.status !== 'granted') return 'permission-denied';

  const creditor = debt.creditor ? ` para ${debt.creditor}` : '';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Hoje vence uma pendência',
      body: `${debt.title}${creditor} · ${formatCurrency(debt.amountCents)}`,
      sound: 'default',
      color: colors.primary,
      data: {
        kind: REMINDER_KIND,
        debtId: debt.id,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: reminderDate,
      channelId: CHANNEL_ID,
    },
  });

  return 'scheduled';
}
