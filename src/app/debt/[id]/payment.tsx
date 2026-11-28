import { Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DebtRouteState } from '../../../components/DebtRouteState';
import { useDebtAgenda } from '../../../hooks/useDebtAgenda';
import { PaymentEditorScreen } from '../../../screens/PaymentEditorScreen';

export default function DebtPaymentRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { debts, loading, loadError, refresh, registerPayment } =
    useDebtAgenda('open');
  const debt = debts.find((item) => item.id === id);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  if (loading) {
    return <DebtRouteState message="Carregando pendência…" />;
  }

  if (loadError || !debt || debt.status === 'paid' || debt.status === 'cancelled') {
    return (
      <DebtRouteState
        title={
          loadError
            ? 'Não foi possível abrir a pendência.'
            : 'Não há saldo para registrar.'
        }
        message={
          loadError
            ? 'Tente carregar os dados novamente.'
            : 'A pendência pode estar quitada, cancelada ou ter sido removida.'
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
    <PaymentEditorScreen
      debt={debt}
      onBack={goBack}
      onSave={registerPayment}
    />
  );
}
