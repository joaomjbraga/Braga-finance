export type DebtStatus = 'open' | 'paid' | 'cancelled';
export type StoredDebtStatus = Exclude<DebtStatus, 'cancelled'>;

export type Debt = {
  id: string;
  installmentGroupId: string | null;
  installmentNumber: number;
  installmentCount: number;
  title: string;
  creditor: string;
  amountCents: number;
  dueDate: string;
  notes: string;
  status: DebtStatus;
  paidAt: string | null;
  cancelledAt: string | null;
};

export type DebtDraft = Omit<
  Debt,
  | 'id'
  | 'status'
  | 'paidAt'
  | 'cancelledAt'
  | 'installmentGroupId'
  | 'installmentNumber'
>;

export const MAX_INSTALLMENT_COUNT = 120;
