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

  const today = new Date();
  const dateLabel = today.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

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
          <View style={styles.greeting}>
            <Text style={styles.kicker}>SUA AGENDA FINANCEIRA</Text>
            <Text style={styles.title}>Em aberto</Text>
            <Text style={styles.date}>{dateLabel}</Text>
          </View>

          <DebtSummaryCard debts={debts} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adicionar nova pendência"
            onPress={() => showForm()}
            style={styles.addButton}
          >
            <View style={styles.addIcon}>
              <Text style={styles.addIconText}>+</Text>
            </View>
            <View style={styles.addCopy}>
              <Text style={styles.addTitle}>Nova pendência</Text>
              <Text style={styles.addDetail}>Registre um compromisso</Text>
            </View>
            <Text style={styles.addArrow}>↗</Text>
          </Pressable>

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
  greeting: {
    marginBottom: 2,
  },
  kicker: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 25,
    marginTop: 3,
  },
  date: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 10,
    textTransform: 'capitalize',
    marginTop: 4,
  },
  addButton: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: colors.primary,
    paddingHorizontal: 13,
    marginBottom: 25,
  },
  addIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
    marginRight: 11,
  },
  addIconText: {
    color: colors.onPrimary,
    fontFamily: fonts.regular,
    fontSize: 24,
    lineHeight: 27,
  },
  addCopy: {
    flex: 1,
  },
  addTitle: {
    color: colors.onPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  addDetail: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 3,
  },
  addArrow: {
    color: colors.warning,
    fontFamily: fonts.medium,
    fontSize: 20,
    marginLeft: 8,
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
