import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

const BAR_HEIGHT = 74;
const SIDE_MARGIN = 16;
const NOTCH_HALF_WIDTH = 62;
const NOTCH_DEPTH = 38;
const NOTCH_SIZE = NOTCH_HALF_WIDTH * 2;
const BUTTON_SIZE = 58;

const ICONS: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  index: { active: 'home', inactive: 'home-outline' },
  paid: { active: 'checkmark-circle', inactive: 'checkmark-circle-outline' },
  calendar: { active: 'calendar', inactive: 'calendar-outline' },
  settings: { active: 'settings', inactive: 'settings-outline' },
};

export function CustomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const leftRoutes = state.routes.filter(
    (route) => route.name === 'index' || route.name === 'paid',
  );
  const rightRoutes = state.routes.filter(
    (route) => route.name === 'calendar' || route.name === 'settings',
  );

  function renderTab(route: (typeof state.routes)[number]) {
    const routeIndex = state.routes.findIndex((item) => item.key === route.key);
    const { options } = descriptors[route.key];
    const focused = state.index === routeIndex;
    const color = focused ? colors.accent : colors.onPrimaryMuted;
    const icon = ICONS[route.name];
    const label = options.title ?? route.name;

    const onPress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        navigateToTab(route.key);
      }
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityState={focused ? { selected: true } : {}}
        accessibilityLabel={label}
        onPress={onPress}
        onLongPress={() =>
          emitter.emit({
            type: 'tabLongPress',
            target: route.key,
          })
        }
        style={styles.item}
      >
        {icon && (
          <Ionicons
            name={focused ? icon.active : icon.inactive}
            size={26}
            color={color}
          />
        )}
        <Text style={[styles.label, { color }]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          paddingHorizontal: SIDE_MARGIN,
          paddingTop: BUTTON_SIZE / 2,
        },
      ]}
    >
      <View
        onLayout={({ nativeEvent }) => setBarWidth(nativeEvent.layout.width)}
        style={styles.bar}
      >
        {barWidth > 0 ? (
          <>
            <View pointerEvents="none" style={styles.barBackground} />
            <View
              pointerEvents="none"
              style={[
                styles.notchMask,
                {
                  left: barWidth / 2 - NOTCH_HALF_WIDTH,
                  width: NOTCH_SIZE,
                },
              ]}
            >
              <View style={styles.notchCircle} />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nova pendência"
              onPress={() => router.push('/debt/form')}
              style={[
                styles.createButton,
                { left: barWidth / 2 - BUTTON_SIZE / 2, top: -BUTTON_SIZE / 2 },
              ]}
            >
              <Ionicons name="add" size={32} color={colors.onPrimary} />
            </Pressable>

            <View style={styles.row}>
              <View style={styles.leftGroup}>
                {leftRoutes.map(renderTab)}
              </View>
              <View style={styles.centerSpace} />
              <View style={styles.rightGroup}>
                {rightRoutes.map(renderTab)}
              </View>
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  bar: {
    width: '100%',
    height: BAR_HEIGHT,
  },
  barBackground: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.primary,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  notchMask: {
    position: 'absolute',
    top: 0,
    height: NOTCH_DEPTH,
    overflow: 'hidden',
  },
  notchCircle: {
    position: 'absolute',
    top: NOTCH_DEPTH - NOTCH_SIZE,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_HALF_WIDTH,
    backgroundColor: colors.background,
  },
  row: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 4,
  },
  leftGroup: {
    width: '40%',
    flexDirection: 'row',
  },
  centerSpace: {
    width: '20%',
  },
  rightGroup: {
    width: '40%',
    flexDirection: 'row',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  createButton: {
    position: 'absolute',
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    zIndex: 2,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});