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
import { DebtCard } from '../components/DebtCard';
import {
  DebtListControls,
  filterDebts,
  type DebtListFilter,
} from '../components/DebtListControls';
import { DebtListState } from '../components/DebtListState';
import { DebtRouteState } from '../components/DebtRouteState';
import { useDebtAgenda } from '../hooks/useDebtAgenda';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

export function PaidDebtsScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DebtListFilter>('all');
  const {
    visibleDebts,
    loading,
    loadError,
    refresh,
    clearCompletedDebtHistory,
    togglePaid,
    confirmDelete,
  } = useDebtAgenda('paid');
  const filteredDebts = useMemo(
    () => filterDebts(visibleDebts, 'paid', query, filter),
    [visibleDebts, query, filter],
  );

  function showDetails(debt: Debt) {
    router.push({
      pathname: '/debt/[id]',
      params: { id: debt.id },
    });
  }

  function showInstallments(groupId: string) {
    router.push({
      pathname: '/installments/[groupId]',
      params: { groupId },
    });
  }

  function confirmClearHistory() {
    Alert.alert(
      'Limpar histórico concluído?',
      'Serão removidas as pendências avulsas quitadas e os planos totalmente quitados. Planos em andamento e parcelas canceladas serão preservados. Esta ação não pode ser desfeita.',
      [
        { text: 'Manter histórico', style: 'cancel' },
        {
          text: 'Limpar histórico',
          style: 'destructive',
          onPress: () => {
            void clearCompletedDebtHistory()
              .then(({ removedCount, reminderCleanupFailed }) => {
                Alert.alert(
                  reminderCleanupFailed
                    ? 'Histórico limpo com aviso'
                    : removedCount
                      ? 'Histórico limpo'
                      : 'Nada para limpar',
                  reminderCleanupFailed
                    ? `${removedCount} registro${removedCount === 1 ? '' : 's'} removido${removedCount === 1 ? '' : 's'}, mas alguns lembretes antigos podem continuar agendados.`
                    : removedCount
                      ? `${removedCount} registro${removedCount === 1 ? '' : 's'} removido${removedCount === 1 ? '' : 's'}.`
                      : 'Não há dívidas avulsas ou planos totalmente quitados. O histórico de planos ativos foi preservado.',
                );
              })
              .catch(() =>
                Alert.alert(
                  'Não foi possível limpar',
                  'O histórico não foi removido. Tente novamente.',
                ),
              );
          },
        },
      ],
    );
  }

  function retryLoading() {
    void refresh().catch(() => {
      Alert.alert(
        'Não foi possível atualizar',
        'Não foi possível carregar seu histórico. Tente novamente.',
      );
    });
  }

  if (loading && !visibleDebts.length && !loadError) {
    return <DebtRouteState message="Carregando seu histórico…" />;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.listHeading}>
            <View>
              <Text style={styles.sectionKicker}>REGISTROS CONCLUÍDOS</Text>
              <Text style={styles.sectionTitle}>Histórico de quitação</Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/installments')}
                style={styles.plansButton}
              >
                <Text style={styles.plansButtonText}>PLANOS</Text>
              </Pressable>
              {visibleDebts.length ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Limpar histórico de quitadas"
                  onPress={confirmClearHistory}
                  style={styles.clearButton}
                >
                  <Text style={styles.clearButtonText}>LIMPAR</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {loadError ? (
            <DebtListState
              title="Seu histórico não abriu."
              message="Não foi possível carregar agora. Tente novamente."
              actionLabel="TENTAR DE NOVO ↗"
              onAction={retryLoading}
            />
          ) : visibleDebts.length ? (
            <>
              <DebtListControls
                mode="paid"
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
              title="Seu histórico começa aqui."
              message="As pendências que você quitar aparecerão nesta tela."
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
    paddingTop: 18,
    paddingBottom: 24,
  },
  listHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  plansButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  plansButtonText: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.7,
  },
  clearButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  clearButtonText: {
    color: colors.danger,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.7,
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
