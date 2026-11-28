import { useEffect } from 'react';
import { View } from 'react-native';
import { Lato_400Regular } from '@expo-google-fonts/lato/400Regular';
import { Lato_700Bold } from '@expo-google-fonts/lato/700Bold';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

SplashScreen.preventAutoHideAsync().catch((error: unknown) => {
  console.error('Could not keep the splash screen visible.', error);
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Lato: Lato_400Regular,
    LatoMedium: Lato_400Regular,
    LatoSemiBold: Lato_700Bold,
    LatoBold: Lato_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch((error: unknown) => {
        console.error('Could not hide the splash screen.', error);
      });
    }
  }, [fontsLoaded, fontError]);

  if (fontError) throw fontError;
  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaProvider>
  );
}
