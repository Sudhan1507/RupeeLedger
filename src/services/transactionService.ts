import type { TransactionRow } from '@/db/schema';
import {
  transactionRepository,
  type TransactionFilter,
  type TransactionWithCategory,
} from '@/repositories/transactionRepository';
import { rupeesToPaise } from '@/utils/currency';
import { getTodayIST } from '@/utils/date';
import { transactionFormSchema, type TransactionFormValues } from '@/validation/transaction';

export { summarizeTransactions, type FinancialSummary } from '@/utils/finance';

/**
 * Shared service for both Quick Entry and Detailed Entry modes.
 */
export const transactionService = {
  async list(filter?: TransactionFilter): Promise<TransactionWithCategory[]> {
    return transactionRepository.list(filter);
  },

  async create(
    userId: string,
    deviceId: string,
    values: TransactionFormValues,
  ): Promise<TransactionRow> {
    const parsed = transactionFormSchema.parse(values);
    const amountPaise = rupeesToPaise(parsed.amount);

    return transactionRepository.create({
      userId,
      deviceId,
      type: parsed.type,
      amountPaise,
      categoryId: parsed.categoryId,
      transactionDate: parsed.transactionDate,
      transactionTime: parsed.transactionTime || null,
      paymentMethod: parsed.paymentMethod ?? null,
      description: parsed.description || null,
      notes: parsed.notes || null,
    });
  },

  async update(id: string, values: TransactionFormValues): Promise<TransactionRow> {
    const parsed = transactionFormSchema.parse(values);
    const amountPaise = rupeesToPaise(parsed.amount);

    const updated = await transactionRepository.update({
      id,
      type: parsed.type,
      amountPaise,
      categoryId: parsed.categoryId,
      transactionDate: parsed.transactionDate,
      transactionTime: parsed.transactionTime || null,
      paymentMethod: parsed.paymentMethod ?? null,
      description: parsed.description || null,
      notes: parsed.notes || null,
    });

    if (!updated) {
      throw new Error('Transaction not found.');
    }
    return updated;
  },

  async duplicate(
    userId: string,
    deviceId: string,
    source: TransactionRow,
  ): Promise<TransactionRow> {
    return transactionRepository.create({
      userId,
      deviceId,
      type: source.type as 'INCOME' | 'EXPENSE',
      amountPaise: source.amountPaise,
      categoryId: source.categoryId,
      transactionDate: getTodayIST(),
      transactionTime: source.transactionTime,
      paymentMethod: source.paymentMethod as TransactionFormValues['paymentMethod'],
      description: source.description,
      notes: source.notes,
    });
  },

  async delete(id: string): Promise<boolean> {
    return transactionRepository.softDelete(id);
  },

  async bulkDelete(ids: string[]): Promise<number> {
    return transactionRepository.bulkSoftDelete(ids);
  },
};
