import { summarizeTransactions } from '@/utils/finance';
import { categoryFormSchema } from '@/validation/category';
import { transactionFormSchema } from '@/validation/transaction';

describe('Transaction & Category validation and summary', () => {
  it('accepts valid quick and detailed transaction inputs', () => {
    expect(
      transactionFormSchema.safeParse({
        type: 'EXPENSE',
        amount: '250.50',
        categoryId: '10000000-0000-4000-8000-000000000001',
        transactionDate: '2026-12-17',
        description: 'Lunch',
      }).success,
    ).toBe(true);

    expect(
      transactionFormSchema.safeParse({
        type: 'INCOME',
        amount: '0.01',
        categoryId: '20000000-0000-4000-8000-000000000001',
        transactionDate: '2026-12-17',
        transactionTime: '09:30',
        paymentMethod: 'NET_BANKING',
        description: 'Interest',
        notes: 'Savings bank credit',
      }).success,
    ).toBe(true);
  });

  it('rejects zero, negative, non-numeric, and 3-decimal amounts', () => {
    const base = {
      type: 'EXPENSE' as const,
      categoryId: '10000000-0000-4000-8000-000000000001',
      transactionDate: '2026-12-17',
    };
    expect(transactionFormSchema.safeParse({ ...base, amount: '0' }).success).toBe(false);
    expect(transactionFormSchema.safeParse({ ...base, amount: '-50' }).success).toBe(false);
    expect(transactionFormSchema.safeParse({ ...base, amount: 'abc' }).success).toBe(false);
    expect(transactionFormSchema.safeParse({ ...base, amount: '10.123' }).success).toBe(false);
  });

  it('validates category schema', () => {
    expect(
      categoryFormSchema.safeParse({
        name: 'Coffee',
        type: 'EXPENSE',
        icon: 'cafe-outline',
        color: '#10B981',
      }).success,
    ).toBe(true);

    expect(
      categoryFormSchema.safeParse({
        name: '',
        type: 'EXPENSE',
        icon: 'cafe-outline',
        color: 'invalid',
      }).success,
    ).toBe(false);
  });

  it('summarizes income, expense, net cash flow, and savings rate in exact integer paise', () => {
    const summary = summarizeTransactions([
      { type: 'INCOME', amountPaise: 5000000 }, // ₹50,000
      { type: 'EXPENSE', amountPaise: 12550 }, // ₹125.50
      { type: 'EXPENSE', amountPaise: 10045 }, // ₹100.45
      { type: 'EXPENSE', amountPaise: 1 }, // ₹0.01
    ]);

    expect(summary.totalIncomePaise).toBe(5000000);
    expect(summary.totalExpensePaise).toBe(22596);
    expect(summary.netCashFlowPaise).toBe(4977404);
    expect(summary.savingsRatePercent).toBe(99.5);
  });
});
