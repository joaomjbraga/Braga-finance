import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

type Props = {
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function DebtListState({
  title,
  message,
  actionLabel,
  onAction,
}: Props) {
  return (
    <View style={styles.container}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <Text style={[styles.message, title && styles.messageWithTitle]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={styles.action}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 18,
    marginTop: 7,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  message: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  messageWithTitle: {
    marginTop: 7,
  },
  action: {
    minHeight: 36,
    justifyContent: 'center',
    marginTop: 8,
  },
  actionText: {
    color: colors.primaryLight,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
});
