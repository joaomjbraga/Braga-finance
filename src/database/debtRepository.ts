import * as SQLite from 'expo-sqlite';
import { MAX_INSTALLMENT_COUNT } from '../types/debt';
import type {
  Debt,
  DebtDraft,
  DebtStatus,
  StoredDebtStatus,
} from '../types/debt';
import { addMonthsToDate } from '../utils/debtFormatting';

type DebtRow = {
  id: string;
  installment_group_id: string | null;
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
        await database.execAsync(`
          CREATE INDEX IF NOT EXISTS debts_status_due_date
            ON debts (status, due_date);
          CREATE INDEX IF NOT EXISTS debts_installment_group
            ON debts (installment_group_id, installment_number);
        `);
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
  return {
    id: row.id,
    installmentGroupId: row.installment_group_id,
    installmentNumber: row.installment_number,
    installmentCount: row.installment_count,
    title: row.title,
    creditor: row.creditor,
    amountCents: row.amount_cents,
    dueDate: row.due_date,
    notes: row.notes,
    status: row.cancelled_at ? 'cancelled' : row.status,
    paidAt: row.paid_at,
    cancelledAt: row.cancelled_at,
  };
}

export async function listDebts(): Promise<Debt[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<DebtRow>(
    `SELECT id, installment_group_id, installment_number, installment_count,
            title, creditor, amount_cents, due_date, notes, status, paid_at,
            cancelled_at
     FROM debts
     ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END,
              CASE WHEN status = 'open' THEN due_date END ASC,
              CASE WHEN status = 'paid' THEN paid_at END DESC`,
  );
  return rows.map(mapDebt);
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

  const database = await getDatabase();
  const now = new Date().toISOString();
  const installmentGroupId =
    draft.installmentCount > 1 ? createId('installment') : null;
  const createdDebts: Debt[] = [];

  await database.withTransactionAsync(async () => {
    for (
      let installmentNumber = 1;
      installmentNumber <= draft.installmentCount;
      installmentNumber += 1
    ) {
      const id = createId('debt');
      const dueDate = addMonthsToDate(draft.dueDate, installmentNumber - 1);
      await database.runAsync(
        `INSERT INTO debts
           (id, installment_group_id, installment_number, installment_count,
            title, creditor, amount_cents, due_date, notes, status, paid_at,
            created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', NULL, ?, ?)`,
        id,
        installmentGroupId,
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
        installmentNumber,
        dueDate,
        status: 'open',
        paidAt: null,
        cancelledAt: null,
      });
    }
  });

  return createdDebts;
}

export async function updateDebt(id: string, draft: DebtDraft): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `UPDATE debts
     SET title = ?, creditor = ?, amount_cents = ?, due_date = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    draft.title.trim(),
    draft.creditor.trim(),
    draft.amountCents,
    draft.dueDate,
    draft.notes.trim(),
    new Date().toISOString(),
    id,
  );
}

export async function updateInstallmentPlan(
  groupId: string,
  draft: DebtDraft,
): Promise<Debt[]> {
  const database = await getDatabase();
  let updatedInstallments: Debt[] = [];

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

    const savedRows = await database.getAllAsync<DebtRow>(
      `SELECT id, installment_group_id, installment_number, installment_count,
              title, creditor, amount_cents, due_date, notes, status, paid_at,
              cancelled_at
       FROM debts
       WHERE installment_group_id = ?
       ORDER BY installment_number`,
      groupId,
    );
    updatedInstallments = savedRows
      .map(mapDebt)
      .filter((installment) => installment.status === 'open');
  });

  return updatedInstallments;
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
      `DELETE FROM debts WHERE ${completedRecordCondition}`,
    );
  });

  return removedIds;
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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

  await database.runAsync(
    `UPDATE debts
     SET status = ?, paid_at = ?, cancelled_at = NULL, updated_at = ?
     WHERE id = ?`,
    status,
    status === 'paid' ? new Date().toISOString() : null,
    now,
    id,
  );
}

export async function deleteDebt(id: string): Promise<void> {
  const database = await getDatabase();
  const result = await database.runAsync(
    'DELETE FROM debts WHERE id = ? AND installment_group_id IS NULL',
    id,
  );
  if (result.changes === 0) {
    throw new Error('Installments must be cancelled instead of deleted.');
  }
}
