import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

type Props = {
  title: string;
  detail: string;
  source: ImageSourcePropType;
  gradient: readonly [string, string];
  onPress: () => void;
};

export function DebtQuickActionCard({
  title,
  detail,
  source,
  gradient,
  onPress,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${detail}`}
      onPress={onPress}
      style={styles.pressable}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: gradient[0],
            backgroundImage: `linear-gradient(135deg, ${gradient[0]}, ${gradient[1]})`,
          },
        ]}
      >
        <Image source={source} resizeMode="contain" style={styles.illustration} />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
        <Text style={styles.arrow}>→</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    width: 112,
    height: 106,
    marginRight: 10,
  },
  card: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 9,
    justifyContent: 'flex-end',
  },
  illustration: {
    position: 'absolute',
    width: 62,
    height: 61,
    top: 5,
    right: -3,
  },
  title: {
    color: colors.onPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  detail: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.regular,
    fontSize: 9,
    marginTop: 3,
    paddingRight: 17,
  },
  arrow: {
    position: 'absolute',
    right: 10,
    bottom: 9,
    color: colors.onPrimary,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
});
