import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { DebtRouteState } from '../../components/DebtRouteState';
import { useDebtAgenda } from '../../hooks/useDebtAgenda';
import { DebtDetailsScreen } from '../../screens/DebtDetailsScreen';

export default function DebtDetailsRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    debts,
    loading,
    loadError,
    refresh,
    togglePaid,
    undoPayment,
    stopRecurrence,
    confirmDelete,
  } = useDebtAgenda('open');
  const debt = debts.find((item) => item.id === id);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  if (loading) {
    return <DebtRouteState message="Carregando pendência…" />;
  }

  if (loadError || !debt) {
    return (
      <DebtRouteState
        title={loadError ? 'Não foi possível abrir a pendência.' : 'Pendência não encontrada.'}
        message={
          loadError
            ? 'Tente carregar os dados novamente.'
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

  return (
    <DebtDetailsScreen
      debt={debt}
      onBack={goBack}
      onEdit={() =>
        router.push({
          pathname: '/debt/form',
          params: { id: debt.id },
        })
      }
      onTogglePaid={() => togglePaid(debt)}
      onRegisterPayment={() =>
        router.push({
          pathname: '/debt/[id]/payment',
          params: { id: debt.id },
        })
      }
      onUndoPayment={(paymentId) => undoPayment(debt, paymentId)}
      onStopRecurrence={() => stopRecurrence(debt)}
      onDelete={() => confirmDelete(debt)}
      onShowInstallments={() => {
        if (debt.installmentGroupId) {
          router.push({
            pathname: '/installments/[groupId]',
            params: { groupId: debt.installmentGroupId },
          });
        }
      }}
    />
  );
}
