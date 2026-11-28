import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import {
  formatCurrency,
  formatDate,
  getDebtTiming,
} from '../utils/debtFormatting';

type Props = {
  installments: Debt[];
  onBack: () => void;
  onOpen: (debt: Debt) => void;
  onTogglePaid: (debt: Debt) => void;
  onRegisterPayment: (debt: Debt) => void;
  onCancel: (debt: Debt) => void;
  onEditPlan: () => void;
};

export function InstallmentPlanScreen({
  installments,
  onBack,
  onOpen,
  onTogglePaid,
  onRegisterPayment,
  onCancel,
  onEditPlan,
}: Props) {
  const sortedInstallments = [...installments].sort(
    (first, second) => first.installmentNumber - second.installmentNumber,
  );
  const firstInstallment =
    sortedInstallments.find(
      (installment) =>
        installment.status === 'open' || installment.status === 'partial',
    ) ??
    sortedInstallments[0];
  const totalCount = Math.max(
    sortedInstallments.length,
    ...sortedInstallments.map((installment) => installment.installmentCount),
  );
  const paidCount = sortedInstallments.filter(
    (installment) => installment.status === 'paid',
  ).length;
  const openCount = sortedInstallments.filter(
    (installment) =>
      installment.status === 'open' || installment.status === 'partial',
  ).length;
  const cancelledCount = sortedInstallments.filter(
    (installment) => installment.status === 'cancelled',
  ).length;
  const unrecordedCount = Math.max(
    totalCount - paidCount - openCount - cancelledCount,
    0,
  );
  const plannedAmount = sortedInstallments.reduce(
    (sum, installment) => sum + installment.amountCents,
    0,
  );
  const paidAmount = sortedInstallments.reduce(
    (sum, installment) => sum + installment.paidCents,
    0,
  );
  const openAmount = sortedInstallments.reduce(
    (sum, installment) =>
      sum +
      (installment.status === 'open' || installment.status === 'partial'
        ? installment.remainingCents
        : 0),
    0,
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar aos detalhes da parcela"
            onPress={onBack}
            style={styles.backButton}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.kicker}>PLANO DE PARCELAMENTO</Text>
            <Text numberOfLines={1} style={styles.title}>
              {firstInstallment.title}
            </Text>
            <Text numberOfLines={1} style={styles.creditor}>
              {firstInstallment.creditor || 'Credor não informado'}
            </Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.summaryCard}>
            <View style={styles.progressHeading}>
              <View>
                <Text style={styles.summaryKicker}>PROGRESSO DO PLANO</Text>
                <Text style={styles.progressTitle}>
                  {paidCount} de {totalCount} pagas
                </Text>
              </View>
              <Text style={styles.progressPercent}>
                {Math.round((paidCount / totalCount) * 100)}%
              </Text>
            </View>

            <View style={styles.progressTrack}>
              <View style={[styles.progressPaid, { flex: paidCount }]} />
              <View
                style={[styles.progressCancelled, { flex: cancelledCount }]}
              />
              <View
                style={[
                  styles.progressRemaining,
                  { flex: openCount + unrecordedCount },
                ]}
              />
            </View>

            <View style={styles.counts}>
              <Count label="QUITADAS" value={paidCount} tone="paid" />
              <Count label="FALTAM" value={openCount} tone="open" />
              <Count
                label="CANCELADAS"
                value={cancelledCount}
                tone="cancelled"
              />
            </View>

            <View style={styles.valueDivider} />
            <View style={styles.values}>
              <Value
                label="VALOR REGISTRADO"
                value={formatCurrency(plannedAmount)}
              />
              <Value label="PAGO" value={formatCurrency(paidAmount)} />
              <Value label="EM ABERTO" value={formatCurrency(openAmount)} />
            </View>
            {unrecordedCount > 0 ? (
              <Text style={styles.unrecorded}>
                {unrecordedCount}{' '}
                {unrecordedCount === 1
                  ? 'parcela sem registro'
                  : 'parcelas sem registro'}
              </Text>
            ) : null}
          </View>

          {openCount ? (
            <Pressable
              accessibilityRole="button"
              onPress={onEditPlan}
              style={styles.editPlanButton}
            >
              <Text style={styles.editPlanButtonText}>
                EDITAR PARCELAS EM ABERTO
              </Text>
              <Text style={styles.editPlanArrow}>↗</Text>
            </Pressable>
          ) : null}

          <View style={styles.listHeading}>
            <View>
              <Text style={styles.sectionKicker}>ACOMPANHAMENTO</Text>
              <Text style={styles.sectionTitle}>Histórico das parcelas</Text>
            </View>
            <Text style={styles.installmentCount}>{totalCount} NO TOTAL</Text>
          </View>

          {sortedInstallments.map((installment) => (
            <InstallmentRow
              key={installment.id}
              installment={installment}
              onOpen={() => onOpen(installment)}
              onTogglePaid={() => onTogglePaid(installment)}
              onRegisterPayment={() => onRegisterPayment(installment)}
              onCancel={() => onCancel(installment)}
            />
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function Count({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'paid' | 'open' | 'cancelled';
}) {
  return (
    <View style={styles.count}>
      <Text style={[styles.countValue, styles[`count_${tone}`]]}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

function Value({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.value}>
      <Text style={styles.valueLabel}>{label}</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.valueAmount}>
        {value}
      </Text>
    </View>
  );
}

function InstallmentRow({
  installment,
  onOpen,
  onTogglePaid,
  onRegisterPayment,
  onCancel,
}: {
  installment: Debt;
  onOpen: () => void;
  onTogglePaid: () => void;
  onRegisterPayment: () => void;
  onCancel: () => void;
}) {
  const timing = getDebtTiming(installment);
  const isPaid = installment.status === 'paid';
  const isPartial = installment.status === 'partial';
  const isOpen = installment.status === 'open' || isPartial;
  const isCancelled = installment.status === 'cancelled';

  return (
    <View style={styles.installmentCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir parcela ${installment.installmentNumber}`}
        onPress={onOpen}
        style={styles.installmentTop}
      >
        <View
          style={[
            styles.numberBadge,
            isPaid && styles.numberBadgePaid,
            isCancelled && styles.numberBadgeCancelled,
          ]}
        >
          <Text style={styles.number}>
            {String(installment.installmentNumber).padStart(2, '0')}
          </Text>
        </View>
        <View style={styles.installmentInfo}>
          <Text style={styles.installmentLabel}>
            PARCELA {installment.installmentNumber} DE{' '}
            {installment.installmentCount}
          </Text>
          <Text style={styles.dueDate}>
            Vencimento · {formatDate(installment.dueDate)}
          </Text>
          {isPaid && installment.paidAt ? (
            <Text style={styles.paidDate}>
              Quitada em {formatDate(installment.paidAt.slice(0, 10))}
            </Text>
          ) : null}
          {isCancelled && installment.cancelledAt ? (
            <Text style={styles.cancelledDate}>
              Cancelada em {formatDate(installment.cancelledAt.slice(0, 10))}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.amount, isPaid && styles.amountPaid]}>
          {formatCurrency(
            isPaid ? installment.amountCents : installment.remainingCents,
          )}
        </Text>
      </Pressable>

      <View style={styles.rowFooter}>
        <Text
          style={[
            styles.status,
            isPaid && styles.statusPaid,
            isCancelled && styles.statusCancelled,
            !isPaid && !isCancelled && timing.tone === 'late' && styles.statusLate,
          ]}
        >
          {isPaid
            ? 'QUITADA'
            : isPartial
              ? `PARCIAL · ${timing.label}`
              : timing.label}
        </Text>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={isOpen ? onRegisterPayment : onTogglePaid}
            style={styles.actionButton}
          >
            <Text style={styles.actionText}>
              {isCancelled
                ? 'REATIVAR'
                : isPaid
                  ? 'DESFAZER'
                  : 'PAGAMENTO'}
            </Text>
          </Pressable>
          {isOpen ? (
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelText}>CANCELAR</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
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
    minHeight: 88,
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
    minWidth: 0,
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
    fontSize: 20,
    marginTop: 3,
  },
  creditor: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 3,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 30,
  },
  summaryCard: {
    borderRadius: 18,
    backgroundColor: colors.primary,
    backgroundImage: `linear-gradient(135deg, ${colors.primaryDeep}, ${colors.primary})`,
    padding: 17,
    marginBottom: 25,
  },
  progressHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryKicker: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  progressTitle: {
    color: colors.onPrimary,
    fontFamily: fonts.bold,
    fontSize: 20,
    marginTop: 4,
  },
  progressPercent: {
    color: colors.warning,
    fontFamily: fonts.bold,
    fontSize: 23,
  },
  progressTrack: {
    height: 7,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 5,
    backgroundColor: '#FFFFFF30',
    marginTop: 15,
  },
  progressPaid: {
    backgroundColor: colors.accent,
  },
  progressCancelled: {
    backgroundColor: colors.onPrimaryMuted,
  },
  progressRemaining: {
    backgroundColor: '#FFFFFF30',
  },
  counts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  count: {
    alignItems: 'center',
    flex: 1,
  },
  countValue: {
    fontFamily: fonts.bold,
    fontSize: 18,
  },
  count_paid: {
    color: colors.accent,
  },
  count_open: {
    color: colors.onPrimary,
  },
  count_cancelled: {
    color: colors.onPrimaryMuted,
  },
  countLabel: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.5,
    marginTop: 2,
  },
  valueDivider: {
    height: 1,
    backgroundColor: '#FFFFFF33',
    marginTop: 13,
    marginBottom: 11,
  },
  values: {
    flexDirection: 'row',
  },
  value: {
    flex: 1,
    minWidth: 0,
  },
  valueLabel: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.3,
  },
  valueAmount: {
    color: colors.onPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    marginTop: 4,
  },
  unrecorded: {
    color: colors.warning,
    fontFamily: fonts.medium,
    fontSize: 9,
    marginTop: 10,
  },
  editPlanButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: 13,
    paddingHorizontal: 15,
    marginBottom: 22,
  },
  editPlanButtonText: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  editPlanArrow: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 18,
  },
  listHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  sectionKicker: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 18,
    marginTop: 3,
  },
  installmentCount: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  installmentCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    backgroundColor: colors.surface,
    padding: 12,
    marginBottom: 9,
  },
  installmentTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  numberBadge: {
    width: 40,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    marginRight: 10,
  },
  numberBadgePaid: {
    backgroundColor: colors.primary,
  },
  numberBadgeCancelled: {
    backgroundColor: colors.line,
  },
  number: {
    color: colors.onPrimary,
    fontFamily: fonts.bold,
    fontSize: 14,
  },
  installmentInfo: {
    flex: 1,
    minWidth: 0,
  },
  installmentLabel: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  dueDate: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 3,
  },
  paidDate: {
    color: colors.primaryLight,
    fontFamily: fonts.medium,
    fontSize: 9,
    marginTop: 3,
  },
  cancelledDate: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 9,
    marginTop: 3,
  },
  amount: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    marginLeft: 8,
  },
  amountPaid: {
    color: colors.onPrimaryMuted,
  },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    marginTop: 11,
    paddingTop: 8,
  },
  status: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.5,
  },
  statusPaid: {
    color: colors.primaryLight,
  },
  statusCancelled: {
    color: colors.muted,
  },
  statusLate: {
    color: colors.accent,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionButton: {
    minHeight: 28,
    justifyContent: 'center',
  },
  actionText: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.4,
  },
  cancelButton: {
    minHeight: 28,
    justifyContent: 'center',
  },
  cancelText: {
    color: colors.danger,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.4,
  },
});
