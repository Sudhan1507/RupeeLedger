import {
  budgetRepository,
  type BudgetWithCategory,
  type UpsertBudgetInput,
} from '@/repositories/budgetRepository';
import { transactionRepository } from '@/repositories/transactionRepository';
import { computeBudgetStatus, type BudgetStatusInfo } from '@/utils/analytics';

export interface BudgetWithProgress extends BudgetWithCategory {
  status: BudgetStatusInfo;
  thresholds: number[];
}

function parseThresholds(raw: string): number[] {
  try {
    const arr: unknown = JSON.parse(raw);
    if (Array.isArray(arr)) {
      return arr.filter((n): n is number => typeof n === 'number' && n > 0 && n <= 200);
    }
  } catch {
    // Fallback below
  }
  return [75, 90, 100];
}

export const budgetService = {
  async listWithProgress(userId: string): Promise<BudgetWithProgress[]> {
    const budgetsList = await budgetRepository.list(userId);
    const results: BudgetWithProgress[] = [];

    for (const b of budgetsList) {
      const txs = await transactionRepository.list({
        userId,
        type: 'EXPENSE',
        categoryId: b.categoryId ?? undefined,
        startDate: b.startDate,
        endDate: b.endDate,
      });
      const spentPaise = txs.reduce((acc, tx) => acc + tx.amountPaise, 0);
      results.push({
        ...b,
        status: computeBudgetStatus(spentPaise, b.amountPaise),
        thresholds: parseThresholds(b.warningThresholds),
      });
    }

    return results;
  },

  async save(input: UpsertBudgetInput) {
    return budgetRepository.upsert(input);
  },

  async remove(id: string) {
    return budgetRepository.softDelete(id);
  },
};
