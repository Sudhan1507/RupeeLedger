export type TransactionType = 'INCOME' | 'EXPENSE';

export type SyncStatus = 'PENDING' | 'SYNCED' | 'FAILED' | 'CONFLICT';

export type BudgetPeriod = 'MONTHLY' | 'WEEKLY' | 'YEARLY';

export type RecurrenceFrequency = 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export type PaymentMethod =
  | 'UPI'
  | 'CASH'
  | 'DEBIT_CARD'
  | 'CREDIT_CARD'
  | 'NET_BANKING'
  | 'WALLET'
  | 'OTHER';

export type ThemeMode = 'light' | 'dark' | 'system';

export type DateRangePreset =
  | 'TODAY'
  | 'YESTERDAY'
  | 'THIS_WEEK'
  | 'LAST_WEEK'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'THIS_YEAR'
  | 'LAST_YEAR'
  | 'CUSTOM';

export interface DateRange {
  startDate: string; // YYYY-MM-DD (Asia/Kolkata)
  endDate: string; // YYYY-MM-DD (Asia/Kolkata)
}
