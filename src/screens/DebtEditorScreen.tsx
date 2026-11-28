import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  MAX_INSTALLMENT_COUNT,
  type Debt,
  type DebtDraft,
} from '../types/debt';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import {
  formatDate,
  localDateString,
  parseAmountInput,
  parseDateInput,
} from '../utils/debtFormatting';

type Props = {
  debt: Debt | null;
  installmentPlan?: Debt[];
  isSheet?: boolean;
  onBack: () => void;
  onSave: (
    draft: DebtDraft,
    editingDebt: Debt | null,
    installmentPlan?: Debt[],
  ) => Promise<void>;
};

type FormValues = {
  title: string;
  creditor: string;
  amount: string;
  dueDate: string;
  notes: string;
  isInstallment: boolean;
  installmentCount: string;
  isRecurring: boolean;
};

const emptyForm = (): FormValues => ({
  title: '',
  creditor: '',
  amount: '',
  dueDate: formatDate(localDateString()),
  notes: '',
  isInstallment: false,
  installmentCount: '2',
  isRecurring: false,
});

export function DebtEditorScreen({
  debt,
  installmentPlan,
  isSheet = false,
  onBack,
  onSave,
}: Props) {
  const openPlanInstallments = installmentPlan
    ?.filter(
      (installment) =>
        installment.status === 'open' || installment.status === 'partial',
    )
    .sort(
      (first, second) => first.installmentNumber - second.installmentNumber,
    );
  const planAnchor = openPlanInstallments?.[0];
  const formDebt = planAnchor ?? debt;
  const openInstallmentCount = openPlanInstallments?.length ?? 0;
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(
      formDebt
        ? {
            title: formDebt.title,
            creditor: formDebt.creditor,
            amount: (formDebt.amountCents / 100).toFixed(2).replace('.', ','),
            dueDate: formatDate(formDebt.dueDate),
            notes: formDebt.notes,
            isInstallment: formDebt.installmentCount > 1,
            installmentCount: String(formDebt.installmentCount),
            isRecurring: false,
          }
        : emptyForm(),
    );
    setError('');
  }, [formDebt]);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit() {
    const amountCents = parseAmountInput(form.amount);
    const dueDate = parseDateInput(form.dueDate);

    if (!form.title.trim()) {
      setError('Dê um nome para esta pendência.');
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

    const installmentCount = form.isInstallment
      ? Number(form.installmentCount)
      : debt?.installmentCount ?? 1;
    if (
      !debt &&
      form.isInstallment &&
      (!/^\d+$/.test(form.installmentCount) ||
        !Number.isInteger(installmentCount) ||
        installmentCount < 2 ||
        installmentCount > MAX_INSTALLMENT_COUNT)
    ) {
      setError(`Informe de 2 a ${MAX_INSTALLMENT_COUNT} parcelas.`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          title: form.title,
          creditor: form.creditor,
          amountCents,
          dueDate,
          notes: form.notes,
          installmentCount,
          recurring: form.isRecurring,
        },
        debt,
        installmentPlan,
      );
      onBack();
    } catch {
      setError('Não foi possível salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  const content = (
    <KeyboardAvoidingView
      behavior={
        isSheet && Platform.OS === 'android'
          ? 'height'
          : Platform.OS === 'ios'
            ? 'padding'
            : undefined
      }
      style={isSheet ? styles.sheetContent : styles.screen}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>
        <View style={styles.heading}>
          <Text style={styles.kicker}>SUA AGENDA FINANCEIRA</Text>
          <Text style={[styles.title, isSheet && styles.sheetTitle]}>
            {installmentPlan
              ? 'Editar plano de parcelas'
              : debt
                ? 'Editar pendência'
                : 'Registrar nova pendência'}
          </Text>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.form}
      >
        <Field
          label="O que é essa pendência?"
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
        {!debt ? (
          <View style={styles.installmentOption}>
            <View style={styles.installmentCopy}>
              <Text style={styles.installmentTitle}>Parcelar esta pendência</Text>
              <Text style={styles.installmentDescription}>
                Valor por parcela, com vencimentos mensais.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Parcelar esta pendência"
              value={form.isInstallment}
              onValueChange={(value) =>
                setForm((current) => ({
                  ...current,
                  isInstallment: value,
                  isRecurring: value ? false : current.isRecurring,
                }))
              }
              trackColor={{ false: colors.line, true: colors.primaryLight }}
              thumbColor={form.isInstallment ? colors.accent : colors.muted}
            />
          </View>
        ) : installmentPlan ? (
          <View style={styles.installmentInfo}>
            <Text style={styles.installmentInfoTitle}>EDITANDO O PLANO</Text>
            <Text style={styles.installmentDescription}>
              As alterações serão aplicadas às {openInstallmentCount} parcelas
              em aberto. Pagas e canceladas serão preservadas.
            </Text>
          </View>
        ) : debt && debt.installmentCount > 1 ? (
          <View style={styles.installmentInfo}>
            <Text style={styles.installmentInfoTitle}>
              PARCELA {debt.installmentNumber} DE {debt.installmentCount}
            </Text>
            <Text style={styles.installmentDescription}>
              As alterações serão aplicadas somente a esta parcela.
            </Text>
          </View>
        ) : null}
        {debt?.recurrenceActive ? (
          <View style={styles.installmentInfo}>
            <Text style={styles.installmentInfoTitle}>OCORRÊNCIA MENSAL</Text>
            <Text style={styles.installmentDescription}>
              Esta edição altera somente este mês. A recorrência futura mantém
              os dados atuais.
            </Text>
          </View>
        ) : null}
        {!debt && !form.isInstallment ? (
          <View style={styles.installmentOption}>
            <View style={styles.installmentCopy}>
              <Text style={styles.installmentTitle}>Repetir todo mês</Text>
              <Text style={styles.installmentDescription}>
                Gera os meses pendentes e mantém o próximo mês previsto.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Repetir esta pendência todo mês"
              value={form.isRecurring}
              onValueChange={(value) => update('isRecurring', value)}
              trackColor={{ false: colors.line, true: colors.primaryLight }}
              thumbColor={form.isRecurring ? colors.accent : colors.muted}
            />
          </View>
        ) : null}
        {!debt && form.isInstallment ? (
          <Field
            label={`Quantidade de parcelas (2 a ${MAX_INSTALLMENT_COUNT})`}
            value={form.installmentCount}
            onChangeText={(value) => update('installmentCount', value)}
            placeholder="Ex.: 12"
            keyboardType="number-pad"
            maxLength={3}
          />
        ) : null}
        <View style={styles.row}>
          <View style={styles.amountField}>
            <Field
              label={form.isInstallment ? 'Valor por parcela' : 'Valor'}
              value={form.amount}
              onChangeText={(value) => update('amount', value)}
              placeholder="0,00"
              keyboardType="decimal-pad"
            />
          </View>
          <View style={styles.dateField}>
            <Field
              label={
                installmentPlan
                  ? 'Próximo vencimento'
                  : !debt && form.isInstallment
                    ? '1º vencimento'
                    : 'Vencimento'
              }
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
          LEMBRETES · NA VÉSPERA E NO DIA, ÀS 09:00
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => void submit()}
          style={[styles.saveButton, saving && styles.disabled]}
        >
          <Text style={styles.saveText}>
            {saving
              ? 'SALVANDO…'
              : installmentPlan
                ? 'ATUALIZAR PARCELAS EM ABERTO'
                : debt
                  ? 'SALVAR ALTERAÇÕES'
                  : 'GUARDAR NA AGENDA'}
          </Text>
          <Text style={styles.saveArrow}>↗</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  if (isSheet) {
    return (
      <View style={styles.sheetOverlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar formulário"
          onPress={onBack}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.sheetPanel, { paddingBottom: insets.bottom }]}>
          {content}
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />
      {content}
    </SafeAreaView>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?:
    | 'default'
    | 'decimal-pad'
    | 'number-pad'
    | 'numbers-and-punctuation';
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
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  sheetPanel: {
    height: '90%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  sheetContent: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 17,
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
  heading: {
    flex: 1,
  },
  kicker: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 22,
    marginTop: 3,
  },
  sheetTitle: {
    fontSize: 20,
  },
  installmentOption: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.background,
    paddingHorizontal: 13,
    marginBottom: 15,
  },
  installmentCopy: {
    flex: 1,
    paddingRight: 8,
  },
  installmentTitle: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  installmentDescription: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 4,
  },
  installmentInfo: {
    borderLeftWidth: 2,
    borderLeftColor: colors.accent,
    paddingLeft: 10,
    marginBottom: 15,
  },
  installmentInfoTitle: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  form: {
    paddingHorizontal: 22,
    paddingTop: 8,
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
    minHeight: 100,
    textAlignVertical: 'top',
  },
  reminderNote: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 9,
    letterSpacing: 0.8,
    marginBottom: 14,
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
