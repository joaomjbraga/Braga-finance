import * as FileSystem from 'expo-file-system/legacy';
import type { DebtDatabaseBackup } from '../database/debtRepository';
import { exportDebtDatabase } from '../database/debtRepository';
import type { Debt } from '../types/debt';
import { formatCurrency } from '../utils/debtFormatting';

const BACKUP_FORMAT = 'braga-finance-backup';
const BACKUP_VERSION = 1;

type BackupEnvelope = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: DebtDatabaseBackup;
};

export async function createBackupFile(): Promise<string> {
  const directory = FileSystem.cacheDirectory;
  if (!directory) throw new Error('Temporary file storage is unavailable.');

  const backup: BackupEnvelope = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: await exportDebtDatabase(),
  };
  const uri = `${directory}braga-finance-backup-${fileDate()}.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(backup, null, 2));
  return uri;
}

export async function createCsvFile(debts: Debt[]): Promise<string> {
  const directory = FileSystem.cacheDirectory;
  if (!directory) throw new Error('Temporary file storage is unavailable.');

  const headings = [
    'id',
    'nome',
    'credor',
    'vencimento',
    'valor_total',
    'valor_pago',
    'saldo',
    'status',
    'parcela',
    'recorrencia_mensal_ativa',
    'anotacoes',
  ];
  const rows = debts.map((debt) => [
    debt.id,
    debt.title,
    debt.creditor,
    debt.dueDate,
    formatCurrency(debt.amountCents),
    formatCurrency(debt.paidCents),
    formatCurrency(debt.remainingCents),
    debt.status,
    debt.installmentCount > 1
      ? `${debt.installmentNumber}/${debt.installmentCount}`
      : '',
    debt.recurrenceActive ? 'sim' : 'nao',
    debt.notes,
  ]);
  const csv = [headings, ...rows]
    .map((row) => row.map(escapeCsv).join(';'))
    .join('\r\n');
  const uri = `${directory}braga-finance-${fileDate()}.csv`;
  await FileSystem.writeAsStringAsync(uri, `\uFEFF${csv}`);
  return uri;
}

export function parseBackupText(text: string): DebtDatabaseBackup {
  const raw: unknown = JSON.parse(text);
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT || raw.version !== 1) {
    throw new Error('O arquivo não é um backup compatível do Braga Finance.');
  }
  if (!isRecord(raw.data)) {
    throw new Error('O backup está incompleto ou corrompido.');
  }

  const data = parseBackupData(raw.data);
  return data;
}

function parseBackupData(value: Record<string, unknown>): DebtDatabaseBackup {
  if (
    !Array.isArray(value.debts) ||
    !Array.isArray(value.payments) ||
    !Array.isArray(value.recurringRules)
  ) {
    throw new Error('O backup não contém todas as tabelas necessárias.');
  }

  const debts = value.debts.map(parseDebtRow);
  const payments = value.payments.map(parsePaymentRow);
  const recurringRules = value.recurringRules.map(parseRecurrenceRow);
  const debtIds = new Set(debts.map((debt) => debt.id));
  const recurrenceIds = new Set(recurringRules.map((rule) => rule.id));
  const paymentIds = new Set<string>();
  if (debtIds.size !== debts.length || recurrenceIds.size !== recurringRules.length) {
    throw new Error('O backup contém identificadores duplicados.');
  }
  const recurrenceOccurrences = new Set<string>();
  const installmentNumbers = new Set<string>();
  const installmentCounts = new Map<string, number>();

  for (const debt of debts) {
    if (debt.recurrence_id && !recurrenceIds.has(debt.recurrence_id)) {
      throw new Error('O backup referencia uma recorrência inexistente.');
    }
    if (debt.recurrence_id && debt.installment_count > 1) {
      throw new Error('Uma pendência não pode ser parcelada e recorrente ao mesmo tempo.');
    }
    if (debt.recurrence_id) {
      const occurrence = `${debt.recurrence_id}:${debt.due_date}`;
      if (recurrenceOccurrences.has(occurrence)) {
        throw new Error('O backup contém ocorrências recorrentes duplicadas.');
      }
      recurrenceOccurrences.add(occurrence);
    }
    if (debt.installment_group_id) {
      if (debt.installment_count < 2) {
        throw new Error('O backup contém um plano de parcelas inválido.');
      }
      const installmentKey = `${debt.installment_group_id}:${debt.installment_number}`;
      if (installmentNumbers.has(installmentKey)) {
        throw new Error('O backup contém parcelas duplicadas.');
      }
      installmentNumbers.add(installmentKey);
      const previousCount = installmentCounts.get(debt.installment_group_id);
      if (previousCount && previousCount !== debt.installment_count) {
        throw new Error('O backup contém um plano com quantidades inconsistentes.');
      }
      installmentCounts.set(debt.installment_group_id, debt.installment_count);
    }
  }
  const paidByDebt = new Map<string, number>();
  for (const payment of payments) {
    if (!debtIds.has(payment.debt_id)) {
      throw new Error('O backup contém um pagamento sem pendência associada.');
    }
    if (paymentIds.has(payment.id)) {
      throw new Error('O backup contém identificadores de pagamento duplicados.');
    }
    paymentIds.add(payment.id);
    if (!payment.reversed_at) {
      const totalPaid =
        (paidByDebt.get(payment.debt_id) ?? 0) + payment.amount_cents;
      if (!Number.isSafeInteger(totalPaid)) {
        throw new Error('O backup contém valores de pagamento inválidos.');
      }
      paidByDebt.set(
        payment.debt_id,
        totalPaid,
      );
    }
  }
  for (const debt of debts) {
    const paidCents = paidByDebt.get(debt.id) ?? 0;
    if (
      paidCents > debt.amount_cents ||
      (debt.status === 'paid' && paidCents !== debt.amount_cents) ||
      (debt.status === 'open' && paidCents >= debt.amount_cents)
    ) {
      throw new Error('O backup contém saldos e pagamentos inconsistentes.');
    }
  }

  const maximumDueDateByRule = new Map<string, string>();
  for (const debt of debts) {
    if (!debt.recurrence_id) continue;
    const current = maximumDueDateByRule.get(debt.recurrence_id);
    if (!current || debt.due_date > current) {
      maximumDueDateByRule.set(debt.recurrence_id, debt.due_date);
    }
  }
  for (const rule of recurringRules) {
    const latestDueDate = maximumDueDateByRule.get(rule.id);
    if (latestDueDate && rule.next_due_date <= latestDueDate) {
      throw new Error('O backup contém uma próxima recorrência inconsistente.');
    }
  }

  return { debts, payments, recurringRules };
}

function parseDebtRow(value: unknown): DebtDatabaseBackup['debts'][number] {
  if (!isRecord(value)) throw new Error('Pendência inválida no backup.');
  const status = value.status;
  const row = {
    id: requiredIdentifier(value.id),
    installment_group_id: nullableIdentifier(value.installment_group_id),
    recurrence_id: nullableIdentifier(value.recurrence_id),
    installment_number: positiveInteger(value.installment_number),
    installment_count: positiveInteger(value.installment_count),
    title: requiredString(value.title),
    creditor: requiredString(value.creditor),
    amount_cents: positiveInteger(value.amount_cents),
    due_date: requiredString(value.due_date),
    notes: requiredString(value.notes),
    status,
    paid_at: nullableString(value.paid_at),
    cancelled_at: nullableString(value.cancelled_at),
    created_at: requiredString(value.created_at),
    updated_at: requiredString(value.updated_at),
  };
  if (status !== 'open' && status !== 'paid') {
    throw new Error('O backup contém um status de pendência inválido.');
  }
  if (
    row.installment_count > 120 ||
    row.installment_number > row.installment_count ||
    (row.installment_group_id !== null && row.recurrence_id !== null)
  ) {
    throw new Error('O backup contém um plano de parcelas inválido.');
  }
  assertDate(row.due_date);
  if (row.paid_at) assertDate(row.paid_at.slice(0, 10));
  if (row.cancelled_at) assertDate(row.cancelled_at.slice(0, 10));
  return { ...row, status };
}

function parsePaymentRow(value: unknown): DebtDatabaseBackup['payments'][number] {
  if (!isRecord(value)) throw new Error('Pagamento inválido no backup.');
  const row = {
    id: requiredIdentifier(value.id),
    debt_id: requiredIdentifier(value.debt_id),
    amount_cents: positiveInteger(value.amount_cents),
    paid_at: requiredString(value.paid_at),
    notes: requiredString(value.notes),
    reversed_at: nullableString(value.reversed_at),
  };
  assertDate(row.paid_at.slice(0, 10));
  if (row.reversed_at) assertDate(row.reversed_at.slice(0, 10));
  return row;
}

function parseRecurrenceRow(
  value: unknown,
): DebtDatabaseBackup['recurringRules'][number] {
  if (!isRecord(value)) throw new Error('Recorrência inválida no backup.');
  const row = {
    id: requiredIdentifier(value.id),
    title: requiredString(value.title),
    creditor: requiredString(value.creditor),
    amount_cents: positiveInteger(value.amount_cents),
    due_day: positiveInteger(value.due_day),
    notes: requiredString(value.notes),
    next_due_date: requiredString(value.next_due_date),
    active: value.active,
    created_at: requiredString(value.created_at),
  };
  if (row.due_day > 31 || (row.active !== 0 && row.active !== 1)) {
    throw new Error('O backup contém uma regra de recorrência inválida.');
  }
  assertDate(row.next_due_date);
  assertDate(row.created_at.slice(0, 10));
  return { ...row, active: row.active as 0 | 1 };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Campo de texto inválido no backup.');
  return value;
}

function nullableString(value: unknown): string | null {
  if (value === null) return null;
  return requiredString(value);
}

function requiredIdentifier(value: unknown): string {
  const identifier = requiredString(value);
  if (!identifier.trim()) throw new Error('Identificador inválido no backup.');
  return identifier;
}

function nullableIdentifier(value: unknown): string | null {
  if (value === null) return null;
  return requiredIdentifier(value);
}

function positiveInteger(value: unknown): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value <= 0
  ) {
    throw new Error('Valor numérico inválido no backup.');
  }
  return value;
}

function assertDate(value: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Data inválida no backup.');
  }
  const date = new Date(`${value}T12:00:00`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.getFullYear() !== Number(value.slice(0, 4)) ||
    date.getMonth() + 1 !== Number(value.slice(5, 7)) ||
    date.getDate() !== Number(value.slice(8, 10))
  ) {
    throw new Error('Data inválida no backup.');
  }
}

function escapeCsv(value: string): string {
  const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

function fileDate(): string {
  return new Date().toISOString().replace(/[:.]/g, '-');
}
