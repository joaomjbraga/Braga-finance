import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { DebtRouteState } from '../../components/DebtRouteState';
import { useDebtAgenda } from '../../hooks/useDebtAgenda';
import { InstallmentPlanScreen } from '../../screens/InstallmentPlanScreen';

export default function InstallmentPlanRoute() {
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const {
    debts,
    loading,
    loadError,
    refresh,
    togglePaid,
    cancelInstallment,
  } = useDebtAgenda('open');
  const installments = debts.filter(
    (debt) => debt.installmentGroupId === groupId,
  );

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  if (loading && !debts.length && !loadError) {
    return <DebtRouteState message="Carregando parcelas…" />;
  }

  if (loadError) {
    return (
      <DebtRouteState
        title="O histórico das parcelas não abriu."
        message="Não foi possível carregar agora. Tente novamente."
        actionLabel="TENTAR DE NOVO ↗"
        onAction={() =>
          void refresh().catch(() =>
            Alert.alert(
              'Não foi possível atualizar',
              'Tente novamente em instantes.',
            ),
          )
        }
      />
    );
  }

  if (!installments.length) {
    return (
      <DebtRouteState
        title="Plano não encontrado."
        message="As parcelas podem ter sido removidas da agenda."
        actionLabel="VOLTAR"
        onAction={goBack}
      />
    );
  }

  return (
    <InstallmentPlanScreen
      installments={installments}
      onBack={goBack}
      onOpen={(debt) =>
        router.push({
          pathname: '/debt/[id]',
          params: { id: debt.id },
        })
      }
      onTogglePaid={togglePaid}
      onRegisterPayment={(debt) =>
        router.push({
          pathname: '/debt/[id]/payment',
          params: { id: debt.id },
        })
      }
      onCancel={cancelInstallment}
      onEditPlan={() =>
        router.push({
          pathname: '/debt/form',
          params: { groupId },
        })
      }
    />
  );
}
