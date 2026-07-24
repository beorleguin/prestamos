export type PaymentEntry = {
  id: string;
  amount: number;
  paidAt: string;
  note?: string;
};

export type Payment = {
  id: string;
  number: number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  entries: PaymentEntry[];
};

export type Client = {
  id: string;
  name: string;
  dni: string;
  phone: string;
};

export type Loan = {
  id: string;
  clientId: string;
  principal: number;
  interestPercent: number;
  interestPeriod: 'semanal' | 'mensual' | 'total';
  days: number;
  startDate: string;
  status: 'active' | 'completed';
  payments: Payment[];
};
