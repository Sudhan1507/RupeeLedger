import {
  computeNextOccurrence,
  computeYearlyMonthlyBuckets,
  generateFinancialInsights,
} from '@/utils/insights';

describe('Insights, yearly buckets, and recurrence scheduling', () => {
  it('computes 12 monthly buckets for a year', () => {
    const buckets = computeYearlyMonthlyBuckets(
      [
        { type: 'INCOME', amountPaise: 5000000, transactionDate: '2026-01-05' },
        { type: 'EXPENSE', amountPaise: 1200000, transactionDate: '2026-01-10' },
        { type: 'EXPENSE', amountPaise: 800000, transactionDate: '2026-12-16' },
      ],
      2026,
    );

    expect(buckets).toHaveLength(12);
    expect(buckets[0]).toEqual({
      month: 1,
      label: 'Jan',
      incomePaise: 5000000,
      expensePaise: 1200000,
      netPaise: 3800000,
    });
    expect(buckets[11]?.expensePaise).toBe(800000);
  });

  it('generates accurate rule-based insights from real metrics', () => {
    const insights = generateFinancialInsights({
      periodLabel: 'this month',
      totalExpensePaise: 2500000,
      averageDailyExpensePaise: 83333,
      highestCategory: {
        categoryId: 'travel',
        categoryName: 'Travel',
        color: '#3B82F6',
        icon: 'airplane-outline',
        totalPaise: 1000000,
        count: 3,
        percentage: 40,
      },
      comparison: {
        currentPaise: 2500000,
        previousPaise: 2000000,
        deltaPaise: 500000,
        deltaPercent: 25,
      },
      budgetStatus: {
        budgetPaise: 2000000,
        spentPaise: 2500000,
        remainingPaise: -500000,
        utilizationPercent: 125,
        state: 'EXCEEDED',
      },
    });

    expect(insights.some((i) => i.message.includes('Travel'))).toBe(true);
    expect(insights.some((i) => i.message.includes('increased by 25%'))).toBe(true);
    expect(insights.some((i) => i.message.includes('exceeded your budget'))).toBe(true);
  });

  it('handles weekly, monthly month-end, and leap-year recurrence calculations', () => {
    expect(computeNextOccurrence('2026-12-14', 'WEEKLY', 1)).toBe('2026-12-21');
    expect(computeNextOccurrence('2024-01-31', 'MONTHLY', 1)).toBe('2024-02-29');
    expect(computeNextOccurrence('2025-01-31', 'MONTHLY', 1)).toBe('2025-02-28');
    expect(computeNextOccurrence('2024-02-29', 'YEARLY', 1)).toBe('2025-02-28');
  });
});
