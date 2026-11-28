import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Debt } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import {
  formatCurrency,
  formatDate,
  localDateString,
  parseAmountInput,
  parseDateInput,
} from '../utils/debtFormatting';

type Props = {
  debt: Debt;
  onBack: () => void;
  onSave: (
    debt: Debt,
    amountCents: number,
    paidAt: string,
    notes: string,
  ) => Promise<void>;
};

export function PaymentEditorScreen({ debt, onBack, onSave }: Props) {
  const [amount, setAmount] = useState(
    (debt.remainingCents / 100).toFixed(2).replace('.', ','),
  );
  const [paidAt, setPaidAt] = useState(formatDate(localDateString()));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit() {
    const amountCents = parseAmountInput(amount);
    const paymentDate = parseDateInput(paidAt);
    if (!amountCents) {
      setError('Informe um valor válido, maior que zero.');
      return;
    }
    if (amountCents > debt.remainingCents) {
      setError('O pagamento não pode ser maior que o saldo restante.');
      return;
    }
    if (!paymentDate) {
      setError('Confira a data. Use o formato DD/MM/AAAA.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(debt, amountCents, paymentDate, notes);
      onBack();
    } catch {
      setError('Não foi possível registrar. Confira o saldo e tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar aos detalhes"
            onPress={onBack}
            style={styles.backButton}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.kicker}>ACOMPANHAMENTO</Text>
            <Text style={styles.title}>Registrar pagamento</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.debtCard}>
            <Text style={styles.debtTitle}>{debt.title}</Text>
            <Text style={styles.creditor}>
              {debt.creditor || 'Credor não informado'}
            </Text>
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>SALDO RESTANTE</Text>
              <Text style={styles.balance}>
                {formatCurrency(debt.remainingCents)}
              </Text>
            </View>
          </View>

          <Field
            label="Valor pago"
            value={amount}
            onChangeText={setAmount}
            placeholder="0,00"
            keyboardType="decimal-pad"
          />
          <Field
            label="Data do pagamento"
            value={paidAt}
            onChangeText={setPaidAt}
            placeholder="DD/MM/AAAA"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
          <Field
            label="Anotação (opcional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="Ex.: pagamento via Pix"
            multiline
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => void submit()}
            style={[styles.saveButton, saving && styles.disabled]}
          >
            <Text style={styles.saveText}>
              {saving ? 'REGISTRANDO…' : 'SALVAR PAGAMENTO'}
            </Text>
            <Text style={styles.saveArrow}>↗</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline = false,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'decimal-pad' | 'numbers-and-punctuation';
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        maxLength={maxLength}
        style={[styles.input, multiline && styles.multiline]}
      />
    </View>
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
  headerCopy: {
    flex: 1,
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
    paddingTop: 14,
    paddingBottom: 30,
  },
  debtCard: {
    borderRadius: 16,
    backgroundColor: colors.primary,
    padding: 16,
    marginBottom: 21,
  },
  debtTitle: {
    color: colors.onPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  creditor: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 4,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#FFFFFF33',
    marginTop: 14,
    paddingTop: 11,
  },
  balanceLabel: {
    color: colors.onPrimaryMuted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  balance: {
    color: colors.warning,
    fontFamily: fonts.bold,
    fontSize: 17,
  },
  field: {
    marginBottom: 15,
  },
  label: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginBottom: 7,
  },
  input: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.background,
    color: colors.ink,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginBottom: 13,
  },
  saveButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: colors.primary,
    paddingHorizontal: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  saveText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    letterSpacing: 0.7,
  },
  saveArrow: {
    color: colors.warning,
    fontFamily: fonts.medium,
    fontSize: 20,
  },
  disabled: {
    opacity: 0.65,
  },
});
