export type DebtStatus = 'open' | 'paid';

export type Debt = {
  id: string;
  title: string;
  creditor: string;
  amountCents: number;
  dueDate: string;
  notes: string;
  status: DebtStatus;
  paidAt: string | null;
};

export type DebtDraft = Omit<Debt, 'id' | 'status' | 'paidAt'>;
