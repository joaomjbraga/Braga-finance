import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  listDebts,
  replaceDebtDatabase,
} from '../database/debtRepository';
import {
  cancelDebtReminders,
  syncDebtReminders,
} from '../notifications/debtReminders';
import {
  createBackupFile,
  createCsvFile,
  parseBackupText,
} from '../services/backupService';
import type { DebtDatabaseBackup } from '../database/debtRepository';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';

export function DataToolsScreen() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function shareFile(createFile: () => Promise<string>, mimeType: string) {
    setBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error('O compartilhamento não está disponível neste aparelho.');
      }
      const uri = await createFile();
      await Sharing.shareAsync(uri, {
        mimeType,
        dialogTitle: 'Salvar ou compartilhar arquivo',
      });
    } catch (error) {
      Alert.alert(
        'Não foi possível exportar',
        errorMessage(error, 'Tente novamente.'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function chooseBackup() {
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/json'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const text = await FileSystem.readAsStringAsync(result.assets[0].uri);
      const backup = parseBackupText(text);
      setBusy(false);
      confirmRestore(backup);
    } catch (error) {
      Alert.alert(
        'Backup inválido',
        errorMessage(error, 'Escolha um backup JSON do Braga Finance.'),
      );
    } finally {
      setBusy(false);
    }
  }

  function confirmRestore(backup: DebtDatabaseBackup) {
    Alert.alert(
      'Substituir os dados atuais?',
      'A restauração substituirá as pendências, pagamentos e recorrências deste aparelho pelos dados do backup. Esta ação não pode ser desfeita.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar backup',
          style: 'destructive',
          onPress: () => void restoreBackup(backup),
        },
      ],
    );
  }

  async function restoreBackup(backup: DebtDatabaseBackup) {
    setBusy(true);
    try {
      const removedIds = await replaceDebtDatabase(backup);
      let reminderWarning = false;
      try {
        await cancelDebtReminders(removedIds);
        const debts = await listDebts();
        const reminderResult = await syncDebtReminders(debts);
        reminderWarning = reminderResult === 'permission-denied';
      } catch {
        reminderWarning = true;
      }
      Alert.alert(
        reminderWarning ? 'Backup restaurado com aviso' : 'Backup restaurado',
        reminderWarning
          ? 'Os dados foram restaurados, mas os lembretes podem precisar ser reativados nas configurações do Android.'
          : 'Pendências, pagamentos e recorrências foram restaurados.',
        [{ text: 'Concluir', onPress: () => router.back() }],
      );
    } catch (error) {
      Alert.alert(
        'Não foi possível restaurar',
        errorMessage(error, 'Os dados atuais foram mantidos. Tente novamente.'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar às configurações"
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <View>
            <Text style={styles.kicker}>SEUS DADOS</Text>
            <Text style={styles.title}>Backup e exportação</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.intro}>
            Seus dados ficam neste aparelho. Guarde uma cópia em um local seguro
            para recuperá-los se trocar de celular.
          </Text>

          <DataAction
            title="Criar backup completo"
            description="JSON com pendências, pagamentos, parcelas e recorrências; pode ser restaurado no app."
            label={busy ? 'AGUARDE…' : 'COMPARTILHAR BACKUP'}
            disabled={busy}
            onPress={() =>
              void shareFile(createBackupFile, 'application/json')
            }
          />
          <DataAction
            title="Exportar planilha"
            description="CSV com valores originais, pagos e saldo de cada pendência para abrir em uma planilha."
            label={busy ? 'AGUARDE…' : 'EXPORTAR CSV'}
            disabled={busy}
            onPress={() =>
              void shareFile(async () => createCsvFile(await listDebts()), 'text/csv')
            }
          />
          <DataAction
            title="Restaurar backup"
            description="Importa um backup JSON e substitui os dados atuais somente após sua confirmação."
            label={busy ? 'AGUARDE…' : 'ESCOLHER ARQUIVO'}
            disabled={busy}
            destructive
            onPress={() => void chooseBackup()}
          />
          <Text style={styles.warning}>
            O arquivo exportado contém informações financeiras pessoais.
            Compartilhe-o apenas com quem você confia.
          </Text>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function DataAction({
  title,
  description,
  label,
  disabled,
  destructive = false,
  onPress,
}: {
  title: string;
  description: string;
  label: string;
  disabled: boolean;
  destructive?: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.actionCard}>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionDescription}>{description}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onPress}
        style={[
          styles.actionButton,
          destructive && styles.destructiveButton,
          disabled && styles.disabled,
        ]}
      >
        <Text
          style={[
            styles.actionButtonText,
            destructive && styles.destructiveButtonText,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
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
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    marginRight: 13,
  },
  backArrow: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.medium,
    fontSize: 32,
    lineHeight: 34,
    marginTop: -4,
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
    fontSize: 20,
    marginTop: 3,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  intro: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  actionCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    backgroundColor: colors.background,
    padding: 15,
    marginBottom: 12,
  },
  actionTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  actionDescription: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },
  actionButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.primary,
    marginTop: 13,
  },
  actionButtonText: {
    color: colors.onPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  destructiveButton: {
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: 'transparent',
  },
  destructiveButtonText: {
    color: colors.danger,
  },
  disabled: {
    opacity: 0.5,
  },
  warning: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 7,
  },
});
