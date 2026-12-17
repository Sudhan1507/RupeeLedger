import { computePercentage } from '@/utils/currency';
import { addDays } from '@/utils/date';
import { summarizeTransactions } from '@/utils/finance';

export interface AnalyticsTransactionInput {
  id: string;
  type: string;
  amountPaise: number;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  transactionDate: string;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  color: string;
  icon: string;
  totalPaise: number;
  count: number;
  percentage: number;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  incomePaise: number;
  expensePaise: number;
}

export interface HighestDayInfo {
  date: string;
  amountPaise: number;
}

export interface ComparisonMetric {
  currentPaise: number;
  previousPaise: number;
  deltaPaise: number;
  deltaPercent: number | null;
}

export interface BudgetStatusInfo {
  budgetPaise: number;
  spentPaise: number;
  remainingPaise: number;
  utilizationPercent: number;
  state: 'SAFE' | 'WARNING' | 'EXCEEDED';
}

export function getInclusiveDayCount(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 1;
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  if (endMs < startMs) return 1;
  return Math.floor((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;
}

export function computeAverageDailyExpense(
  totalExpensePaise: number,
  startDate: string,
  endDate: string,
): number {
  const days = getInclusiveDayCount(startDate, endDate);
  return Math.round(totalExpensePaise / days);
}

export function computeCategoryBreakdown(
  rows: readonly AnalyticsTransactionInput[],
  type: 'EXPENSE' | 'INCOME' = 'EXPENSE',
): CategoryBreakdownItem[] {
  const map = new Map<
    string,
    { categoryId: string; categoryName: string; color: string; icon: string; totalPaise: number; count: number }
  >();

  let grandTotal = 0;
  for (const row of rows) {
    if (row.type !== type) continue;
    grandTotal += row.amountPaise;
    const prev = map.get(row.categoryId);
    if (prev) {
      prev.totalPaise += row.amountPaise;
      prev.count += 1;
    } else {
      map.set(row.categoryId, {
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        color: row.categoryColor,
        icon: row.categoryIcon,
        totalPaise: row.amountPaise,
        count: 1,
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.totalPaise - a.totalPaise)
    .map((item) => ({
      ...item,
      percentage: computePercentage(item.totalPaise, grandTotal),
    }));
}

export function computeDailyTrend(
  rows: readonly AnalyticsTransactionInput[],
  startDate: string,
  endDate: string,
): DailyTrendPoint[] {
  const days = Math.min(getInclusiveDayCount(startDate, endDate), 62);
  const byDate = new Map<string, { income: number; expense: number }>();

  for (const row of rows) {
    const entry = byDate.get(row.transactionDate) ?? { income: 0, expense: 0 };
    if (row.type === 'INCOME') entry.income += row.amountPaise;
    else if (row.type === 'EXPENSE') entry.expense += row.amountPaise;
    byDate.set(row.transactionDate, entry);
  }

  const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const points: DailyTrendPoint[] = [];

  for (let i = 0; i < days; i++) {
    const date = addDays(startDate, i);
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
    const label = days <= 7 ? (weekdayLabels[dt.getUTCDay()] ?? date.slice(8)) : date.slice(8);
    const totals = byDate.get(date) ?? { income: 0, expense: 0 };
    points.push({
      date,
      label,
      incomePaise: totals.income,
      expensePaise: totals.expense,
    });
  }

  return points;
}

export function computeHighestSpendingDay(
  rows: readonly AnalyticsTransactionInput[],
): HighestDayInfo | null {
  const byDate = new Map<string, number>();
  for (const row of rows) {
    if (row.type !== 'EXPENSE') continue;
    byDate.set(row.transactionDate, (byDate.get(row.transactionDate) ?? 0) + row.amountPaise);
  }

  let best: HighestDayInfo | null = null;
  for (const [date, amountPaise] of byDate.entries()) {
    if (!best || amountPaise > best.amountPaise) {
      best = { date, amountPaise };
    }
  }
  return best;
}

export function computeComparison(currentPaise: number, previousPaise: number): ComparisonMetric {
  const deltaPaise = currentPaise - previousPaise;
  const deltaPercent =
    previousPaise > 0 ? Math.round((deltaPaise * 1000) / previousPaise) / 10 : null;
  return {
    currentPaise,
    previousPaise,
    deltaPaise,
    deltaPercent,
  };
}

export function computeBudgetStatus(spentPaise: number, budgetPaise: number): BudgetStatusInfo {
  const remainingPaise = budgetPaise - spentPaise;
  const utilizationPercent = budgetPaise > 0 ? computePercentage(spentPaise, budgetPaise) : 0;
  const state =
    utilizationPercent >= 100 ? 'EXCEEDED' : utilizationPercent >= 75 ? 'WARNING' : 'SAFE';

  return {
    budgetPaise,
    spentPaise,
    remainingPaise,
    utilizationPercent,
    state,
  };
}

export { summarizeTransactions };
