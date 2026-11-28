import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DebtListState } from './DebtListState';
import { colors } from '../theme/colors';

type Props = {
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function DebtRouteState({
  title,
  message,
  actionLabel,
  onAction,
}: Props) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      <View style={styles.screen}>
        <DebtListState
          title={title}
          message={message}
          actionLabel={actionLabel}
          onAction={onAction}
        />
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
    paddingHorizontal: 20,
    paddingTop: 16,
  },
});
