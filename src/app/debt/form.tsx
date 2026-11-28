import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { DebtRouteState } from '../../components/DebtRouteState';
import { useDebtAgenda } from '../../hooks/useDebtAgenda';
import { DebtEditorScreen } from '../../screens/DebtEditorScreen';

export default function DebtFormRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { debts, loading, loadError, refresh, saveDebt } = useDebtAgenda('open');
  const debt = id ? debts.find((item) => item.id === id) : null;

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  if (id && loading) {
    return <DebtRouteState message="Carregando pendência…" />;
  }

  if (id && (loadError || !debt)) {
    return (
      <DebtRouteState
        title={loadError ? 'Não foi possível abrir a pendência.' : 'Pendência não encontrada.'}
        message={
          loadError
            ? 'Confira sua conexão com o armazenamento local e tente novamente.'
            : 'Ela pode ter sido excluída da agenda.'
        }
        actionLabel={loadError ? 'TENTAR DE NOVO ↗' : 'VOLTAR'}
        onAction={
          loadError
            ? () =>
                void refresh().catch(() =>
                  Alert.alert(
                    'Não foi possível atualizar',
                    'Tente novamente em instantes.',
                  ),
                )
            : goBack
        }
      />
    );
  }

  const isNewDebt = !id;

  return (
    <>
      {isNewDebt ? (
        <Stack.Screen
          options={{
            presentation: 'transparentModal',
            animation: 'slide_from_bottom',
            contentStyle: { backgroundColor: 'transparent' },
            gestureEnabled: true,
          }}
        />
      ) : null}
      <DebtEditorScreen
        debt={debt ?? null}
        isSheet={isNewDebt}
        onBack={goBack}
        onSave={(draft) => saveDebt(draft, debt ?? null)}
      />
    </>
  );
}
