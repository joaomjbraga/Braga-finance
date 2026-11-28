import {
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DebtCard } from '../components/DebtCard';
import { DebtListState } from '../components/DebtListState';
import { DebtRouteState } from '../components/DebtRouteState';
import { useDebtAgenda } from '../hooks/useDebtAgenda';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

export function PaidDebtsScreen() {
  const router = useRouter();
  const {
    visibleDebts,
    loading,
    loadError,
    refresh,
    togglePaid,
    confirmDelete,
  } = useDebtAgenda('paid');

  function showDetails(debt: Debt) {
    router.push({
      pathname: '/debt/[id]',
      params: { id: debt.id },
    });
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
          </View>

          {loadError ? (
            <DebtListState
              title="Seu histórico não abriu."
              message="Não foi possível carregar agora. Tente novamente."
              actionLabel="TENTAR DE NOVO ↗"
              onAction={retryLoading}
            />
          ) : visibleDebts.length ? (
            <View style={styles.debtList}>
              {visibleDebts.map((debt) => (
                <DebtCard
                  key={debt.id}
                  debt={debt}
                  onOpen={showDetails}
                  onTogglePaid={togglePaid}
                  onDelete={confirmDelete}
                />
              ))}
            </View>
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
