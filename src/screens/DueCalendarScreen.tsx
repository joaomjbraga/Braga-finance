import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DebtListState } from '../components/DebtListState';
import { useDebtAgenda } from '../hooks/useDebtAgenda';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import {
  formatCurrency,
  formatDate,
  getDebtTiming,
  localDateString,
} from '../utils/debtFormatting';

const WEEKDAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

export function DueCalendarScreen() {
  const router = useRouter();
  const {
    debts,
    loading,
    loadError,
    refresh,
  } = useDebtAgenda('open');
  const [selectedDate, setSelectedDate] = useState(localDateString());
  const [monthStart, setMonthStart] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const today = localDateString();
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const monthLabel = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(monthStart);
  const capitalizedMonthLabel =
    monthLabel.charAt(0).toLocaleUpperCase('pt-BR') + monthLabel.slice(1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  const calendarCells = Array.from(
    { length: firstWeekday + daysInMonth },
    (_, index) => (index < firstWeekday ? null : index - firstWeekday + 1),
  );
  const debtsByDate = useMemo(() => {
    const result: Record<string, Debt[]> = {};
    for (const debt of debts) {
      if (debt.status === 'cancelled') continue;
      (result[debt.dueDate] ??= []).push(debt);
    }
    return result;
  }, [debts]);
  const selectedDebts = [...(debtsByDate[selectedDate] ?? [])].sort((a, b) => {
    if (a.status === 'paid' && b.status !== 'paid') return 1;
    if (a.status !== 'paid' && b.status === 'paid') return -1;
    return a.title.localeCompare(b.title, 'pt-BR');
  });
  const monthDebts = debts.filter(
    (debt) =>
      debt.status !== 'cancelled' &&
      debt.dueDate.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`),
  );
  const outstandingMonthDebts = monthDebts.filter(
    (debt) => debt.status !== 'paid',
  );
  const monthOutstandingCents = outstandingMonthDebts.reduce(
    (total, debt) => total + debt.remainingCents,
    0,
  );

  function changeMonth(offset: number) {
    const nextMonth = new Date(year, month + offset, 1);
    const selectedDay = Number(selectedDate.slice(8, 10));
    const lastDay = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth() + 1,
      0,
    ).getDate();
    const nextDate = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth(),
      Math.min(selectedDay, lastDay),
    );
    setMonthStart(nextMonth);
    setSelectedDate(localDateString(nextDate));
  }

  function retryLoading() {
    void refresh().catch(() => {
      Alert.alert(
        'Não foi possível atualizar',
        'Não foi possível carregar os vencimentos. Tente novamente.',
      );
    });
  }

  function openDebt(debt: Debt) {
    router.push({
      pathname: '/debt/[id]',
      params: { id: debt.id },
    });
  }

  const selectedDateLabel = new Date(
    `${selectedDate}T12:00:00`,
  ).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.kicker}>SUA AGENDA</Text>
            <Text style={styles.title}>Vencimentos</Text>
          </View>

          <View style={styles.calendarCard}>
            <View style={styles.monthHeader}>
              <View style={styles.monthCopy}>
                <Text style={styles.monthTitle}>{capitalizedMonthLabel}</Text>
                <Text style={styles.monthSummary}>
                  {outstandingMonthDebts.length}{' '}
                  {outstandingMonthDebts.length === 1
                    ? 'pendência em aberto'
                    : 'pendências em aberto'}
                  {' · '}
                  {formatCurrency(monthOutstandingCents)}
                </Text>
              </View>
              <View style={styles.monthControls}>
                <MonthButton
                  accessibilityLabel="Mês anterior"
                  icon="chevron-back"
                  onPress={() => changeMonth(-1)}
                />
                <MonthButton
                  accessibilityLabel="Próximo mês"
                  icon="chevron-forward"
                  onPress={() => changeMonth(1)}
                />
              </View>
            </View>

            <View style={styles.weekdays}>
              {WEEKDAYS.map((weekday, index) => (
                <Text key={`${weekday}-${index}`} style={styles.weekday}>
                  {weekday}
                </Text>
              ))}
            </View>
            <View style={styles.daysGrid}>
              {calendarCells.map((day, index) => {
                if (day === null) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />;
                }

                const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayDebts = debtsByDate[date] ?? [];
                const selected = date === selectedDate;
                const isToday = date === today;

                return (
                  <Pressable
                    key={date}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatDate(date)}, ${dayDebts.length} vencimentos`}
                    accessibilityState={{ selected }}
                    onPress={() => setSelectedDate(date)}
                    style={styles.dayCell}
                  >
                    <View
                      style={[
                        styles.dayButton,
                        isToday && styles.todayButton,
                        selected && styles.selectedDayButton,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNumber,
                          isToday && styles.todayNumber,
                          selected && styles.selectedDayNumber,
                        ]}
                      >
                        {day}
                      </Text>
                      <View style={styles.markers}>
                        {dayDebts.slice(0, 3).map((debt) => (
                          <View
                            key={debt.id}
                            style={[
                              styles.marker,
                              { backgroundColor: markerColor(debt) },
                            ]}
                          />
                        ))}
                        {dayDebts.length > 3 ? (
                          <Text style={styles.moreMarker}>
                            +{dayDebts.length - 3}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.legend}>
              <LegendItem color={colors.primaryLight} label="Em aberto" />
              <LegendItem color={colors.warningInk} label="Parcial" />
              <LegendItem color={colors.muted} label="Quitada" />
            </View>
          </View>

          <View style={styles.selectedHeading}>
            <View style={styles.selectedHeadingCopy}>
              <Text style={styles.kicker}>DIA SELECIONADO</Text>
              <Text style={styles.selectedDate}>
                {capitalize(selectedDateLabel)}
              </Text>
            </View>
            {selectedDebts.length > 0 ? (
              <Text style={styles.eventCount}>
                {selectedDebts.length}{' '}
                {selectedDebts.length === 1 ? 'registro' : 'registros'}
              </Text>
            ) : null}
          </View>

          {loadError ? (
            <DebtListState
              title="O calendário não carregou."
              message="Não foi possível buscar os vencimentos."
              actionLabel="TENTAR DE NOVO ↗"
              onAction={retryLoading}
            />
          ) : loading ? (
            <DebtListState message="Carregando vencimentos…" />
          ) : selectedDebts.length ? (
            <View style={styles.eventList}>
              {selectedDebts.map((debt) => (
                <CalendarDebtItem
                  key={debt.id}
                  debt={debt}
                  today={today}
                  onPress={() => openDebt(debt)}
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons
                name="calendar-clear-outline"
                size={24}
                color={colors.primaryLight}
              />
              <Text style={styles.emptyTitle}>Dia livre</Text>
              <Text style={styles.emptyMessage}>
                Nenhum vencimento nesta data.
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function MonthButton({
  accessibilityLabel,
  icon,
  onPress,
}: {
  accessibilityLabel: string;
  icon: 'chevron-back' | 'chevron-forward';
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={styles.monthButton}
    >
      <Ionicons name={icon} size={19} color={colors.onPrimaryMuted} />
    </Pressable>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

function CalendarDebtItem({
  debt,
  today,
  onPress,
}: {
  debt: Debt;
  today: string;
  onPress: () => void;
}) {
  const isPaid = debt.status === 'paid';
  const timing = getDebtTiming(debt, today);
  const amount = isPaid ? debt.amountCents : debt.remainingCents;
  const statusLabel = isPaid
    ? 'QUITADA'
    : debt.status === 'partial'
      ? timing.tone === 'late'
        ? 'PARCIAL · EM ATRASO'
        : 'PAGAMENTO PARCIAL'
      : timing.label;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${debt.title}, ${statusLabel.toLocaleLowerCase('pt-BR')}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.eventCard,
        pressed && styles.eventCardPressed,
      ]}
    >
      <View
        style={[
          styles.eventDateBlock,
          isPaid && styles.eventDatePaid,
          timing.tone === 'late' && styles.eventDateLate,
          timing.tone === 'today' && styles.eventDateToday,
        ]}
      >
        <Text style={styles.eventDay}>{debt.dueDate.slice(8, 10)}</Text>
        <Text style={styles.eventMonth}>
          {new Date(`${debt.dueDate}T12:00:00`)
            .toLocaleDateString('pt-BR', { month: 'short' })
            .replace('.', '')
            .toUpperCase()}
        </Text>
      </View>
      <View style={styles.eventCopy}>
        <View style={styles.eventTitleRow}>
          <Text
            numberOfLines={1}
            style={[styles.eventTitle, isPaid && styles.paidEventTitle]}
          >
            {debt.title}
          </Text>
          <Text style={[styles.eventAmount, isPaid && styles.paidEventAmount]}>
            {formatCurrency(amount)}
          </Text>
        </View>
        <Text numberOfLines={1} style={styles.eventCreditor}>
          {debt.creditor || 'Sem credor informado'}
        </Text>
        <View style={styles.eventFooter}>
          <Text style={[styles.eventStatus, statusStyle(timing.tone, isPaid)]}>
            {statusLabel}
          </Text>
          {debt.installmentCount > 1 ? (
            <Text style={styles.installmentLabel}>
              PARC. {debt.installmentNumber}/{debt.installmentCount}
            </Text>
          ) : null}
          {debt.recurrenceActive ? (
            <Text style={styles.installmentLabel}>MENSAL</Text>
          ) : null}
        </View>
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={colors.muted}
        style={styles.eventChevron}
      />
    </Pressable>
  );
}

function markerColor(debt: Debt): string {
  if (debt.status === 'paid') return colors.muted;
  if (debt.status === 'partial') return colors.warningInk;
  const tone = getDebtTiming(debt).tone;
  if (tone === 'late') return colors.danger;
  if (tone === 'today') return colors.warningInk;
  return colors.primaryLight;
}

function statusStyle(
  tone: ReturnType<typeof getDebtTiming>['tone'],
  isPaid: boolean,
) {
  if (isPaid) return styles.statusPaid;
  if (tone === 'late') return styles.statusLate;
  if (tone === 'today') return styles.statusToday;
  return styles.statusUpcoming;
}

function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase('pt-BR') + value.slice(1);
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 26,
  },
  header: {
    marginBottom: 17,
  },
  kicker: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 24,
    marginTop: 4,
  },
  calendarCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 19,
    backgroundColor: colors.background,
    paddingHorizontal: 13,
    paddingTop: 15,
    paddingBottom: 13,
  },
  monthHeader: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  monthCopy: {
    flex: 1,
    paddingRight: 8,
  },
  monthTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  monthSummary: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 9,
    marginTop: 4,
  },
  monthControls: {
    flexDirection: 'row',
    gap: 7,
  },
  monthButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.surface,
  },
  weekdays: {
    flexDirection: 'row',
    marginBottom: 5,
  },
  weekday: {
    width: '14.2857%',
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  dayButton: {
    width: 38,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  todayButton: {
    borderColor: colors.primaryLight,
  },
  selectedDayButton: {
    borderColor: colors.accent,
    backgroundColor: colors.primary,
  },
  dayNumber: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  todayNumber: {
    color: colors.primaryLight,
    fontFamily: fonts.bold,
  },
  selectedDayNumber: {
    color: colors.onPrimary,
  },
  markers: {
    height: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  marker: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  moreMarker: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.medium,
    fontSize: 6,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 15,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    marginTop: 7,
    paddingTop: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 8,
  },
  selectedHeading: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  selectedHeadingCopy: {
    flex: 1,
  },
  selectedDate: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 15,
    marginTop: 4,
  },
  eventCount: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.medium,
    fontSize: 10,
  },
  eventList: {
    paddingTop: 2,
  },
  eventCard: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    backgroundColor: colors.background,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginBottom: 9,
  },
  eventCardPressed: {
    opacity: 0.75,
  },
  eventDateBlock: {
    width: 44,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    marginRight: 10,
  },
  eventDatePaid: {
    backgroundColor: colors.line,
  },
  eventDateLate: {
    backgroundColor: colors.accentSoft,
  },
  eventDateToday: {
    backgroundColor: colors.warningSoft,
  },
  eventDay: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 19,
    lineHeight: 21,
  },
  eventMonth: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 7,
    letterSpacing: 0.5,
  },
  eventCopy: {
    flex: 1,
    minWidth: 0,
  },
  eventTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eventTitle: {
    flex: 1,
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    marginRight: 6,
  },
  paidEventTitle: {
    color: colors.muted,
  },
  eventAmount: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  paidEventAmount: {
    color: colors.onPrimaryMuted,
  },
  eventCreditor: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 9,
    marginTop: 3,
  },
  eventFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 6,
  },
  eventStatus: {
    fontFamily: fonts.semiBold,
    fontSize: 7,
    letterSpacing: 0.5,
  },
  statusPaid: {
    color: colors.onPrimaryMuted,
  },
  statusLate: {
    color: colors.danger,
  },
  statusToday: {
    color: colors.warningInk,
  },
  statusUpcoming: {
    color: colors.muted,
  },
  installmentLabel: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 7,
  },
  eventChevron: {
    marginLeft: 5,
  },
  emptyState: {
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
    paddingVertical: 23,
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    marginTop: 9,
  },
  emptyMessage: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 4,
  },
});
