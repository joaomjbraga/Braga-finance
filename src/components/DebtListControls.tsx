import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { localDateString } from '../utils/debtFormatting';

export type DebtListFilter = 'all' | 'late' | 'week' | 'plans' | 'recurring';

type Props = {
  mode: 'open' | 'paid';
  query: string;
  filter: DebtListFilter;
  onQueryChange: (value: string) => void;
  onFilterChange: (filter: DebtListFilter) => void;
};

const OPEN_FILTERS: Array<{ value: DebtListFilter; label: string }> = [
  { value: 'all', label: 'TODAS' },
  { value: 'late', label: 'VENCIDAS' },
  { value: 'week', label: '7 DIAS' },
  { value: 'plans', label: 'PLANOS' },
  { value: 'recurring', label: 'MENSAIS' },
];

const PAID_FILTERS: Array<{ value: DebtListFilter; label: string }> = [
  { value: 'all', label: 'TODAS' },
  { value: 'plans', label: 'PLANOS' },
  { value: 'recurring', label: 'MENSAIS' },
];

export function DebtListControls({
  mode,
  query,
  filter,
  onQueryChange,
  onFilterChange,
}: Props) {
  const filters = mode === 'open' ? OPEN_FILTERS : PAID_FILTERS;

  return (
    <View style={styles.controls}>
      <TextInput
        accessibilityLabel="Buscar por pendência ou credor"
        value={query}
        onChangeText={onQueryChange}
        placeholder="Buscar pendência ou credor"
        placeholderTextColor={colors.muted}
        returnKeyType="search"
        style={styles.search}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        {filters.map((item) => {
          const selected = filter === item.value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onFilterChange(item.value)}
              style={[styles.filter, selected && styles.filterSelected]}
            >
              <Text
                style={[
                  styles.filterText,
                  selected && styles.filterTextSelected,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function filterDebts(
  debts: Debt[],
  mode: 'open' | 'paid',
  query: string,
  filter: DebtListFilter,
): Debt[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR');
  const today = localDateString();
  const weekLimit = addDays(today, 7);

  return debts.filter((debt) => {
    const matchesText =
      !normalizedQuery ||
      [debt.title, debt.creditor, debt.notes].some((value) =>
        value.toLocaleLowerCase('pt-BR').includes(normalizedQuery),
      );
    if (!matchesText) return false;
    if (filter === 'plans' && !debt.installmentGroupId) return false;
    if (filter === 'recurring' && !debt.recurrenceId) return false;
    if (
      mode === 'paid' ||
      filter === 'all' ||
      filter === 'plans' ||
      filter === 'recurring'
    ) {
      return true;
    }
    if (filter === 'late') return debt.dueDate < today;
    if (filter === 'week') {
      return debt.dueDate >= today && debt.dueDate <= weekLimit;
    }
    return true;
  });
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  return localDateString(value);
}

const styles = StyleSheet.create({
  controls: {
    marginBottom: 8,
  },
  search: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.background,
    color: colors.ink,
    paddingHorizontal: 13,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  filters: {
    gap: 8,
    paddingVertical: 10,
  },
  filter: {
    minHeight: 31,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterSelected: {
    borderColor: colors.primaryLight,
    backgroundColor: colors.primarySoft,
  },
  filterText: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.6,
  },
  filterTextSelected: {
    color: colors.onPrimaryMuted,
  },
});
