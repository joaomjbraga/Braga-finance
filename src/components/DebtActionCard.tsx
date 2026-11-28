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
  accessibilityLabel: string;
  source: ImageSourcePropType;
  backgroundColor: string;
  onPress: () => void;
};

export function DebtActionCard({
  title,
  accessibilityLabel,
  source,
  backgroundColor,
  onPress,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={styles.pressable}
    >
      <View style={[styles.card, { backgroundColor }]}>
        <Image source={source} resizeMode="contain" style={styles.illustration} />
        <View style={styles.action}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          <Text style={styles.arrow}>→</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    width: 104,
    height: 112,
    marginRight: 11,
  },
  card: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 21,
    paddingHorizontal: 10,
    paddingBottom: 9,
    justifyContent: 'flex-end',
  },
  illustration: {
    position: 'absolute',
    width: 78,
    height: 78,
    top: 1,
    alignSelf: 'center',
  },
  action: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    color: colors.onPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    marginRight: 4,
  },
  arrow: {
    color: colors.onPrimary,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
});
