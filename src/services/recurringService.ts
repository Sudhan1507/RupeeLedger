import {
  recurringRepository,
  type RecurringWithCategory,
  type UpsertRecurringInput,
} from '@/repositories/recurringRepository';
import { transactionRepository } from '@/repositories/transactionRepository';
import type { PaymentMethod, RecurrenceFrequency, TransactionType } from '@/types/domain';
import { getTodayIST } from '@/utils/date';
import { computeNextOccurrence } from '@/utils/insights';

export const recurringService = {
  async list(userId: string): Promise<RecurringWithCategory[]> {
    return recurringRepository.list(userId);
  },

  async listDue(userId: string, asOfDate: string = getTodayIST()): Promise<RecurringWithCategory[]> {
    return recurringRepository.listDue(userId, asOfDate);
  },

  async save(input: UpsertRecurringInput) {
    return recurringRepository.upsert(input);
  },

  async toggleActive(item: RecurringWithCategory) {
    return recurringRepository.upsert({
      id: item.id,
      userId: item.userId,
      type: item.type as TransactionType,
      amountPaise: item.amountPaise,
      categoryId: item.categoryId,
      description: item.description,
      paymentMethod: (item.paymentMethod as PaymentMethod | null) ?? null,
      notes: item.notes,
      frequency: item.frequency as RecurrenceFrequency,
      interval: item.interval,
      startDate: item.startDate,
      nextOccurrence: item.nextOccurrence,
      endDate: item.endDate,
      isActive: !item.isActive,
    });
  },

  async remove(id: string) {
    return recurringRepository.softDelete(id);
  },

  /**
   * Safely posts a single due occurrence as a real transaction and advances nextOccurrence
   * so duplicates cannot occur. Deactivates the schedule if past endDate.
   */
  async postDueOccurrence(item: RecurringWithCategory, deviceId: string): Promise<string> {
    const tx = await transactionRepository.create({
      userId: item.userId,
      deviceId,
      type: item.type as TransactionType,
      amountPaise: item.amountPaise,
      categoryId: item.categoryId,
      transactionDate: item.nextOccurrence,
      paymentMethod: (item.paymentMethod as PaymentMethod | null) ?? null,
      description: item.description,
      notes: item.notes ? `${item.notes} (Recurring)` : 'Posted from recurring schedule',
    });

    const nextDate = computeNextOccurrence(
      item.nextOccurrence,
      item.frequency as RecurrenceFrequency,
      item.interval,
    );
    const shouldStayActive = !item.endDate || nextDate <= item.endDate;

    await recurringRepository.upsert({
      id: item.id,
      userId: item.userId,
      type: item.type as TransactionType,
      amountPaise: item.amountPaise,
      categoryId: item.categoryId,
      description: item.description,
      paymentMethod: (item.paymentMethod as PaymentMethod | null) ?? null,
      notes: item.notes,
      frequency: item.frequency as RecurrenceFrequency,
      interval: item.interval,
      startDate: item.startDate,
      nextOccurrence: nextDate,
      endDate: item.endDate,
      isActive: shouldStayActive,
    });

    return tx.id;
  },
};
