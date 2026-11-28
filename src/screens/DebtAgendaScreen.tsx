import { useState } from 'react';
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
import { DebtCard } from '../components/DebtCard';
import { DebtEditorModal } from '../components/DebtEditorModal';
import { DebtListState } from '../components/DebtListState';
import { DebtQuickActionCard } from '../components/DebtQuickActionCard';
import { DebtSummaryCard } from '../components/DebtSummaryCard';
import { useDebtAgenda } from '../hooks/useDebtAgenda';
import type { Debt, DebtDraft, DebtStatus } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

type Props = {
  mode: DebtStatus;
};

export function DebtAgendaScreen({ mode }: Props) {
  const router = useRouter();
  const [formVisible, setFormVisible] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const {
    debts,
    visibleDebts,
    openCount,
    loading,
    loadError,
    refresh,
    saveDebt,
    togglePaid,
    confirmDelete,
  } = useDebtAgenda(mode);

  const today = new Date();
  const dateLabel = today.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  function showForm(debt: Debt | null = null) {
    setEditingDebt(debt);
    setFormVisible(true);
  }

  function closeForm() {
    setFormVisible(false);
    setEditingDebt(null);
  }

  function selectView(target: DebtStatus) {
    router.navigate(target === 'open' ? '/(tabs)' : '/(tabs)/paid');
  }

  function retryLoading() {
    void refresh().catch(() => {
      Alert.alert(
        'Não foi possível atualizar',
        'Não foi possível carregar sua agenda. Tente novamente.',
      );
    });
  }

  async function handleSave(draft: DebtDraft) {
    await saveDebt(draft, editingDebt);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.greetingRow}>
            <View style={styles.greetingCopy}>
              <Text style={styles.hello}>Olá!</Text>
              <Text style={styles.welcome}>Bem-vindo de volta!</Text>
              <Text style={styles.today}>{dateLabel}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sobre os lembretes"
              onPress={() =>
                Alert.alert(
                  'Lembretes de vencimento',
                  'As dívidas em aberto podem gerar um lembrete às 09:00 no dia do vencimento.',
                )
              }
              style={styles.bellButton}
            >
              <View style={styles.bellBody} />
              <View style={styles.bellBase} />
              <View style={styles.bellClapper} />
              <View style={styles.notificationDot} />
            </Pressable>
          </View>

          <DebtSummaryCard debts={debts} />

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionKicker}>SEU DIA A DIA</Text>
              <Text style={styles.sectionTitle}>Ações rápidas</Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickActions}
          >
            <DebtQuickActionCard
              title="Nova dívida"
              detail="Adicionar agora"
              source={debtIllustrations.handsWithCoin}
              gradient={[colors.accent, colors.warning]}
              onPress={() => showForm()}
            />
            <DebtQuickActionCard
              title="Em aberto"
              detail={`${openCount} em acompanhamento`}
              source={debtIllustrations.walletCash}
              gradient={[colors.primaryDeep, colors.primaryLight]}
              onPress={() => selectView('open')}
            />
            <DebtQuickActionCard
              title="Quitadas"
              detail="Ver histórico"
              source={debtIllustrations.currencyExchange}
              gradient={[colors.primary, colors.primaryLight]}
              onPress={() => selectView('paid')}
            />
          </ScrollView>

          <View style={[styles.sectionHeading, styles.debtSectionHeading]}>
            <View>
              <Text style={styles.sectionKicker}>
                {mode === 'open' ? 'ACOMPANHAMENTO' : 'SEU HISTÓRICO'}
              </Text>
              <Text style={styles.sectionTitle}>
                {mode === 'open' ? 'Próximos vencimentos' : 'Dívidas quitadas'}
              </Text>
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
                  onEdit={showForm}
                  onTogglePaid={togglePaid}
                  onDelete={confirmDelete}
                />
              ))}
            </View>
          ) : (
            <DebtListState
              title={mode === 'open' ? 'Tudo em dia por aqui.' : 'Ainda sem registros.'}
              message={
                mode === 'open'
                  ? 'Adicione uma dívida e acompanhe cada vencimento.'
                  : 'As dívidas que você quitar aparecem aqui.'
              }
            />
          )}
        </ScrollView>
      </View>
      <DebtEditorModal
        visible={formVisible}
        debt={editingDebt}
        onClose={closeForm}
        onSave={handleSave}
      />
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
    paddingTop: 17,
    paddingBottom: 22,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greetingCopy: {
    flex: 1,
  },
  hello: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  welcome: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 18,
    marginTop: 2,
  },
  today: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 10,
    textTransform: 'capitalize',
    marginTop: 5,
  },
  bellButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    marginLeft: 12,
  },
  bellBody: {
    width: 13,
    height: 14,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomWidth: 2,
  },
  bellBase: {
    position: 'absolute',
    width: 17,
    height: 2,
    top: 27,
    backgroundColor: colors.primary,
  },
  bellClapper: {
    position: 'absolute',
    width: 4,
    height: 3,
    top: 30,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.primary,
  },
  notificationDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    top: 8,
    right: 9,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 12,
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
  quickActions: {
    paddingRight: 20,
  },
  debtSectionHeading: {
    marginTop: 23,
    marginBottom: 4,
  },
  debtList: {
    paddingTop: 5,
  },
});
