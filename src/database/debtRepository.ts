import * as SQLite from 'expo-sqlite';
import { MAX_INSTALLMENT_COUNT } from '../types/debt';
import type {
  Debt,
  DebtDraft,
  DebtPayment,
  DebtStatus,
  StoredDebtStatus,
} from '../types/debt';
import { addMonthsToDate, localDateString } from '../utils/debtFormatting';

type DebtRow = {
  id: string;
  installment_group_id: string | null;
  recurrence_id: string | null;
  recurrence_active: number | null;
  installment_number: number;
  installment_count: number;
  title: string;
  creditor: string;
  amount_cents: number;
  due_date: string;
  notes: string;
  status: StoredDebtStatus;
  paid_at: string | null;
  cancelled_at: string | null;
  paid_cents: number;
  last_payment_at: string | null;
};

type PaymentRow = {
  id: string;
  debt_id: string;
  amount_cents: number;
  paid_at: string;
  notes: string;
  reversed_at: string | null;
};

type RecurrenceRow = {
  id: string;
  title: string;
  creditor: string;
  amount_cents: number;
  due_day: number;
  notes: string;
  next_due_date: string;
  active: number;
  created_at: string;
};

type BackupDebtRow = {
  id: string;
  installment_group_id: string | null;
  recurrence_id: string | null;
  installment_number: number;
  installment_count: number;
  title: string;
  creditor: string;
  amount_cents: number;
  due_date: string;
  notes: string;
  status: StoredDebtStatus;
  paid_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DebtDatabaseBackup = {
  debts: BackupDebtRow[];
  payments: PaymentRow[];
  recurringRules: RecurrenceRow[];
};

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;

async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync('braga-finance.db')
      .then(async (database) => {
        await database.execAsync(`
          PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS debts (
            id TEXT PRIMARY KEY NOT NULL,
            installment_group_id TEXT,
            recurrence_id TEXT,
            installment_number INTEGER NOT NULL DEFAULT 1,
            installment_count INTEGER NOT NULL DEFAULT 1,
            title TEXT NOT NULL,
            creditor TEXT NOT NULL,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            due_date TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paid')),
            paid_at TEXT,
            cancelled_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS debt_payments (
            id TEXT PRIMARY KEY NOT NULL,
            debt_id TEXT NOT NULL,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            paid_at TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            reversed_at TEXT
          );
          CREATE TABLE IF NOT EXISTS recurring_rules (
            id TEXT PRIMARY KEY NOT NULL,
            title TEXT NOT NULL,
            creditor TEXT NOT NULL DEFAULT '',
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            due_day INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
            notes TEXT NOT NULL DEFAULT '',
            next_due_date TEXT NOT NULL,
            active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
            created_at TEXT NOT NULL
          );
        `);
        const columns = await database.getAllAsync<{ name: string }>(
          'PRAGMA table_info(debts)',
        );
        const columnNames = new Set(columns.map((column) => column.name));
        if (!columnNames.has('installment_group_id')) {
          await database.execAsync(
            'ALTER TABLE debts ADD COLUMN installment_group_id TEXT',
          );
        }
        if (!columnNames.has('installment_number')) {
          await database.execAsync(
            'ALTER TABLE debts ADD COLUMN installment_number INTEGER NOT NULL DEFAULT 1',
          );
        }
        if (!columnNames.has('installment_count')) {
          await database.execAsync(
            'ALTER TABLE debts ADD COLUMN installment_count INTEGER NOT NULL DEFAULT 1',
          );
        }
        if (!columnNames.has('cancelled_at')) {
          await database.execAsync(
            'ALTER TABLE debts ADD COLUMN cancelled_at TEXT',
          );
        }
        if (!columnNames.has('recurrence_id')) {
          await database.execAsync(
            'ALTER TABLE debts ADD COLUMN recurrence_id TEXT',
          );
        }
        await database.execAsync(`
          CREATE INDEX IF NOT EXISTS debts_status_due_date
            ON debts (status, due_date);
          CREATE INDEX IF NOT EXISTS debts_installment_group
            ON debts (installment_group_id, installment_number);
          CREATE INDEX IF NOT EXISTS debts_recurrence
            ON debts (recurrence_id, due_date);
          CREATE UNIQUE INDEX IF NOT EXISTS debts_recurrence_due_date
            ON debts (recurrence_id, due_date)
            WHERE recurrence_id IS NOT NULL;
          CREATE INDEX IF NOT EXISTS debt_payments_debt_date
            ON debt_payments (debt_id, paid_at);
        `);
        await database.runAsync(
          `INSERT OR IGNORE INTO debt_payments
             (id, debt_id, amount_cents, paid_at, notes, reversed_at)
           SELECT 'legacy-payment-' || id, id, amount_cents,
                  COALESCE(paid_at, updated_at, created_at), '', NULL
           FROM debts
           WHERE status = 'paid' AND cancelled_at IS NULL
             AND NOT EXISTS (
               SELECT 1 FROM debt_payments p WHERE p.debt_id = debts.id
             )`,
        );
        return database;
      })
      .catch((error: unknown) => {
        databasePromise = undefined;
        throw error;
      });
  }

  return databasePromise;
}

function mapDebt(row: DebtRow): Debt {
  const paidCents = Math.min(row.paid_cents ?? 0, row.amount_cents);
  const isPaid = paidCents >= row.amount_cents;

  return {
    id: row.id,
    installmentGroupId: row.installment_group_id,
    recurrenceId: row.recurrence_id,
    recurrenceActive: Boolean(row.recurrence_active),
    installmentNumber: row.installment_number,
    installmentCount: row.installment_count,
    title: row.title,
    creditor: row.creditor,
    amountCents: row.amount_cents,
    dueDate: row.due_date,
    notes: row.notes,
    status: row.cancelled_at
      ? 'cancelled'
      : isPaid
        ? 'paid'
        : paidCents > 0
          ? 'partial'
          : row.status,
    paidCents,
    remainingCents: Math.max(row.amount_cents - paidCents, 0),
    payments: [],
    paidAt: isPaid ? row.last_payment_at ?? row.paid_at : null,
    cancelledAt: row.cancelled_at,
  };
}

export async function listDebts(): Promise<Debt[]> {
  const database = await getDatabase();
  await ensureRecurringDebtEntries(database);
  const rows = await database.getAllAsync<DebtRow>(
    `SELECT d.id, d.installment_group_id, d.recurrence_id, r.active AS recurrence_active,
            d.installment_number, d.installment_count, d.title, d.creditor,
            d.amount_cents, d.due_date, d.notes, d.status, d.paid_at,
            d.cancelled_at,
            COALESCE(SUM(CASE WHEN p.reversed_at IS NULL THEN p.amount_cents ELSE 0 END), 0)
              AS paid_cents,
            MAX(CASE WHEN p.reversed_at IS NULL THEN p.paid_at END) AS last_payment_at
     FROM debts d
     LEFT JOIN recurring_rules r ON r.id = d.recurrence_id
     LEFT JOIN debt_payments p ON p.debt_id = d.id
     GROUP BY d.id
     ORDER BY CASE WHEN d.status = 'open' THEN 0 ELSE 1 END,
              CASE WHEN d.status = 'open' THEN d.due_date END ASC,
              CASE WHEN d.status = 'paid' THEN d.paid_at END DESC`,
  );
  const payments = await database.getAllAsync<PaymentRow>(
    'SELECT id, debt_id, amount_cents, paid_at, notes, reversed_at FROM debt_payments ORDER BY paid_at, id',
  );
  const paymentsByDebt = new Map<string, DebtPayment[]>();
  for (const payment of payments) {
    const debtPayments = paymentsByDebt.get(payment.debt_id) ?? [];
    debtPayments.push({
      id: payment.id,
      debtId: payment.debt_id,
      amountCents: payment.amount_cents,
      paidAt: payment.paid_at,
      notes: payment.notes,
      reversedAt: payment.reversed_at,
    });
    paymentsByDebt.set(payment.debt_id, debtPayments);
  }

  return rows.map((row) => ({
    ...mapDebt(row),
    payments: paymentsByDebt.get(row.id) ?? [],
  }));
}

export async function exportDebtDatabase(): Promise<DebtDatabaseBackup> {
  const database = await getDatabase();
  await ensureRecurringDebtEntries(database);
  const [debts, payments, recurringRules] = await Promise.all([
    database.getAllAsync<BackupDebtRow>(
      `SELECT id, installment_group_id, recurrence_id, installment_number,
              installment_count, title, creditor, amount_cents, due_date, notes,
              status, paid_at, cancelled_at, created_at, updated_at
       FROM debts ORDER BY due_date, id`,
    ),
    database.getAllAsync<PaymentRow>(
      `SELECT id, debt_id, amount_cents, paid_at, notes, reversed_at
       FROM debt_payments ORDER BY paid_at, id`,
    ),
    database.getAllAsync<RecurrenceRow>(
      `SELECT id, title, creditor, amount_cents, due_day, notes, next_due_date,
              active, created_at
       FROM recurring_rules ORDER BY created_at, id`,
    ),
  ]);
  return { debts, payments, recurringRules };
}

export async function replaceDebtDatabase(
  backup: DebtDatabaseBackup,
): Promise<string[]> {
  const database = await getDatabase();
  const oldRows = await database.getAllAsync<{ id: string }>(
    'SELECT id FROM debts',
  );
  const removedIds = oldRows.map((row) => row.id);

  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM debt_payments');
    await database.runAsync('DELETE FROM debts');
    await database.runAsync('DELETE FROM recurring_rules');

    for (const rule of backup.recurringRules) {
      await database.runAsync(
        `INSERT INTO recurring_rules
           (id, title, creditor, amount_cents, due_day, notes, next_due_date,
            active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        rule.id,
        rule.title,
        rule.creditor,
        rule.amount_cents,
        rule.due_day,
        rule.notes,
        rule.next_due_date,
        rule.active,
        rule.created_at,
      );
    }

    for (const debt of backup.debts) {
      await database.runAsync(
        `INSERT OR IGNORE INTO debts
           (id, installment_group_id, recurrence_id, installment_number,
            installment_count, title, creditor, amount_cents, due_date, notes,
            status, paid_at, cancelled_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        debt.id,
        debt.installment_group_id,
        debt.recurrence_id,
        debt.installment_number,
        debt.installment_count,
        debt.title,
        debt.creditor,
        debt.amount_cents,
        debt.due_date,
        debt.notes,
        debt.status,
        debt.paid_at,
        debt.cancelled_at,
        debt.created_at,
        debt.updated_at,
      );
    }

    for (const payment of backup.payments) {
      await database.runAsync(
        `INSERT INTO debt_payments
           (id, debt_id, amount_cents, paid_at, notes, reversed_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        payment.id,
        payment.debt_id,
        payment.amount_cents,
        payment.paid_at,
        payment.notes,
        payment.reversed_at,
      );
    }

    await database.runAsync(
      `INSERT OR IGNORE INTO debt_payments
         (id, debt_id, amount_cents, paid_at, notes, reversed_at)
       SELECT 'legacy-payment-' || id, id, amount_cents,
              COALESCE(paid_at, updated_at, created_at), '', NULL
       FROM debts
       WHERE status = 'paid' AND cancelled_at IS NULL
         AND NOT EXISTS (
           SELECT 1 FROM debt_payments p WHERE p.debt_id = debts.id
         )`,
    );
  });

  return removedIds;
}

async function ensureRecurringDebtEntries(
  database: SQLite.SQLiteDatabase,
): Promise<void> {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + 2, 0);
  const targetDate = [
    target.getFullYear(),
    String(target.getMonth() + 1).padStart(2, '0'),
    String(target.getDate()).padStart(2, '0'),
  ].join('-');

  await database.withTransactionAsync(async () => {
    const rules = await database.getAllAsync<RecurrenceRow>(
      `SELECT id, title, creditor, amount_cents, due_day, notes, next_due_date,
              active, created_at
       FROM recurring_rules
       WHERE active = 1`,
    );
    for (const rule of rules) {
      let dueDate = rule.next_due_date;
      let generatedCount = 0;
      while (dueDate <= targetDate) {
        generatedCount += 1;
        if (generatedCount > 1200) {
          throw new RangeError(
            'A recurring schedule is too far behind to generate safely.',
          );
        }
        await database.runAsync(
          `INSERT INTO debts
             (id, installment_group_id, recurrence_id, installment_number,
              installment_count, title, creditor, amount_cents, due_date,
              notes, status, paid_at, cancelled_at, created_at, updated_at)
           VALUES (?, NULL, ?, 1, 1, ?, ?, ?, ?, ?, 'open', NULL, NULL, ?, ?)`,
          createId('debt'),
          rule.id,
          rule.title,
          rule.creditor,
          rule.amount_cents,
          dueDate,
          rule.notes,
          new Date().toISOString(),
          new Date().toISOString(),
        );
        dueDate = nextRecurringDate(dueDate, rule.due_day);
      }

      if (dueDate !== rule.next_due_date) {
        await database.runAsync(
          'UPDATE recurring_rules SET next_due_date = ? WHERE id = ? AND active = 1',
          dueDate,
          rule.id,
        );
      }
    }
  });
}

function nextRecurringDate(currentDate: string, dueDay: number): string {
  const [year, month] = currentDate.split('-').map(Number);
  const nextMonth = new Date(year, month, 1);
  const nextYear = nextMonth.getFullYear();
  const nextMonthIndex = nextMonth.getMonth();
  const day = Math.min(
    dueDay,
    new Date(nextYear, nextMonthIndex + 1, 0).getDate(),
  );
  return [
    nextYear,
    String(nextMonthIndex + 1).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');
}

export async function createDebt(draft: DebtDraft): Promise<Debt[]> {
  if (
    !Number.isInteger(draft.installmentCount) ||
    draft.installmentCount < 1 ||
    draft.installmentCount > MAX_INSTALLMENT_COUNT
  ) {
    throw new RangeError(
      `Installment count must be between 1 and ${MAX_INSTALLMENT_COUNT}.`,
    );
  }
  if (draft.recurring && draft.installmentCount > 1) {
    throw new Error('Recurring debts cannot also be installment plans.');
  }

  const database = await getDatabase();
  const now = new Date().toISOString();
  const recurrenceId = draft.recurring ? createId('recurrence') : null;
  const installmentGroupId =
    draft.installmentCount > 1 ? createId('installment') : null;
  const createdDebts: Debt[] = [];

  await database.withTransactionAsync(async () => {
    if (recurrenceId) {
      await database.runAsync(
        `INSERT INTO recurring_rules
           (id, title, creditor, amount_cents, due_day, notes, next_due_date,
            active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        recurrenceId,
        draft.title.trim(),
        draft.creditor.trim(),
        draft.amountCents,
        Number(draft.dueDate.slice(8, 10)),
        draft.notes.trim(),
        nextRecurringDate(draft.dueDate, Number(draft.dueDate.slice(8, 10))),
        now,
      );
    }

    for (
      let installmentNumber = 1;
      installmentNumber <= draft.installmentCount;
      installmentNumber += 1
    ) {
      const id = createId('debt');
      const dueDate = addMonthsToDate(draft.dueDate, installmentNumber - 1);
      await database.runAsync(
        `INSERT INTO debts
           (id, installment_group_id, recurrence_id, installment_number,
            installment_count, title, creditor, amount_cents, due_date, notes,
            status, paid_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', NULL, ?, ?)`,
        id,
        installmentGroupId,
        recurrenceId,
        installmentNumber,
        draft.installmentCount,
        draft.title.trim(),
        draft.creditor.trim(),
        draft.amountCents,
        dueDate,
        draft.notes.trim(),
        now,
        now,
      );
      createdDebts.push({
        ...draft,
        id,
        installmentGroupId,
        recurrenceId,
        recurrenceActive: Boolean(recurrenceId),
        installmentNumber,
        dueDate,
        status: 'open',
        paidCents: 0,
        remainingCents: draft.amountCents,
        payments: [],
        paidAt: null,
        cancelledAt: null,
      });
    }
  });

  return createdDebts;
}

export async function updateDebt(id: string, draft: DebtDraft): Promise<void> {
  const database = await getDatabase();
  await database.withTransactionAsync(async () => {
    const paid = await database.getFirstAsync<{ paid_cents: number }>(
      `SELECT COALESCE(SUM(amount_cents), 0) AS paid_cents
       FROM debt_payments WHERE debt_id = ? AND reversed_at IS NULL`,
      id,
    );
    if (draft.amountCents <= (paid?.paid_cents ?? 0)) {
      throw new Error('The debt amount must exceed its recorded payments.');
    }

    await database.runAsync(
      `UPDATE debts
       SET title = ?, creditor = ?, amount_cents = ?, due_date = ?, notes = ?,
           status = 'open', paid_at = NULL, updated_at = ?
       WHERE id = ?`,
      draft.title.trim(),
      draft.creditor.trim(),
      draft.amountCents,
      draft.dueDate,
      draft.notes.trim(),
      new Date().toISOString(),
      id,
    );
  });
}

export async function updateInstallmentPlan(
  groupId: string,
  draft: DebtDraft,
): Promise<Debt[]> {
  const database = await getDatabase();

  await database.withTransactionAsync(async () => {
    const rows = await database.getAllAsync<DebtRow>(
      `SELECT id, installment_group_id, installment_number, installment_count,
              title, creditor, amount_cents, due_date, notes, status, paid_at,
              cancelled_at
       FROM debts
       WHERE installment_group_id = ?
       ORDER BY installment_number`,
      groupId,
    );
    if (!rows.length) throw new Error('Installment plan was not found.');

    const planCount = Math.max(
      ...rows.map((row) => row.installment_count),
    );
    if (draft.installmentCount !== planCount) {
      throw new Error('Changing the installment count is not supported here.');
    }

    const openRows = rows.filter(
      (row) => row.status === 'open' && !row.cancelled_at,
    );
    if (!openRows.length) {
      throw new Error('This installment plan has no open installments.');
    }
    const paidAmounts = await database.getAllAsync<{
      debt_id: string;
      paid_cents: number;
    }>(
      `SELECT p.debt_id, SUM(p.amount_cents) AS paid_cents
       FROM debt_payments p
       JOIN debts d ON d.id = p.debt_id
       WHERE d.installment_group_id = ? AND d.status = 'open'
         AND d.cancelled_at IS NULL AND p.reversed_at IS NULL
       GROUP BY p.debt_id`,
      groupId,
    );
    if (paidAmounts.some((row) => row.paid_cents >= draft.amountCents)) {
      throw new Error(
        'The new installment amount must exceed recorded payments.',
      );
    }
    const firstOpenNumber = Math.min(
      ...openRows.map((row) => row.installment_number),
    );
    const now = new Date().toISOString();

    for (const row of openRows) {
      const dueDate = addMonthsToDate(
        draft.dueDate,
        row.installment_number - firstOpenNumber,
      );
      await database.runAsync(
        `UPDATE debts
         SET title = ?, creditor = ?, amount_cents = ?, due_date = ?, notes = ?,
             updated_at = ?
         WHERE id = ? AND installment_group_id = ?
           AND status = 'open' AND cancelled_at IS NULL`,
        draft.title.trim(),
        draft.creditor.trim(),
        draft.amountCents,
        dueDate,
        draft.notes.trim(),
        now,
        row.id,
        groupId,
      );
    }

  });

  const savedDebts = await listDebts();
  return savedDebts.filter(
    (installment) =>
      installment.installmentGroupId === groupId &&
      (installment.status === 'open' || installment.status === 'partial'),
  );
}

export async function clearCompletedHistory(): Promise<string[]> {
  const database = await getDatabase();
  let removedIds: string[] = [];
  const completedRecordCondition = `
    (installment_group_id IS NULL AND status = 'paid' AND cancelled_at IS NULL)
    OR (
      installment_group_id IN (
        SELECT installment_group_id
        FROM debts
        WHERE installment_group_id IS NOT NULL
        GROUP BY installment_group_id
        HAVING COUNT(*) = MAX(installment_count)
          AND COUNT(*) = SUM(
            CASE WHEN status = 'paid' AND cancelled_at IS NULL THEN 1 ELSE 0 END
          )
      )
      AND status = 'paid'
      AND cancelled_at IS NULL
    )
  `;

  await database.withTransactionAsync(async () => {
    const rows = await database.getAllAsync<{ id: string }>(
      `SELECT id FROM debts WHERE ${completedRecordCondition}`,
    );
    removedIds = rows.map((row) => row.id);
    if (!removedIds.length) return;

    await database.runAsync(
      `DELETE FROM debt_payments
       WHERE debt_id IN (SELECT id FROM debts WHERE ${completedRecordCondition})`,
    );
    await database.runAsync(
      `DELETE FROM debts WHERE ${completedRecordCondition}`,
    );
  });

  return removedIds;
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function addDebtPayment(
  debtId: string,
  amountCents: number,
  paidAt: string,
  notes: string,
): Promise<void> {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw new RangeError('Payment amount must be a positive number of cents.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidAt)) {
    throw new RangeError('Payment date must use YYYY-MM-DD format.');
  }

  const database = await getDatabase();
  await database.withTransactionAsync(async () => {
    const debt = await database.getFirstAsync<{
      amount_cents: number;
      cancelled_at: string | null;
    }>('SELECT amount_cents, cancelled_at FROM debts WHERE id = ?', debtId);
    if (!debt) throw new Error('Debt was not found.');
    if (debt.cancelled_at) throw new Error('Cancelled installments cannot be paid.');

    const balance = await database.getFirstAsync<{ paid_cents: number }>(
      `SELECT COALESCE(SUM(amount_cents), 0) AS paid_cents
       FROM debt_payments WHERE debt_id = ? AND reversed_at IS NULL`,
      debtId,
    );
    const remainingCents = debt.amount_cents - (balance?.paid_cents ?? 0);
    if (amountCents > remainingCents) {
      throw new RangeError('Payment cannot exceed the remaining balance.');
    }

    await database.runAsync(
      `INSERT INTO debt_payments
         (id, debt_id, amount_cents, paid_at, notes, reversed_at)
       VALUES (?, ?, ?, ?, ?, NULL)`,
      createId('payment'),
      debtId,
      amountCents,
      paidAt,
      notes.trim(),
    );
    await updateStoredDebtBalance(database, debtId);
  });
}

export async function reverseDebtPayment(
  debtId: string,
  paymentId: string,
): Promise<void> {
  const database = await getDatabase();
  await database.withTransactionAsync(async () => {
    const result = await database.runAsync(
      `UPDATE debt_payments
       SET reversed_at = ?
       WHERE id = ? AND debt_id = ? AND reversed_at IS NULL
         AND EXISTS (SELECT 1 FROM debts WHERE id = ? AND cancelled_at IS NULL)`,
      new Date().toISOString(),
      paymentId,
      debtId,
      debtId,
    );
    if (!result.changes) {
      throw new Error('This payment can no longer be reversed.');
    }
    await updateStoredDebtBalance(database, debtId);
  });
}

async function updateStoredDebtBalance(
  database: SQLite.SQLiteDatabase,
  debtId: string,
): Promise<void> {
  const debt = await database.getFirstAsync<{
    amount_cents: number;
    cancelled_at: string | null;
  }>('SELECT amount_cents, cancelled_at FROM debts WHERE id = ?', debtId);
  if (!debt || debt.cancelled_at) return;

  const balance = await database.getFirstAsync<{
    paid_cents: number;
    last_payment_at: string | null;
  }>(
    `SELECT COALESCE(SUM(amount_cents), 0) AS paid_cents,
            MAX(paid_at) AS last_payment_at
     FROM debt_payments WHERE debt_id = ? AND reversed_at IS NULL`,
    debtId,
  );
  const isPaid = (balance?.paid_cents ?? 0) >= debt.amount_cents;
  await database.runAsync(
    `UPDATE debts SET status = ?, paid_at = ?, updated_at = ?
     WHERE id = ? AND cancelled_at IS NULL`,
    isPaid ? 'paid' : 'open',
    isPaid ? balance?.last_payment_at ?? new Date().toISOString() : null,
    new Date().toISOString(),
    debtId,
  );
}

export async function stopRecurringRule(
  recurrenceId: string,
  currentDebtId: string,
): Promise<string[]> {
  const database = await getDatabase();
  const removedIds: string[] = [];

  await database.withTransactionAsync(async () => {
    const rule = await database.getFirstAsync<{ id: string }>(
      'SELECT id FROM recurring_rules WHERE id = ? AND active = 1',
      recurrenceId,
    );
    if (!rule) throw new Error('This recurrence is already inactive.');

    await database.runAsync(
      'UPDATE recurring_rules SET active = 0 WHERE id = ?',
      recurrenceId,
    );
    const futureRows = await database.getAllAsync<{ id: string }>(
      `SELECT d.id FROM debts d
       WHERE d.recurrence_id = ? AND d.id != ? AND d.due_date > ?
         AND NOT EXISTS (
           SELECT 1 FROM debt_payments p WHERE p.debt_id = d.id
         )`,
      recurrenceId,
      currentDebtId,
      localDateString(),
    );
    removedIds.push(...futureRows.map((row) => row.id));
    if (removedIds.length) {
      await database.runAsync(
        `DELETE FROM debts
         WHERE recurrence_id = ? AND id != ? AND due_date > ?
           AND NOT EXISTS (
             SELECT 1 FROM debt_payments p WHERE p.debt_id = debts.id
           )`,
        recurrenceId,
        currentDebtId,
        localDateString(),
      );
    }
  });

  return removedIds;
}

export async function setDebtStatus(
  id: string,
  status: DebtStatus,
): Promise<void> {
  const database = await getDatabase();
  const now = new Date().toISOString();
  if (status === 'cancelled') {
    const result = await database.runAsync(
      `UPDATE debts SET cancelled_at = ?, updated_at = ?
       WHERE id = ? AND installment_group_id IS NOT NULL
         AND installment_count > 1 AND status = 'open' AND cancelled_at IS NULL`,
      now,
      now,
      id,
    );
    if (result.changes === 0) {
      throw new Error('Only open installments can be cancelled.');
    }
    return;
  }

  if (status === 'paid') {
    const debt = await database.getFirstAsync<{ amount_cents: number }>(
      'SELECT amount_cents FROM debts WHERE id = ? AND cancelled_at IS NULL',
      id,
    );
    if (!debt) throw new Error('Debt was not found or is cancelled.');
    const balance = await database.getFirstAsync<{ paid_cents: number }>(
      `SELECT COALESCE(SUM(amount_cents), 0) AS paid_cents
       FROM debt_payments WHERE debt_id = ? AND reversed_at IS NULL`,
      id,
    );
    const remainingCents = debt.amount_cents - (balance?.paid_cents ?? 0);
    if (remainingCents <= 0) throw new Error('This debt is already paid.');
    await addDebtPayment(id, remainingCents, localDateString(), '');
    return;
  }
  if (status !== 'open') {
    throw new Error('Unsupported debt status transition.');
  }

  const debt = await database.getFirstAsync<{ cancelled_at: string | null }>(
    'SELECT cancelled_at FROM debts WHERE id = ?',
    id,
  );
  if (!debt) throw new Error('Debt was not found.');
  if (debt.cancelled_at) {
    await database.runAsync(
      `UPDATE debts SET cancelled_at = NULL, status = 'open', paid_at = NULL,
       updated_at = ? WHERE id = ?`,
      now,
      id,
    );
    return;
  }
  const latestPayment = await database.getFirstAsync<{ id: string }>(
    `SELECT id FROM debt_payments
     WHERE debt_id = ? AND reversed_at IS NULL
     ORDER BY paid_at DESC, id DESC LIMIT 1`,
    id,
  );
  if (!latestPayment) throw new Error('This debt has no payment to reverse.');
  await reverseDebtPayment(id, latestPayment.id);
}

export async function deleteDebt(id: string): Promise<void> {
  const database = await getDatabase();
  await database.withTransactionAsync(async () => {
    const result = await database.runAsync(
      'DELETE FROM debts WHERE id = ? AND installment_group_id IS NULL',
      id,
    );
    if (result.changes === 0) {
      throw new Error('Installments must be cancelled instead of deleted.');
    }
    await database.runAsync('DELETE FROM debt_payments WHERE debt_id = ?', id);
  });
}
