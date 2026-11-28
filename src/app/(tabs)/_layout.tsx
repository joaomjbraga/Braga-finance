import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.onPrimaryMuted,
        tabBarStyle: {
          backgroundColor: colors.primary,
          borderTopWidth: 0,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.medium,
          fontSize: 9,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Agenda',
          tabBarIcon: ({ color }) => (
            <Text
              style={{
                color,
                fontFamily: fonts.medium,
                fontSize: 20,
                lineHeight: 23,
              }}
            >
              ⌂
            </Text>
          ),
        }}
      />
      <Tabs.Screen
        name="paid"
        options={{
          title: 'Quitadas',
          tabBarIcon: ({ color }) => (
            <Text
              style={{
                color,
                fontFamily: fonts.medium,
                fontSize: 19,
                lineHeight: 23,
              }}
            >
              ✓
            </Text>
          ),
        }}
      />
    </Tabs>
  );
}
