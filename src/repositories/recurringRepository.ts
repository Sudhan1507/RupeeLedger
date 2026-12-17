import { and, asc, eq, isNull, lte } from 'drizzle-orm';

import { db } from '@/db/client';
import {
  categories,
  recurringTransactions,
  type RecurringTransactionRow,
} from '@/db/schema';
import { enqueueOutboxEvent } from '@/repositories/outboxRepository';
import type { PaymentMethod, RecurrenceFrequency, TransactionType } from '@/types/domain';
import { generateUUID } from '@/utils/uuid';

export interface RecurringWithCategory extends RecurringTransactionRow {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
}

export interface UpsertRecurringInput {
  id?: string;
  userId: string;
  type: TransactionType;
  amountPaise: number;
  categoryId: string;
  description: string;
  paymentMethod?: PaymentMethod | null;
  notes?: string | null;
  frequency: RecurrenceFrequency;
  interval: number;
  startDate: string;
  nextOccurrence: string;
  endDate?: string | null;
  isActive?: boolean;
}

export const recurringRepository = {
  async list(userId: string): Promise<RecurringWithCategory[]> {
    return db
      .select({
        id: recurringTransactions.id,
        userId: recurringTransactions.userId,
        type: recurringTransactions.type,
        amountPaise: recurringTransactions.amountPaise,
        categoryId: recurringTransactions.categoryId,
        description: recurringTransactions.description,
        paymentMethod: recurringTransactions.paymentMethod,
        notes: recurringTransactions.notes,
        frequency: recurringTransactions.frequency,
        interval: recurringTransactions.interval,
        startDate: recurringTransactions.startDate,
        nextOccurrence: recurringTransactions.nextOccurrence,
        endDate: recurringTransactions.endDate,
        isActive: recurringTransactions.isActive,
        createdAt: recurringTransactions.createdAt,
        updatedAt: recurringTransactions.updatedAt,
        deletedAt: recurringTransactions.deletedAt,
        version: recurringTransactions.version,
        syncStatus: recurringTransactions.syncStatus,
        categoryName: categories.name,
        categoryIcon: categories.icon,
        categoryColor: categories.color,
      })
      .from(recurringTransactions)
      .innerJoin(categories, eq(recurringTransactions.categoryId, categories.id))
      .where(and(eq(recurringTransactions.userId, userId), isNull(recurringTransactions.deletedAt)))
      .orderBy(asc(recurringTransactions.nextOccurrence));
  },

  async listDue(userId: string, asOfDate: string): Promise<RecurringWithCategory[]> {
    return db
      .select({
        id: recurringTransactions.id,
        userId: recurringTransactions.userId,
        type: recurringTransactions.type,
        amountPaise: recurringTransactions.amountPaise,
        categoryId: recurringTransactions.categoryId,
        description: recurringTransactions.description,
        paymentMethod: recurringTransactions.paymentMethod,
        notes: recurringTransactions.notes,
        frequency: recurringTransactions.frequency,
        interval: recurringTransactions.interval,
        startDate: recurringTransactions.startDate,
        nextOccurrence: recurringTransactions.nextOccurrence,
        endDate: recurringTransactions.endDate,
        isActive: recurringTransactions.isActive,
        createdAt: recurringTransactions.createdAt,
        updatedAt: recurringTransactions.updatedAt,
        deletedAt: recurringTransactions.deletedAt,
        version: recurringTransactions.version,
        syncStatus: recurringTransactions.syncStatus,
        categoryName: categories.name,
        categoryIcon: categories.icon,
        categoryColor: categories.color,
      })
      .from(recurringTransactions)
      .innerJoin(categories, eq(recurringTransactions.categoryId, categories.id))
      .where(
        and(
          eq(recurringTransactions.userId, userId),
          eq(recurringTransactions.isActive, true),
          isNull(recurringTransactions.deletedAt),
          lte(recurringTransactions.nextOccurrence, asOfDate),
        ),
      )
      .orderBy(asc(recurringTransactions.nextOccurrence));
  },

  async upsert(input: UpsertRecurringInput): Promise<RecurringTransactionRow> {
    const now = new Date().toISOString();

    if (input.id) {
      const rows = await db
        .select()
        .from(recurringTransactions)
        .where(and(eq(recurringTransactions.id, input.id), isNull(recurringTransactions.deletedAt)));
      const existing = rows[0];
      if (existing) {
        const nextVersion = existing.version + 1;
        const updated: RecurringTransactionRow = {
          ...existing,
          type: input.type,
          amountPaise: input.amountPaise,
          categoryId: input.categoryId,
          description: input.description.trim(),
          paymentMethod: input.paymentMethod ?? null,
          notes: input.notes?.trim() || null,
          frequency: input.frequency,
          interval: Math.max(1, input.interval),
          startDate: input.startDate,
          nextOccurrence: input.nextOccurrence,
          endDate: input.endDate ?? null,
          isActive: input.isActive ?? existing.isActive,
          updatedAt: now,
          version: nextVersion,
          syncStatus: 'PENDING',
        };
        await db
          .update(recurringTransactions)
          .set({
            type: updated.type,
            amountPaise: updated.amountPaise,
            categoryId: updated.categoryId,
            description: updated.description,
            paymentMethod: updated.paymentMethod,
            notes: updated.notes,
            frequency: updated.frequency,
            interval: updated.interval,
            startDate: updated.startDate,
            nextOccurrence: updated.nextOccurrence,
            endDate: updated.endDate,
            isActive: updated.isActive,
            updatedAt: updated.updatedAt,
            version: updated.version,
            syncStatus: updated.syncStatus,
          })
          .where(eq(recurringTransactions.id, input.id));

        await enqueueOutboxEvent({
          entityType: 'recurring_transactions',
          entityId: updated.id,
          operation: 'UPSERT',
          payload: updated,
          version: updated.version,
        });
        return updated;
      }
    }

    const record: RecurringTransactionRow = {
      id: generateUUID(),
      userId: input.userId,
      type: input.type,
      amountPaise: input.amountPaise,
      categoryId: input.categoryId,
      description: input.description.trim(),
      paymentMethod: input.paymentMethod ?? null,
      notes: input.notes?.trim() || null,
      frequency: input.frequency,
      interval: Math.max(1, input.interval),
      startDate: input.startDate,
      nextOccurrence: input.nextOccurrence,
      endDate: input.endDate ?? null,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
      syncStatus: 'PENDING',
    };

    await db.insert(recurringTransactions).values(record);
    await enqueueOutboxEvent({
      entityType: 'recurring_transactions',
      entityId: record.id,
      operation: 'UPSERT',
      payload: record,
      version: record.version,
    });
    return record;
  },

  async softDelete(id: string): Promise<boolean> {
    const rows = await db
      .select()
      .from(recurringTransactions)
      .where(and(eq(recurringTransactions.id, id), isNull(recurringTransactions.deletedAt)));
    const existing = rows[0];
    if (!existing) return false;

    const now = new Date().toISOString();
    const nextVersion = existing.version + 1;
    await db
      .update(recurringTransactions)
      .set({
        deletedAt: now,
        isActive: false,
        updatedAt: now,
        version: nextVersion,
        syncStatus: 'PENDING',
      })
      .where(eq(recurringTransactions.id, id));

    await enqueueOutboxEvent({
      entityType: 'recurring_transactions',
      entityId: id,
      operation: 'DELETE',
      payload: { ...existing, deletedAt: now, isActive: false, updatedAt: now, version: nextVersion },
      version: nextVersion,
    });
    return true;
  },
};
