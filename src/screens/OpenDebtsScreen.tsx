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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { debtIllustrations } from '../assets/debtIllustrations';
import { DebtActionCard } from '../components/DebtActionCard';
import { DebtCard } from '../components/DebtCard';
import {
  DebtListControls,
  filterDebts,
  type DebtListFilter,
} from '../components/DebtListControls';
import { DebtListState } from '../components/DebtListState';
import { DebtSummaryCard } from '../components/DebtSummaryCard';
import { useDebtAgenda } from '../hooks/useDebtAgenda';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

export function OpenDebtsScreen() {
  const router = useRouter();
  const {
    debts,
    visibleDebts,
    loading,
    loadError,
    refresh,
    togglePaid,
    confirmDelete,
  } = useDebtAgenda('open');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DebtListFilter>('all');
  const filteredDebts = useMemo(
    () => filterDebts(visibleDebts, 'open', query, filter),
    [visibleDebts, query, filter],
  );

  function showForm(debt?: Debt) {
    router.push({
      pathname: '/debt/form',
      params: debt ? { id: debt.id } : undefined,
    });
  }

  function showDetails(debt: Debt) {
    router.push({
      pathname: '/debt/[id]',
      params: { id: debt.id },
    });
  }

  function showPaymentEditor(debt: Debt) {
    router.push({
      pathname: '/debt/[id]/payment',
      params: { id: debt.id },
    });
  }

  function showInstallments(groupId: string) {
    router.push({
      pathname: '/installments/[groupId]',
      params: { groupId },
    });
  }

  function showPaidDebts() {
    router.navigate('/(tabs)/paid');
  }

  function showInstallmentPlans() {
    router.push('/installments');
  }

  function showOpenDebts() {
    router.navigate('/(tabs)');
  }

  function retryLoading() {
    void refresh().catch(() => {
      Alert.alert(
        'Não foi possível atualizar',
        'Não foi possível carregar sua agenda. Tente novamente.',
      );
    });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <DebtSummaryCard debts={debts} />

          <View style={styles.actionsHeading}>
            <View>
              <Text style={styles.sectionKicker}>ATALHOS</Text>
              <Text style={styles.sectionTitle}>Ações</Text>
            </View>
            <View style={styles.headingActions}>
              <Pressable
                accessibilityRole="button"
                onPress={showInstallmentPlans}
                style={styles.plansButton}
              >
                <Text style={styles.plansButtonText}>PLANOS</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/data-tools')}
                style={styles.plansButton}
              >
                <Text style={styles.plansButtonText}>DADOS</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.actions}
          >
            <DebtActionCard
              title="Nova"
              accessibilityLabel="Adicionar nova pendência"
              source={debtIllustrations.handsWithCoin}
              backgroundColor={colors.actionPink}
              onPress={() => showForm()}
            />
            <DebtActionCard
              title="Em aberto"
              accessibilityLabel="Ver pendências em aberto"
              source={debtIllustrations.walletCash}
              backgroundColor={colors.actionPurple}
              onPress={showOpenDebts}
            />
            <DebtActionCard
              title="Quitadas"
              accessibilityLabel="Ver pendências quitadas"
              source={debtIllustrations.currencyExchange}
              backgroundColor={colors.actionLavender}
              onPress={showPaidDebts}
            />
          </ScrollView>

          <View style={styles.listHeading}>
            <View>
              <Text style={styles.sectionKicker}>ACOMPANHAMENTO</Text>
              <Text style={styles.sectionTitle}>Próximos vencimentos</Text>
            </View>
          </View>

          {loadError ? (
            <DebtListState
              title="Sua agenda não abriu."
              message="Não foi possível carregar agora. Tente novamente."
              actionLabel="TENTAR DE NOVO ↗"
              onAction={retryLoading}
            />
          ) : loading ? (
            <DebtListState message="Abrindo sua agenda…" />
          ) : visibleDebts.length ? (
            <>
              <DebtListControls
                mode="open"
                query={query}
                filter={filter}
                onQueryChange={setQuery}
                onFilterChange={setFilter}
              />
              {filteredDebts.length ? (
                <View style={styles.debtList}>
                  {filteredDebts.map((debt) => (
                    <DebtCard
                      key={debt.id}
                      debt={debt}
                      onOpen={showDetails}
                      onTogglePaid={togglePaid}
                      onRegisterPayment={showPaymentEditor}
                      onDelete={confirmDelete}
                      onShowInstallments={showInstallments}
                    />
                  ))}
                </View>
              ) : (
                <DebtListState
                  title="Nenhuma pendência encontrada."
                  message="Ajuste a busca ou escolha outro filtro."
                />
              )}
            </>
          ) : (
            <DebtListState
              title="Tudo em dia por aqui."
              message="Adicione uma pendência e acompanhe seus próximos vencimentos."
            />
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  actionsHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
  },
  plansButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  headingActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  plansButtonText: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.7,
  },
  actions: {
    paddingRight: 20,
    marginBottom: 25,
  },
  listHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 8,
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
  debtList: {
    paddingTop: 5,
  },
});
