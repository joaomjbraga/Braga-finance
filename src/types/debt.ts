export type DebtStatus = 'open' | 'partial' | 'paid' | 'cancelled';
export type StoredDebtStatus = 'open' | 'paid';

export type DebtPayment = {
  id: string;
  debtId: string;
  amountCents: number;
  paidAt: string;
  notes: string;
  reversedAt: string | null;
};

export type Debt = {
  id: string;
  installmentGroupId: string | null;
  recurrenceId: string | null;
  recurrenceActive: boolean;
  installmentNumber: number;
  installmentCount: number;
  title: string;
  creditor: string;
  amountCents: number;
  dueDate: string;
  notes: string;
  status: DebtStatus;
  paidCents: number;
  remainingCents: number;
  payments: DebtPayment[];
  paidAt: string | null;
  cancelledAt: string | null;
};

export type DebtDraft = Omit<
  Debt,
  | 'id'
  | 'status'
  | 'paidCents'
  | 'remainingCents'
  | 'payments'
  | 'paidAt'
  | 'cancelledAt'
  | 'installmentGroupId'
  | 'recurrenceId'
  | 'recurrenceActive'
  | 'installmentNumber'
> & { recurring?: boolean };

export const MAX_INSTALLMENT_COUNT = 120;
