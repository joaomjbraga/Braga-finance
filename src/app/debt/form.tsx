import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { DebtRouteState } from '../../components/DebtRouteState';
import { useDebtAgenda } from '../../hooks/useDebtAgenda';
import { DebtEditorScreen } from '../../screens/DebtEditorScreen';

export default function DebtFormRoute() {
  const router = useRouter();
  const { id, groupId } = useLocalSearchParams<{
    id?: string;
    groupId?: string;
  }>();
  const { debts, loading, loadError, refresh, saveDebt } = useDebtAgenda('open');
  const installmentPlan = groupId
    ? debts
        .filter((item) => item.installmentGroupId === groupId)
        .sort(
          (first, second) =>
            first.installmentNumber - second.installmentNumber,
        )
    : undefined;
  const debt = groupId
    ? installmentPlan?.find(
        (item) => item.status === 'open' || item.status === 'partial',
      ) ?? null
    : id
      ? debts.find((item) => item.id === id) ?? null
      : null;

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  if ((id || groupId) && loading) {
    return (
      <DebtRouteState
        message={groupId ? 'Carregando plano de parcelas…' : 'Carregando pendência…'}
      />
    );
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

  if (groupId && (loadError || !debt || !installmentPlan?.length)) {
    return (
      <DebtRouteState
        title={
          loadError
            ? 'Não foi possível abrir o plano.'
            : 'Não há parcelas em aberto para editar.'
        }
        message={
          loadError
            ? 'Tente carregar os dados novamente.'
            : 'As parcelas pagas e canceladas foram preservadas.'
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

  const isNewDebt = !id && !groupId;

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
        installmentPlan={groupId ? installmentPlan : undefined}
        isSheet={isNewDebt}
        onBack={goBack}
        onSave={(draft, editingDebt, plan) =>
          saveDebt(draft, editingDebt, plan)
        }
      />
    </>
  );
}
