import * as SQLite from 'expo-sqlite';
import type { Debt, DebtDraft, DebtStatus } from '../types/debt';

type DebtRow = {
  id: string;
  title: string;
  creditor: string;
  amount_cents: number;
  due_date: string;
  notes: string;
  status: DebtStatus;
  paid_at: string | null;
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
            title TEXT NOT NULL,
            creditor TEXT NOT NULL,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            due_date TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paid')),
            paid_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS debts_status_due_date
            ON debts (status, due_date);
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
    title: row.title,
    creditor: row.creditor,
    amountCents: row.amount_cents,
    dueDate: row.due_date,
    notes: row.notes,
    status: row.status,
    paidAt: row.paid_at,
  };
}

export async function listDebts(): Promise<Debt[]> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<DebtRow>(
    `SELECT id, title, creditor, amount_cents, due_date, notes, status, paid_at
     FROM debts
     ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END,
              CASE WHEN status = 'open' THEN due_date END ASC,
              CASE WHEN status = 'paid' THEN paid_at END DESC`,
  );
  return rows.map(mapDebt);
}

export async function createDebt(draft: DebtDraft): Promise<string> {
  const database = await getDatabase();
  const now = new Date().toISOString();
  const id = `debt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await database.runAsync(
    `INSERT INTO debts
       (id, title, creditor, amount_cents, due_date, notes, status, paid_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'open', NULL, ?, ?)`,
    id,
    draft.title.trim(),
    draft.creditor.trim(),
    draft.amountCents,
    draft.dueDate,
    draft.notes.trim(),
    now,
    now,
  );
  return id;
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

export async function setDebtStatus(
  id: string,
  status: DebtStatus,
): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `UPDATE debts
     SET status = ?, paid_at = ?, updated_at = ?
     WHERE id = ?`,
    status,
    status === 'paid' ? new Date().toISOString() : null,
    new Date().toISOString(),
    id,
  );
}

export async function deleteDebt(id: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM debts WHERE id = ?', id);
}
