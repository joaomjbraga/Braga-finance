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
  debt: Debt;
  onBack: () => void;
  onEdit: () => void;
  onTogglePaid: () => void;
  onRegisterPayment: () => void;
  onUndoPayment: (paymentId: string) => void;
  onStopRecurrence: () => void;
  onDelete: () => void;
  onShowInstallments: () => void;
};

export function DebtDetailsScreen({
  debt,
  onBack,
  onEdit,
  onTogglePaid,
  onRegisterPayment,
  onUndoPayment,
  onStopRecurrence,
  onDelete,
  onShowInstallments,
}: Props) {
  const timing = getDebtTiming(debt);
  const isPaid = debt.status === 'paid';
  const isCancelled = debt.status === 'cancelled';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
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
          <Text style={styles.headerLabel}>DETALHES DA PENDÊNCIA</Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.amountCard}>
            <Text style={styles.kicker}>
              {isCancelled
                ? 'VALOR CANCELADO'
                : isPaid
                  ? 'VALOR QUITADO'
                  : debt.status === 'partial'
                    ? 'SALDO RESTANTE'
                    : 'VALOR EM ABERTO'}
            </Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.amount}>
              {formatCurrency(
                debt.status === 'partial'
                  ? debt.remainingCents
                  : debt.amountCents,
              )}
            </Text>
            <View style={styles.statusPill}>
              <View style={[styles.statusDot, styles[`dot_${timing.tone}`]]} />
              <Text style={[styles.status, styles[`status_${timing.tone}`]]}>
                {timing.label}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{debt.title}</Text>
          <Text style={styles.creditor}>
            {debt.creditor || 'Credor não informado'}
          </Text>

          <View style={styles.infoCard}>
            <InfoRow label="Vencimento" value={formatDate(debt.dueDate)} />
            <InfoRow
              label="Valor original"
              value={formatCurrency(debt.amountCents)}
            />
            {debt.paidCents > 0 ? (
              <InfoRow
                label="Já pago"
                value={formatCurrency(debt.paidCents)}
              />
            ) : null}
            {!isPaid && debt.paidCents > 0 ? (
              <InfoRow
                label="Saldo restante"
                value={formatCurrency(debt.remainingCents)}
              />
            ) : null}
            {debt.installmentCount > 1 && debt.installmentGroupId ? (
              <InfoRow
                label="Parcela"
                value={`${debt.installmentNumber} de ${debt.installmentCount}`}
              />
            ) : null}
            {isPaid && debt.paidAt ? (
              <InfoRow
                label="Quitada em"
                value={formatDate(debt.paidAt.slice(0, 10))}
              />
            ) : null}
            {isCancelled && debt.cancelledAt ? (
              <InfoRow
                label="Cancelada em"
                value={formatDate(debt.cancelledAt.slice(0, 10))}
              />
            ) : null}
            {debt.recurrenceId ? (
              <InfoRow
                label="Recorrência"
                value={debt.recurrenceActive ? 'Mensal ativa' : 'Encerrada'}
              />
            ) : null}
            <View style={styles.infoDivider} />
            <Text style={styles.notesLabel}>ANOTAÇÕES</Text>
            <Text style={styles.notes}>
              {debt.notes.trim() || 'Nenhuma anotação adicionada.'}
            </Text>
          </View>

          {debt.payments.length ? (
            <View style={styles.paymentCard}>
              <Text style={styles.notesLabel}>HISTÓRICO DE PAGAMENTOS</Text>
              {debt.payments.map((payment) => (
                <View key={payment.id} style={styles.paymentRow}>
                  <View style={styles.paymentCopy}>
                    <Text
                      style={[
                        styles.paymentAmount,
                        payment.reversedAt && styles.reversedPayment,
                      ]}
                    >
                      {formatCurrency(payment.amountCents)}
                    </Text>
                    <Text style={styles.paymentDate}>
                      {formatDate(payment.paidAt.slice(0, 10))}
                      {payment.reversedAt ? ' · ESTORNADO' : ''}
                    </Text>
                    {payment.notes ? (
                      <Text style={styles.paymentNote}>{payment.notes}</Text>
                    ) : null}
                  </View>
                  {!payment.reversedAt && !isCancelled ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => onUndoPayment(payment.id)}
                      style={styles.reverseButton}
                    >
                      <Text style={styles.reverseText}>ESTORNAR</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {debt.installmentCount > 1 ? (
            <Pressable
              accessibilityRole="button"
              onPress={onShowInstallments}
              style={styles.installmentsButton}
            >
              <Text style={styles.installmentsButtonText}>
                VER HISTÓRICO DE PARCELAS
              </Text>
              <Text style={styles.installmentsArrow}>↗</Text>
            </Pressable>
          ) : null}

          {debt.status === 'open' || debt.status === 'partial' ? (
            <Pressable
              accessibilityRole="button"
              onPress={onRegisterPayment}
              style={styles.installmentsButton}
            >
              <Text style={styles.installmentsButtonText}>
                REGISTRAR PAGAMENTO
              </Text>
              <Text style={styles.installmentsArrow}>↗</Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={onEdit}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>EDITAR PENDÊNCIA</Text>
            <Text style={styles.primaryArrow}>↗</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onTogglePaid}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>
              {isCancelled
                ? 'REATIVAR PARCELA'
                : isPaid
                  ? 'DESFAZER ÚLTIMO PAGAMENTO'
                  : 'QUITAR SALDO COMPLETO'}
            </Text>
          </Pressable>
          {debt.recurrenceActive ? (
            <Pressable
              accessibilityRole="button"
              onPress={onStopRecurrence}
              style={styles.deleteButton}
            >
              <Text style={styles.deleteText}>PARAR RECORRÊNCIA MENSAL</Text>
            </Pressable>
          ) : null}
          {!debt.installmentGroupId ? (
            <Pressable
              accessibilityRole="button"
              onPress={onDelete}
              style={styles.deleteButton}
            >
              <Text style={styles.deleteText}>EXCLUIR PENDÊNCIA</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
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
    minHeight: 68,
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
  headerLabel: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.9,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 30,
  },
  amountCard: {
    borderRadius: 18,
    backgroundColor: colors.primary,
    backgroundImage: `linear-gradient(135deg, ${colors.primaryDeep}, ${colors.primary})`,
    padding: 18,
    marginBottom: 23,
  },
  kicker: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  amount: {
    color: colors.onPrimary,
    fontFamily: fonts.bold,
    fontSize: 30,
    marginTop: 4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 20,
    backgroundColor: '#FFFFFF24',
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.onPrimary,
    marginRight: 6,
  },
  dot_paid: {
    backgroundColor: colors.onPrimary,
  },
  dot_late: {
    backgroundColor: colors.accent,
  },
  dot_today: {
    backgroundColor: colors.warning,
  },
  dot_upcoming: {
    backgroundColor: colors.onPrimaryMuted,
  },
  status: {
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.7,
  },
  status_paid: {
    color: colors.onPrimary,
  },
  status_late: {
    color: colors.onPrimary,
  },
  status_today: {
    color: colors.onPrimary,
  },
  status_upcoming: {
    color: colors.onPrimary,
  },
  status_cancelled: {
    color: colors.onPrimary,
  },
  dot_cancelled: {
    backgroundColor: colors.muted,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 23,
    lineHeight: 29,
  },
  creditor: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    marginTop: 4,
    marginBottom: 19,
  },
  infoCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 18,
  },
  paymentCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 18,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
    marginTop: 10,
  },
  paymentCopy: {
    flex: 1,
    minWidth: 0,
  },
  paymentAmount: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  reversedPayment: {
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  paymentDate: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 3,
  },
  paymentNote: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 3,
  },
  reverseButton: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 5,
    marginLeft: 8,
  },
  reverseText: {
    color: colors.danger,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  infoLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  infoValue: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  infoDivider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: 12,
  },
  notesLabel: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  notes: {
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 6,
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: colors.primary,
    paddingHorizontal: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  primaryButtonText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    letterSpacing: 0.7,
  },
  primaryArrow: {
    color: colors.warning,
    fontFamily: fonts.medium,
    fontSize: 20,
  },
  installmentsButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: 14,
    paddingHorizontal: 15,
    marginBottom: 10,
  },
  installmentsButtonText: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  installmentsArrow: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 18,
  },
  secondaryButton: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: 14,
    marginTop: 10,
  },
  secondaryButtonText: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  deleteButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  deleteText: {
    color: colors.danger,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
});
