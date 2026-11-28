import { useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { DebtRouteState } from '../../components/DebtRouteState';
import { useDebtAgenda } from '../../hooks/useDebtAgenda';
import { InstallmentPlansScreen } from '../../screens/InstallmentPlansScreen';

export default function InstallmentPlansRoute() {
  const router = useRouter();
  const { debts, loading, loadError, refresh } = useDebtAgenda('open');

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  if (loading && !debts.length && !loadError) {
    return <DebtRouteState message="Carregando planos parcelados…" />;
  }

  if (loadError) {
    return (
      <DebtRouteState
        title="Os planos parcelados não abriram."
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

  return (
    <InstallmentPlansScreen
      debts={debts}
      onBack={goBack}
      onOpen={(groupId) =>
        router.push({
          pathname: '/installments/[groupId]',
          params: { groupId },
        })
      }
    />
  );
}
