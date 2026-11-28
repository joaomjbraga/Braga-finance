import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Debt } from '../types/debt';
import { formatCurrency, formatDate, getDebtTiming } from '../utils/debtFormatting';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

type Props = {
  debt: Debt;
  onOpen: (debt: Debt) => void;
  onTogglePaid: (debt: Debt) => void;
  onRegisterPayment?: (debt: Debt) => void;
  onDelete: (debt: Debt) => void;
  onShowInstallments?: (groupId: string) => void;
};

export function DebtCard({
  debt,
  onOpen,
  onTogglePaid,
  onRegisterPayment,
  onDelete,
  onShowInstallments,
}: Props) {
  const timing = getDebtTiming(debt);
  const isPaid = debt.status === 'paid';
  const installmentGroupId = debt.installmentGroupId;
  const month = new Date(`${debt.dueDate}T12:00:00`)
    .toLocaleDateString('pt-BR', { month: 'short' })
    .replace('.', '')
    .toUpperCase();

  return (
    <View style={[styles.row, isPaid && styles.paidRow]}>
      <View style={[styles.dateBlock, styles[`date_${timing.tone}`]]}>
        <Text style={styles.month}>{month}</Text>
        <Text style={styles.day}>{debt.dueDate.slice(8, 10)}</Text>
      </View>

      <View style={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver detalhes de ${debt.title}`}
          onPress={() => onOpen(debt)}
          style={styles.details}
        >
          <View style={styles.titleRow}>
            <Text numberOfLines={1} style={[styles.title, isPaid && styles.paidText]}>
              {debt.title}
            </Text>
            <Text style={[styles.amount, isPaid ? styles.paidAmount : styles.openAmount]}>
              {formatCurrency(
                isPaid ? debt.amountCents : debt.remainingCents,
              )}
            </Text>
          </View>
          <View style={styles.creditorRow}>
            <Text numberOfLines={1} style={styles.creditor}>
              {debt.creditor || 'Sem credor informado'}
            </Text>
            {debt.installmentCount > 1 ? (
              <Text style={styles.installment}>
                PARC. {debt.installmentNumber}/{debt.installmentCount}
              </Text>
            ) : null}
            {debt.recurrenceActive ? (
              <Text style={styles.installment}>MENSAL</Text>
            ) : null}
          </View>
          <View style={styles.statusRow}>
            <Text style={[styles.status, styles[`status_${timing.tone}`]]}>
              {isPaid && debt.paidAt
                ? `PAGA EM ${formatDate(debt.paidAt.slice(0, 10))}`
                : debt.status === 'partial'
                  ? `PAGO ${formatCurrency(debt.paidCents)} · ${timing.label}`
                  : timing.label}
            </Text>
            {!isPaid ? (
              <Text style={styles.reminder}>· VÉSPERA + DIA · 09:00</Text>
            ) : null}
          </View>
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              isPaid
                ? onTogglePaid(debt)
                : onRegisterPayment
                  ? onRegisterPayment(debt)
                  : onTogglePaid(debt)
            }
            style={styles.actionButton}
          >
            <View style={[styles.check, isPaid && styles.checked]}>
              {isPaid ? <Text style={styles.checkmark}>✓</Text> : null}
            </View>
            <Text style={[styles.actionText, isPaid && styles.reopenText]}>
              {isPaid ? 'DESFAZER' : 'REGISTRAR PAGAMENTO'}
            </Text>
          </Pressable>
          {installmentGroupId && onShowInstallments ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ver histórico das parcelas de ${debt.title}`}
              onPress={() => onShowInstallments(installmentGroupId)}
              style={styles.planButton}
            >
              <Text style={styles.planText}>PLANO</Text>
            </Pressable>
          ) : null}
          {installmentGroupId && isPaid ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                installmentGroupId
                  ? `Cancelar parcela ${debt.installmentNumber} de ${debt.installmentCount}`
                  : `Excluir ${debt.title}`
              }
              onPress={() => onDelete(debt)}
              style={styles.deleteButton}
              hitSlop={8}
            >
              <Text style={styles.deleteText}>
                {installmentGroupId ? 'CANCELAR' : 'EXCLUIR'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    padding: 11,
    marginBottom: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  paidRow: {
    opacity: 0.88,
  },
  dateBlock: {
    width: 48,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    marginRight: 11,
  },
  date_paid: {
    backgroundColor: colors.primarySoft,
  },
  date_late: {
    backgroundColor: colors.accentSoft,
  },
  date_today: {
    backgroundColor: colors.warningSoft,
  },
  date_upcoming: {
    backgroundColor: colors.primarySoft,
  },
  date_cancelled: {
    backgroundColor: colors.line,
  },
  month: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.7,
  },
  day: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 27,
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  details: {
    minHeight: 54,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    minWidth: 0,
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginRight: 7,
  },
  paidText: {
    textDecorationLine: 'line-through',
    color: colors.muted,
  },
  creditorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  creditor: {
    flex: 1,
    minWidth: 0,
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  installment: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    marginLeft: 6,
  },
  amount: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    flexShrink: 0,
  },
  openAmount: {
    color: colors.accent,
  },
  paidAmount: {
    color: colors.onPrimaryMuted,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
  },
  status: {
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.7,
  },
  status_paid: {
    color: colors.onPrimaryMuted,
  },
  status_late: {
    color: colors.accent,
  },
  status_today: {
    color: colors.warningInk,
  },
  status_upcoming: {
    color: colors.muted,
  },
  status_cancelled: {
    color: colors.muted,
  },
  reminder: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 8,
    letterSpacing: 0.3,
    marginLeft: 5,
  },
  actions: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    marginTop: 7,
  },
  actionButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
  },
  check: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primaryLight,
    marginRight: 7,
  },
  checked: {
    backgroundColor: colors.primary,
  },
  checkmark: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 14,
  },
  actionText: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.5,
  },
  reopenText: {
    color: colors.muted,
  },
  deleteButton: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  planButton: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  planText: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.6,
  },
  deleteText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 8,
    letterSpacing: 0.7,
  },
});
