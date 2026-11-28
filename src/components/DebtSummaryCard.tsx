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
  const openDebts = debts.filter(
    (debt) => debt.status === 'open' || debt.status === 'partial',
  );
  const today = localDateString();
  const month = today.slice(0, 7);
  const dueSoonDebts = openDebts.filter(
    (debt) => debt.dueDate >= today && debt.dueDate <= addDays(today, 7),
  );
  const overdueDebts = openDebts.filter((debt) => debt.dueDate < today);
  const monthDebts = openDebts.filter((debt) => debt.dueDate.startsWith(month));
  const remainingTotal = openDebts.reduce(
    (sum, debt) => sum + debt.remainingCents,
    0,
  );
  const totalOf = (items: Debt[]) =>
    items.reduce((sum, debt) => sum + debt.remainingCents, 0);

  return (
    <View style={styles.summary}>
      <View style={styles.summaryTop}>
        <View style={styles.totalGroup}>
          <Text style={styles.label}>TOTAL EM ABERTO</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={styles.total}>
            {formatCurrency(remainingTotal)}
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

      <View style={styles.metrics}>
        <Metric
          label="VENCIDAS"
          count={overdueDebts.length}
          amount={totalOf(overdueDebts)}
        />
        <Metric
          label="PRÓXIMOS 7 DIAS"
          count={dueSoonDebts.length}
          amount={totalOf(dueSoonDebts)}
        />
        <Metric
          label="ESTE MÊS"
          count={monthDebts.length}
          amount={totalOf(monthDebts)}
        />
      </View>
    </View>
  );
}

function Metric({
  label,
  count,
  amount,
}: {
  label: string;
  count: number;
  amount: number;
}) {
  return (
    <View style={styles.metric}>
      <Text numberOfLines={1} style={styles.dueLabel}>
        {label}
      </Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.dueTotal}>
        {formatCurrency(amount)}
      </Text>
      <Text style={styles.dueDetail}>
        {count} {count === 1 ? 'conta' : 'contas'}
      </Text>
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
  metrics: {
    flexDirection: 'row',
    gap: 7,
  },
  metric: {
    flex: 1,
    minWidth: 0,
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
    marginTop: 4,
  },
});
