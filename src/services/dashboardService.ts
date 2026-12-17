import { and, eq, isNull, lte, gte } from 'drizzle-orm';

import { db } from '@/db/client';
import { budgets } from '@/db/schema';
import {
  transactionRepository,
  type TransactionWithCategory,
} from '@/repositories/transactionRepository';
import type { DateRange } from '@/types/domain';
import {
  computeAverageDailyExpense,
  computeBudgetStatus,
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
import { resolveDateRangePreset } from '@/utils/date';
import type { FinancialSummary } from '@/utils/finance';

export interface DashboardData {
  summary: FinancialSummary;
  averageDailyExpensePaise: number;
  categoryBreakdown: CategoryBreakdownItem[];
  highestCategory: CategoryBreakdownItem | null;
  highestDay: HighestDayInfo | null;
  weeklyTrend: DailyTrendPoint[];
  monthComparison: ComparisonMetric;
  currentMonthExpensePaise: number;
  budgetStatus: BudgetStatusInfo | null;
  recentTransactions: TransactionWithCategory[];
}

export const dashboardService = {
  async loadDashboard(userId: string, range: DateRange): Promise<DashboardData> {
    const thisMonth = resolveDateRangePreset('THIS_MONTH');
    const lastMonth = resolveDateRangePreset('LAST_MONTH');
    const thisWeek = resolveDateRangePreset('THIS_WEEK');

    const [periodTxs, thisMonthTxs, lastMonthTxs, thisWeekTxs, overallBudgetRows] =
      await Promise.all([
        transactionRepository.list({
          userId,
          startDate: range.startDate,
          endDate: range.endDate,
          sort: 'DATE_DESC',
        }),
        transactionRepository.list({
          userId,
          startDate: thisMonth.startDate,
          endDate: thisMonth.endDate,
        }),
        transactionRepository.list({
          userId,
          startDate: lastMonth.startDate,
          endDate: lastMonth.endDate,
        }),
        transactionRepository.list({
          userId,
          startDate: thisWeek.startDate,
          endDate: thisWeek.endDate,
        }),
        db
          .select()
          .from(budgets)
          .where(
            and(
              eq(budgets.userId, userId),
              isNull(budgets.categoryId),
              isNull(budgets.deletedAt),
              lte(budgets.startDate, thisMonth.endDate),
              gte(budgets.endDate, thisMonth.startDate),
            ),
          ),
      ]);

    const summary = summarizeTransactions(periodTxs);
    const thisMonthSummary = summarizeTransactions(thisMonthTxs);
    const lastMonthSummary = summarizeTransactions(lastMonthTxs);
    const categoryBreakdown = computeCategoryBreakdown(periodTxs, 'EXPENSE');

    const overallBudget = overallBudgetRows[0] ?? null;
    const budgetStatus = overallBudget
      ? computeBudgetStatus(thisMonthSummary.totalExpensePaise, overallBudget.amountPaise)
      : null;

    return {
      summary,
      averageDailyExpensePaise: computeAverageDailyExpense(
        summary.totalExpensePaise,
        range.startDate,
        range.endDate,
      ),
      categoryBreakdown,
      highestCategory: categoryBreakdown[0] ?? null,
      highestDay: computeHighestSpendingDay(periodTxs),
      weeklyTrend: computeDailyTrend(thisWeekTxs, thisWeek.startDate, thisWeek.endDate),
      monthComparison: computeComparison(
        thisMonthSummary.totalExpensePaise,
        lastMonthSummary.totalExpensePaise,
      ),
      currentMonthExpensePaise: thisMonthSummary.totalExpensePaise,
      budgetStatus,
      recentTransactions: periodTxs.slice(0, 5),
    };
  },
};
