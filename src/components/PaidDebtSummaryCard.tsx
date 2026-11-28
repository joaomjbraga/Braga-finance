import { StyleSheet, Text, View } from 'react-native';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { formatCurrency } from '../utils/debtFormatting';

type Props = {
  debts: Debt[];
};

export function PaidDebtSummaryCard({ debts }: Props) {
  const totalPaid = debts.reduce((sum, debt) => sum + debt.amountCents, 0);

  return (
    <View style={styles.card}>
      <Text style={styles.label}>TOTAL QUITADO</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.total}>
        {formatCurrency(totalPaid)}
      </Text>
      <View style={styles.footer}>
        <View style={styles.marker} />
        <Text style={styles.count}>
          {debts.length} {debts.length === 1 ? 'pendência encerrada' : 'pendências encerradas'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    backgroundColor: colors.primary,
    backgroundImage: `linear-gradient(135deg, ${colors.primaryDeep}, ${colors.primary})`,
    paddingHorizontal: 18,
    paddingVertical: 17,
    marginTop: 18,
    marginBottom: 24,
  },
  label: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  total: {
    color: colors.onPrimary,
    fontFamily: fonts.bold,
    fontSize: 28,
    marginTop: 5,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  marker: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.warning,
    marginRight: 7,
  },
  count: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.medium,
    fontSize: 10,
  },
});
