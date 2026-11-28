import { Image, StyleSheet, Text, View } from 'react-native';
import { debtIllustrations } from '../assets/debtIllustrations';
import type { Debt } from '../types/debt';
import { formatCurrency, localDateString } from '../utils/debtFormatting';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

type Props = {
  debts: Debt[];
};

export function DebtSummaryCard({ debts }: Props) {
  const openDebts = debts.filter((debt) => debt.status === 'open');
  const today = localDateString();
  const dueSoonDebts = openDebts.filter(
    (debt) => debt.dueDate >= today && debt.dueDate <= addDays(today, 7),
  );
  const openTotal = openDebts.reduce((sum, debt) => sum + debt.amountCents, 0);
  const dueSoonTotal = dueSoonDebts.reduce(
    (sum, debt) => sum + debt.amountCents,
    0,
  );

  return (
    <View style={styles.summary}>
      <View style={styles.summaryTop}>
        <View style={styles.totalGroup}>
          <Text style={styles.label}>TOTAL EM ABERTO</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={styles.total}>
            {formatCurrency(openTotal)}
          </Text>
          <Text style={styles.count}>
            {openDebts.length} {openDebts.length === 1 ? 'pendência ativa' : 'pendências ativas'}
          </Text>
        </View>
        <Image
          source={debtIllustrations.coinStack}
          resizeMode="contain"
          style={styles.coin}
        />
      </View>

      <View style={styles.divider} />

      <View style={styles.dueRow}>
        <View style={styles.dueInfo}>
          <View style={styles.dueMarker} />
          <View>
            <Text style={styles.dueLabel}>PRÓXIMOS 7 DIAS</Text>
            <Text style={styles.dueDetail}>
              {dueSoonDebts.length
                ? `${dueSoonDebts.length} ${dueSoonDebts.length === 1 ? 'vencimento' : 'vencimentos'}`
                : 'Nenhum vencimento previsto'}
            </Text>
          </View>
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.dueTotal}>
          {formatCurrency(dueSoonTotal)}
        </Text>
      </View>
    </View>
  );
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const styles = StyleSheet.create({
  summary: {
    overflow: 'hidden',
    borderRadius: 18,
    backgroundColor: colors.primary,
    backgroundImage: `linear-gradient(135deg, ${colors.primaryDeep}, ${colors.primary})`,
    paddingHorizontal: 17,
    paddingVertical: 15,
    marginTop: 22,
    marginBottom: 24,
  },
  summaryTop: {
    minHeight: 88,
    justifyContent: 'center',
  },
  totalGroup: {
    maxWidth: '75%',
  },
  label: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  total: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 27,
    letterSpacing: -0.8,
    marginTop: 4,
  },
  count: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 4,
  },
  coin: {
    position: 'absolute',
    width: 76,
    height: 88,
    right: -3,
    top: 0,
  },
  divider: {
    height: 1,
    backgroundColor: '#FFFFFF33',
    marginTop: 8,
    marginBottom: 11,
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dueInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  dueMarker: {
    width: 3,
    height: 29,
    marginRight: 10,
  },
  dueLabel: {
    color: colors.onPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  dueDetail: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 3,
  },
  dueTotal: {
    color: colors.warning,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    marginLeft: 8,
    maxWidth: '43%',
  },
});
