import type { RecurrenceFrequency } from '@/types/domain';
import type {
  BudgetStatusInfo,
  CategoryBreakdownItem,
  ComparisonMetric,
} from '@/utils/analytics';
import { formatINR } from '@/utils/currency';
import { addDays, formatISODate, getDaysInMonth } from '@/utils/date';

export interface MonthlyBucket {
  month: number; // 1..12
  label: string;
  incomePaise: number;
  expensePaise: number;
  netPaise: number;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function computeYearlyMonthlyBuckets(
  rows: readonly { type: string; amountPaise: number; transactionDate: string }[],
  year: number,
): MonthlyBucket[] {
  const buckets: MonthlyBucket[] = Array.from({ length: 12 }, (_, idx) => ({
    month: idx + 1,
    label: MONTH_LABELS[idx] ?? '',
    incomePaise: 0,
    expensePaise: 0,
    netPaise: 0,
  }));

  const yearPrefix = `${year}-`;
  for (const row of rows) {
    if (!row.transactionDate.startsWith(yearPrefix)) continue;
    const monthNum = Number(row.transactionDate.slice(5, 7));
    const bucket = buckets[monthNum - 1];
    if (!bucket) continue;
    if (row.type === 'INCOME') bucket.incomePaise += row.amountPaise;
    else if (row.type === 'EXPENSE') bucket.expensePaise += row.amountPaise;
  }

  for (const b of buckets) {
    b.netPaise = b.incomePaise - b.expensePaise;
  }
  return buckets;
}

export interface InsightItem {
  id: string;
  tone: 'info' | 'warning' | 'positive';
  message: string;
}

/**
 * Generates rule-based financial insights strictly from real local transaction data.
 */
export function generateFinancialInsights(params: {
  periodLabel: string;
  totalExpensePaise: number;
  averageDailyExpensePaise: number;
  highestCategory: CategoryBreakdownItem | null;
  comparison?: ComparisonMetric | null;
  budgetStatus?: BudgetStatusInfo | null;
}): InsightItem[] {
  const insights: InsightItem[] = [];

  if (params.totalExpensePaise <= 0) {
    insights.push({
      id: 'no-spend',
      tone: 'info',
      message: `No expenses recorded for ${params.periodLabel}.`,
    });
    return insights;
  }

  if (params.highestCategory) {
    insights.push({
      id: 'top-cat',
      tone: 'info',
      message: `Your highest spending category is ${params.highestCategory.categoryName} (${formatINR(params.highestCategory.totalPaise)}, ${params.highestCategory.percentage}% of expenses).`,
    });
  }

  insights.push({
    id: 'avg-daily',
    tone: 'info',
    message: `Your average daily expense is ${formatINR(params.averageDailyExpensePaise)}.`,
  });

  if (params.comparison && params.comparison.previousPaise > 0 && params.comparison.deltaPercent !== null) {
    const absPct = Math.abs(params.comparison.deltaPercent);
    if (params.comparison.deltaPaise > 0) {
      insights.push({
        id: 'cmp-up',
        tone: 'warning',
        message: `Spending increased by ${absPct}% (${formatINR(params.comparison.deltaPaise)}) compared to the previous period.`,
      });
    } else if (params.comparison.deltaPaise < 0) {
      insights.push({
        id: 'cmp-down',
        tone: 'positive',
        message: `Spending decreased by ${absPct}% (${formatINR(Math.abs(params.comparison.deltaPaise))}) compared to the previous period.`,
      });
    }
  }

  if (params.budgetStatus) {
    if (params.budgetStatus.state === 'EXCEEDED') {
      insights.push({
        id: 'budget-exceeded',
        tone: 'warning',
        message: `You exceeded your budget by ${formatINR(Math.abs(params.budgetStatus.remainingPaise))} (${params.budgetStatus.utilizationPercent}% used).`,
      });
    } else if (params.budgetStatus.state === 'WARNING') {
      insights.push({
        id: 'budget-warning',
        tone: 'warning',
        message: `You have used ${params.budgetStatus.utilizationPercent}% of your budget with ${formatINR(params.budgetStatus.remainingPaise)} remaining.`,
      });
    } else {
      insights.push({
        id: 'budget-safe',
        tone: 'positive',
        message: `You are within budget at ${params.budgetStatus.utilizationPercent}% utilization.`,
      });
    }
  }

  return insights;
}

/**
 * Safely computes the next recurrence occurrence (YYYY-MM-DD), handling month-ends and leap years.
 */
export function computeNextOccurrence(
  currentDate: string,
  frequency: RecurrenceFrequency,
  interval: number = 1,
): string {
  const safeInterval = Math.max(1, Math.trunc(interval));
  if (frequency === 'WEEKLY') {
    return addDays(currentDate, 7 * safeInterval);
  }

  const [y, m, d] = currentDate.split('-').map(Number);
  if (!y || !m || !d) {
    throw new Error(`Invalid date: ${currentDate}`);
  }

  if (frequency === 'MONTHLY') {
    const totalMonths = (m - 1) + safeInterval;
    const nextYear = y + Math.floor(totalMonths / 12);
    const nextMonth = (totalMonths % 12) + 1;
    const maxDay = getDaysInMonth(nextYear, nextMonth);
    return formatISODate(nextYear, nextMonth, Math.min(d, maxDay));
  }

  // YEARLY
  const nextYear = y + safeInterval;
  const maxDay = getDaysInMonth(nextYear, m);
  return formatISODate(nextYear, m, Math.min(d, maxDay));
}
