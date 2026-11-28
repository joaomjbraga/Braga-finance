import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { Debt, DebtDraft } from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import {
  formatDate,
  localDateString,
  parseAmountInput,
  parseDateInput,
} from '../utils/debtFormatting';

type Props = {
  visible: boolean;
  debt: Debt | null;
  onClose: () => void;
  onSave: (draft: DebtDraft) => Promise<void>;
};

type FormValues = {
  title: string;
  creditor: string;
  amount: string;
  dueDate: string;
  notes: string;
};

const emptyForm = (): FormValues => ({
  title: '',
  creditor: '',
  amount: '',
  dueDate: formatDate(localDateString()),
  notes: '',
});

export function DebtEditorModal({ visible, debt, onClose, onSave }: Props) {
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setForm(
      debt
        ? {
            title: debt.title,
            creditor: debt.creditor,
            amount: (debt.amountCents / 100).toFixed(2).replace('.', ','),
            dueDate: formatDate(debt.dueDate),
            notes: debt.notes,
          }
        : emptyForm(),
    );
    setError('');
  }, [debt, visible]);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit() {
    const amountCents = parseAmountInput(form.amount);
    const dueDate = parseDateInput(form.dueDate);

    if (!form.title.trim()) {
      setError('Dê um nome para esta dívida.');
      return;
    }
    if (!amountCents) {
      setError('Informe um valor válido, maior que zero.');
      return;
    }
    if (!dueDate) {
      setError('Confira a data. Use o formato DD/MM/AAAA.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        title: form.title,
        creditor: form.creditor,
        amountCents,
        dueDate,
        notes: form.notes,
      });
      onClose();
    } catch {
      setError('Não foi possível salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardArea}
        >
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.headingRow}>
              <View>
                <Text style={styles.kicker}>SUA AGENDA FINANCEIRA</Text>
                <Text style={styles.heading}>
                  {debt ? 'Ajustar dívida' : 'Nova dívida'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar formulário"
                onPress={onClose}
                style={styles.closeButton}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.form}
            >
              <Field
                label="O que é essa dívida?"
                value={form.title}
                onChangeText={(value) => update('title', value)}
                placeholder="Ex.: Parcela do curso"
                autoCapitalize="sentences"
              />
              <Field
                label="Para quem?"
                value={form.creditor}
                onChangeText={(value) => update('creditor', value)}
                placeholder="Pessoa, empresa ou banco"
                autoCapitalize="words"
              />
              <View style={styles.row}>
                <View style={styles.amountField}>
                  <Field
                    label="Valor"
                    value={form.amount}
                    onChangeText={(value) => update('amount', value)}
                    placeholder="0,00"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.dateField}>
                  <Field
                    label="Vencimento"
                    value={form.dueDate}
                    onChangeText={(value) => update('dueDate', value)}
                    placeholder="DD/MM/AAAA"
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                  />
                </View>
              </View>
              <Field
                label="Anotações"
                value={form.notes}
                onChangeText={(value) => update('notes', value)}
                placeholder="Detalhes que você queira lembrar"
                multiline
              />
              <Text style={styles.reminderNote}>
                LEMBRETE · NO DIA DO VENCIMENTO, ÀS 09:00
              </Text>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={submit}
                style={[styles.saveButton, saving && styles.disabled]}
              >
                <Text style={styles.saveText}>
                  {saving ? 'SALVANDO…' : debt ? 'SALVAR ALTERAÇÕES' : 'GUARDAR NA AGENDA'}
                </Text>
                <Text style={styles.saveArrow}>↗</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'decimal-pad' | 'numbers-and-punctuation';
  maxLength?: number;
};

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  autoCapitalize = 'sentences',
  keyboardType = 'default',
  maxLength,
}: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        multiline={multiline}
        maxLength={maxLength}
        style={[styles.input, multiline && styles.multiline]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#000000B8',
  },
  keyboardArea: {
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderColor: colors.line,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 11,
    paddingHorizontal: 22,
    maxHeight: '91%',
  },
  handle: {
    width: 30,
    height: 2,
    backgroundColor: colors.muted,
    alignSelf: 'center',
    marginBottom: 20,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  kicker: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 1,
  },
  heading: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 24,
    letterSpacing: -0.5,
    marginTop: 3,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 26,
    lineHeight: 28,
  },
  form: {
    paddingBottom: 30,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  amountField: {
    flex: 1,
  },
  dateField: {
    flex: 1.15,
  },
  field: {
    marginBottom: 15,
    flex: 1,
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
    minHeight: 82,
    textAlignVertical: 'top',
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginBottom: 13,
  },
  reminderNote: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 9,
    letterSpacing: 0.8,
    marginBottom: 14,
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
