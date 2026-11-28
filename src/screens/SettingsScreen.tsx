import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

export function SettingsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.kicker}>PREFERÊNCIAS</Text>
          <Text style={styles.title}>Configurações</Text>
          <Text style={styles.subtitle}>
            Ajustes e ferramentas para cuidar dos seus dados.
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionLabel}>SEUS DADOS</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir backup e exportação"
            onPress={() => router.push('/data-tools')}
            style={({ pressed }) => [
              styles.settingCard,
              pressed && styles.settingCardPressed,
            ]}
          >
            <View style={styles.iconWrap}>
              <Ionicons
                name="cloud-download-outline"
                size={22}
                color={colors.accent}
              />
            </View>
            <View style={styles.settingCopy}>
              <Text style={styles.settingTitle}>Backup e exportação</Text>
              <Text style={styles.settingDescription}>
                Salve, restaure ou exporte suas pendências.
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={19}
              color={colors.muted}
            />
          </Pressable>
          <Text style={styles.privacyNote}>
            Seus dados financeiros ficam armazenados neste aparelho.
          </Text>
        </ScrollView>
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
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
  },
  kicker: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 24,
    marginTop: 5,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  sectionLabel: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  settingCard: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  settingCardPressed: {
    opacity: 0.75,
  },
  iconWrap: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    marginRight: 12,
  },
  settingCopy: {
    flex: 1,
    paddingRight: 8,
  },
  settingTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  settingDescription: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  privacyNote: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 14,
  },
});
