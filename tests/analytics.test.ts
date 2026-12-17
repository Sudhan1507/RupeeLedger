import {
  computeAverageDailyExpense,
  computeBudgetStatus,
  computeCategoryBreakdown,
  computeComparison,
  computeDailyTrend,
  computeHighestSpendingDay,
  getInclusiveDayCount,
  type AnalyticsTransactionInput,
} from '@/utils/analytics';

const SAMPLE: AnalyticsTransactionInput[] = [
  {
    id: '1',
    type: 'EXPENSE',
    amountPaise: 100000, // ₹1,000
    categoryId: 'food',
    categoryName: 'Food',
    categoryColor: '#EF4444',
    categoryIcon: 'restaurant-outline',
    transactionDate: '2026-12-14',
  },
  {
    id: '2',
    type: 'EXPENSE',
    amountPaise: 50000, // ₹500
    categoryId: 'food',
    categoryName: 'Food',
    categoryColor: '#EF4444',
    categoryIcon: 'restaurant-outline',
    transactionDate: '2026-12-15',
  },
  {
    id: '3',
    type: 'EXPENSE',
    amountPaise: 150000, // ₹1,500
    categoryId: 'travel',
    categoryName: 'Travel',
    categoryColor: '#3B82F6',
    categoryIcon: 'airplane-outline',
    transactionDate: '2026-12-15',
  },
  {
    id: '4',
    type: 'INCOME',
    amountPaise: 5000000, // ₹50,000
    categoryId: 'salary',
    categoryName: 'Salary',
    categoryColor: '#10B981',
    categoryIcon: 'briefcase-outline',
    transactionDate: '2026-12-14',
  },
];

describe('Analytics engine (integer paise)', () => {
  it('computes inclusive day counts including leap years', () => {
    expect(getInclusiveDayCount('2024-02-01', '2024-02-29')).toBe(29);
    expect(getInclusiveDayCount('2025-02-01', '2025-02-28')).toBe(28);
    expect(getInclusiveDayCount('2026-12-16', '2026-12-16')).toBe(1);
  });

  it('computes category breakdown sorted descending with exact percentages', () => {
    const breakdown = computeCategoryBreakdown(SAMPLE, 'EXPENSE');
    expect(breakdown).toHaveLength(2);
    expect(breakdown[0]?.categoryId).toBe('food');
    expect(breakdown[0]?.totalPaise).toBe(150000);
    expect(breakdown[0]?.percentage).toBe(50);
    expect(breakdown[1]?.categoryId).toBe('travel');
    expect(breakdown[1]?.totalPaise).toBe(150000);
    expect(breakdown[1]?.percentage).toBe(50);
  });

  it('finds highest spending day and computes daily trend across 7 days', () => {
    expect(computeHighestSpendingDay(SAMPLE)).toEqual({
      date: '2026-12-15',
      amountPaise: 200000,
    });

    const trend = computeDailyTrend(SAMPLE, '2026-12-14', '2026-12-20');
    expect(trend).toHaveLength(7);
    expect(trend[0]?.expensePaise).toBe(100000);
    expect(trend[1]?.expensePaise).toBe(200000);
    expect(trend[2]?.expensePaise).toBe(0);
  });

  it('handles average daily expense, comparisons, and budget statuses', () => {
    expect(computeAverageDailyExpense(300000, '2026-12-14', '2026-12-16')).toBe(100000);

    expect(computeComparison(150000, 100000)).toEqual({
      currentPaise: 150000,
      previousPaise: 100000,
      deltaPaise: 50000,
      deltaPercent: 50,
    });
    expect(computeComparison(150000, 0).deltaPercent).toBeNull();

    expect(computeBudgetStatus(50000, 100000).state).toBe('SAFE');
    expect(computeBudgetStatus(80000, 100000).state).toBe('WARNING');
    expect(computeBudgetStatus(110000, 100000)).toEqual({
      budgetPaise: 100000,
      spentPaise: 110000,
      remainingPaise: -10000,
      utilizationPercent: 110,
      state: 'EXCEEDED',
    });
  });

  it('handles empty months gracefully', () => {
    expect(computeCategoryBreakdown([], 'EXPENSE')).toEqual([]);
    expect(computeHighestSpendingDay([])).toBeNull();
  });
});
