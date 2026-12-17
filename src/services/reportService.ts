import { transactionRepository } from '@/repositories/transactionRepository';
import { budgetService } from '@/services/budgetService';
import type { DateRange } from '@/types/domain';
import {
  computeAverageDailyExpense,
  computeCategoryBreakdown,
  computeComparison,
  computeDailyTrend,
  computeHighestSpendingDay,
  summarizeTransactions,
  type BudgetStatusInfo,
  type CategoryBreakdownItem,
  type ComparisonMetric,
  type DailyTrendPoint,
  type HighestDayInfo,
} from '@/utils/analytics';
import { getNowISTComponents, resolveDateRangePreset } from '@/utils/date';
import type { FinancialSummary } from '@/utils/finance';
import {
  computeYearlyMonthlyBuckets,
  generateFinancialInsights,
  type InsightItem,
  type MonthlyBucket,
} from '@/utils/insights';

export type ReportMode = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'CUSTOM' | 'COMPARE';

export interface ReportResult {
  mode: ReportMode;
  range: DateRange;
  previousRange: DateRange | null;
  summary: FinancialSummary;
  previousSummary: FinancialSummary | null;
  expenseComparison: ComparisonMetric | null;
  averageDailyExpensePaise: number;
  categoryBreakdown: CategoryBreakdownItem[];
  highestDay: HighestDayInfo | null;
  dailyTrend: DailyTrendPoint[];
  monthlyBuckets: MonthlyBucket[];
  highestMonth: MonthlyBucket | null;
  lowestMonth: MonthlyBucket | null;
  budgetStatus: BudgetStatusInfo | null;
  insights: InsightItem[];
}

export const reportService = {
  async generate(params: {
    userId: string;
    mode: ReportMode;
    customRange?: DateRange;
    compareRangeA?: DateRange;
    compareRangeB?: DateRange;
  }): Promise<ReportResult> {
    const { userId, mode } = params;
    const { year } = getNowISTComponents();

    let range: DateRange;
    let previousRange: DateRange | null = null;
    let label = 'this period';

    switch (mode) {
      case 'DAILY':
        range = resolveDateRangePreset('TODAY');
        previousRange = resolveDateRangePreset('YESTERDAY');
        label = 'today';
        break;
      case 'WEEKLY':
        range = resolveDateRangePreset('THIS_WEEK');
        previousRange = resolveDateRangePreset('LAST_WEEK');
        label = 'this week';
        break;
      case 'MONTHLY':
        range = resolveDateRangePreset('THIS_MONTH');
        previousRange = resolveDateRangePreset('LAST_MONTH');
        label = 'this month';
        break;
      case 'YEARLY':
        range = resolveDateRangePreset('THIS_YEAR');
        previousRange = resolveDateRangePreset('LAST_YEAR');
        label = `year ${year}`;
        break;
      case 'CUSTOM':
        range = params.customRange ?? resolveDateRangePreset('THIS_MONTH');
        label = 'the selected range';
        break;
      case 'COMPARE':
        range = params.compareRangeA ?? resolveDateRangePreset('THIS_MONTH');
        previousRange = params.compareRangeB ?? resolveDateRangePreset('LAST_MONTH');
        label = 'Period A';
        break;
    }

    const [currentTxs, prevTxs, budgetsWithProgress] = await Promise.all([
      transactionRepository.list({
        userId,
        startDate: range.startDate,
        endDate: range.endDate,
      }),
      previousRange
        ? transactionRepository.list({
            userId,
            startDate: previousRange.startDate,
            endDate: previousRange.endDate,
          })
        : Promise.resolve([]),
      budgetService.listWithProgress(userId),
    ]);

    const summary = summarizeTransactions(currentTxs);
    const previousSummary = previousRange ? summarizeTransactions(prevTxs) : null;
    const expenseComparison = previousSummary
      ? computeComparison(summary.totalExpensePaise, previousSummary.totalExpensePaise)
      : null;

    const categoryBreakdown = computeCategoryBreakdown(currentTxs, 'EXPENSE');
    const averageDailyExpensePaise = computeAverageDailyExpense(
      summary.totalExpensePaise,
      range.startDate,
      range.endDate,
    );

    const dailyTrend =
      mode === 'YEARLY'
        ? []
        : computeDailyTrend(currentTxs, range.startDate, range.endDate);

    const monthlyBuckets =
      mode === 'YEARLY' ? computeYearlyMonthlyBuckets(currentTxs, year) : [];

    const nonZeroMonths = monthlyBuckets.filter((m) => m.expensePaise > 0);
    const highestMonth =
      nonZeroMonths.length > 0
        ? nonZeroMonths.reduce((a, b) => (b.expensePaise > a.expensePaise ? b : a))
        : null;
    const lowestMonth =
      nonZeroMonths.length > 0
        ? nonZeroMonths.reduce((a, b) => (b.expensePaise < a.expensePaise ? b : a))
        : null;

    const overallBudget = budgetsWithProgress.find(
      (b) => b.categoryId === null && b.startDate <= range.endDate && b.endDate >= range.startDate,
    );

    const insights = generateFinancialInsights({
      periodLabel: label,
      totalExpensePaise: summary.totalExpensePaise,
      averageDailyExpensePaise,
      highestCategory: categoryBreakdown[0] ?? null,
      comparison: expenseComparison,
      budgetStatus: overallBudget?.status ?? null,
    });

    return {
      mode,
      range,
      previousRange,
      summary,
      previousSummary,
      expenseComparison,
      averageDailyExpensePaise,
      categoryBreakdown,
      highestDay: computeHighestSpendingDay(currentTxs),
      dailyTrend,
      monthlyBuckets,
      highestMonth,
      lowestMonth,
      budgetStatus: overallBudget?.status ?? null,
      insights,
    };
  },
};
