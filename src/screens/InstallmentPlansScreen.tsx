import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DebtListState } from '../components/DebtListState';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { formatCurrency } from '../utils/debtFormatting';

type Props = {
  debts: Debt[];
  onBack: () => void;
  onOpen: (groupId: string) => void;
};

type PlanSummary = {
  groupId: string;
  title: string;
  creditor: string;
  totalCount: number;
  unrecordedCount: number;
  paidCount: number;
  openCount: number;
  cancelledCount: number;
  totalAmount: number;
  nextDueDate: string | null;
};

export function InstallmentPlansScreen({ debts, onBack, onOpen }: Props) {
  const plans = getPlanSummaries(debts);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar à agenda"
            onPress={onBack}
            style={styles.backButton}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.kicker}>ACOMPANHAMENTO</Text>
            <Text style={styles.title}>Planos parcelados</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {plans.length ? (
            plans.map((plan) => (
              <Pressable
                key={plan.groupId}
                accessibilityRole="button"
                accessibilityLabel={`Ver parcelas de ${plan.title}`}
                onPress={() => onOpen(plan.groupId)}
                style={styles.planCard}
              >
                <View style={styles.planHeader}>
                  <View style={styles.planCopy}>
                    <Text numberOfLines={1} style={styles.planTitle}>
                      {plan.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.creditor}>
                      {plan.creditor || 'Credor não informado'}
                    </Text>
                  </View>
                  <Text style={styles.arrow}>↗</Text>
                </View>

                <View style={styles.planProgress}>
                  <Text style={styles.planCount}>
                    {plan.paidCount} de {plan.totalCount} pagas
                  </Text>
                  <Text style={styles.planAmount}>
                    {formatCurrency(plan.totalAmount)}
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressPaid,
                      { flex: plan.paidCount },
                    ]}
                  />
                  <View
                    style={[
                      styles.progressCancelled,
                      { flex: plan.cancelledCount },
                    ]}
                  />
                  <View
                    style={[
                      styles.progressOpen,
                      { flex: plan.openCount + plan.unrecordedCount },
                    ]}
                  />
                </View>

                <View style={styles.planFooter}>
                  <Text style={styles.planStatus}>
                    {getPlanStatusLabel(plan)}
                  </Text>
                  {plan.nextDueDate ? (
                    <Text style={styles.nextDue}>
                      Próximo vencimento · {formatShortDate(plan.nextDueDate)}
                    </Text>
                  ) : (
                    <Text style={styles.nextDue}>
                      {plan.cancelledCount} canceladas · {plan.paidCount} pagas
                    </Text>
                  )}
                </View>
              </Pressable>
            ))
          ) : (
            <DebtListState
              title="Nenhum plano parcelado ainda."
              message="Ao cadastrar uma pendência parcelada, o plano e o histórico aparecerão aqui."
            />
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function getPlanStatusLabel(plan: PlanSummary): string {
  if (plan.openCount) return `${plan.openCount} em aberto`;
  if (plan.unrecordedCount) return 'INCOMPLETO';
  if (plan.cancelledCount && plan.paidCount) return 'ENCERRADO';
  return plan.paidCount ? 'CONCLUÍDO' : 'CANCELADO';
}

function getPlanSummaries(debts: Debt[]): PlanSummary[] {
  const groups = new Map<string, Debt[]>();
  for (const debt of debts) {
    if (!debt.installmentGroupId) continue;
    const group = groups.get(debt.installmentGroupId) ?? [];
    group.push(debt);
    groups.set(debt.installmentGroupId, group);
  }

  return [...groups.entries()]
    .map(([groupId, installments]) => {
      const sorted = installments.sort(
        (first, second) => first.installmentNumber - second.installmentNumber,
      );
      const nextDueDate =
        sorted
          .filter(
            (installment) =>
              installment.status === 'open' ||
              installment.status === 'partial',
          )
          .map((installment) => installment.dueDate)
          .sort()[0] ?? null;
      const totalCount = Math.max(
        sorted.length,
        ...sorted.map((installment) => installment.installmentCount),
      );
      const representative =
        sorted.find(
          (item) => item.status === 'open' || item.status === 'partial',
        ) ?? sorted[0];

      return {
        groupId,
        title: representative.title,
        creditor: representative.creditor,
        totalCount,
        unrecordedCount: totalCount - sorted.length,
        paidCount: sorted.filter((item) => item.status === 'paid').length,
        openCount: sorted.filter(
          (item) => item.status === 'open' || item.status === 'partial',
        ).length,
        cancelledCount: sorted.filter((item) => item.status === 'cancelled')
          .length,
        totalAmount: sorted.reduce((sum, item) => sum + item.amountCents, 0),
        nextDueDate,
      };
    })
    .sort((first, second) => {
      if (!first.nextDueDate) return second.nextDueDate ? 1 : 0;
      if (!second.nextDueDate) return -1;
      return first.nextDueDate.localeCompare(second.nextDueDate);
    });
}

function formatShortDate(date: string): string {
  const [, month, day] = date.split('-');
  return `${day}/${month}`;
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
  header: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    marginRight: 13,
  },
  backArrow: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.medium,
    fontSize: 32,
    lineHeight: 34,
    marginTop: -4,
  },
  headerCopy: {
    flex: 1,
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
    fontSize: 21,
    marginTop: 3,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  planCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    backgroundColor: colors.surface,
    padding: 14,
    marginBottom: 11,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  planCopy: {
    flex: 1,
    minWidth: 0,
  },
  planTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  creditor: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 3,
  },
  arrow: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 19,
    marginLeft: 10,
  },
  planProgress: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
  },
  planCount: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.medium,
    fontSize: 10,
  },
  planAmount: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  progressTrack: {
    height: 5,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: colors.line,
    marginTop: 7,
  },
  progressPaid: {
    backgroundColor: colors.accent,
  },
  progressCancelled: {
    backgroundColor: colors.muted,
  },
  progressOpen: {
    backgroundColor: colors.primaryLight,
  },
  planFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  planStatus: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.4,
  },
  nextDue: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 9,
  },
});
