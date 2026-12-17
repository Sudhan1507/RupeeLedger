import { and, asc, desc, eq, gte, inArray, isNull, lte } from 'drizzle-orm';

import { db } from '@/db/client';
import { categories, transactions, type TransactionRow } from '@/db/schema';
import { enqueueOutboxEvent } from '@/repositories/outboxRepository';
import type { PaymentMethod, TransactionType } from '@/types/domain';
import { generateUUID } from '@/utils/uuid';

export type TransactionSort = 'DATE_DESC' | 'DATE_ASC' | 'AMOUNT_DESC' | 'AMOUNT_ASC';

export interface TransactionFilter {
  userId?: string;
  startDate?: string;
  endDate?: string;
  type?: TransactionType;
  categoryId?: string;
  paymentMethod?: PaymentMethod;
  minAmountPaise?: number;
  maxAmountPaise?: number;
  search?: string;
  sort?: TransactionSort;
  limit?: number;
}

export interface TransactionWithCategory extends TransactionRow {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
}

export interface CreateTransactionInput {
  userId: string;
  deviceId: string;
  type: TransactionType;
  amountPaise: number;
  categoryId: string;
  transactionDate: string;
  transactionTime?: string | null;
  paymentMethod?: PaymentMethod | null;
  description?: string | null;
  notes?: string | null;
}

export interface UpdateTransactionInput {
  id: string;
  type: TransactionType;
  amountPaise: number;
  categoryId: string;
  transactionDate: string;
  transactionTime?: string | null;
  paymentMethod?: PaymentMethod | null;
  description?: string | null;
  notes?: string | null;
}

export const transactionRepository = {
  async list(filter: TransactionFilter = {}): Promise<TransactionWithCategory[]> {
    const conditions = [isNull(transactions.deletedAt)];

    if (filter.userId) {
      conditions.push(eq(transactions.userId, filter.userId));
    }
    if (filter.startDate) {
      conditions.push(gte(transactions.transactionDate, filter.startDate));
    }
    if (filter.endDate) {
      conditions.push(lte(transactions.transactionDate, filter.endDate));
    }
    if (filter.type) {
      conditions.push(eq(transactions.type, filter.type));
    }
    if (filter.categoryId) {
      conditions.push(eq(transactions.categoryId, filter.categoryId));
    }
    if (filter.paymentMethod) {
      conditions.push(eq(transactions.paymentMethod, filter.paymentMethod));
    }
    if (typeof filter.minAmountPaise === 'number') {
      conditions.push(gte(transactions.amountPaise, filter.minAmountPaise));
    }
    if (typeof filter.maxAmountPaise === 'number') {
      conditions.push(lte(transactions.amountPaise, filter.maxAmountPaise));
    }

    const sort = filter.sort ?? 'DATE_DESC';
    const orderByClauses =
      sort === 'DATE_ASC'
        ? [asc(transactions.transactionDate), asc(transactions.createdAt)]
        : sort === 'AMOUNT_DESC'
          ? [desc(transactions.amountPaise), desc(transactions.transactionDate)]
          : sort === 'AMOUNT_ASC'
            ? [asc(transactions.amountPaise), desc(transactions.transactionDate)]
            : [desc(transactions.transactionDate), desc(transactions.createdAt)];

    const rows = await db
      .select({
        id: transactions.id,
        userId: transactions.userId,
        type: transactions.type,
        amountPaise: transactions.amountPaise,
        categoryId: transactions.categoryId,
        description: transactions.description,
        paymentMethod: transactions.paymentMethod,
        transactionDate: transactions.transactionDate,
        transactionTime: transactions.transactionTime,
        notes: transactions.notes,
        createdAt: transactions.createdAt,
        updatedAt: transactions.updatedAt,
        deletedAt: transactions.deletedAt,
        version: transactions.version,
        deviceId: transactions.deviceId,
        syncStatus: transactions.syncStatus,
        categoryName: categories.name,
        categoryIcon: categories.icon,
        categoryColor: categories.color,
      })
      .from(transactions)
      .innerJoin(categories, eq(transactions.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(...orderByClauses);

    let result = rows;
    if (filter.search && filter.search.trim().length > 0) {
      const q = filter.search.trim().toLowerCase();
      result = result.filter(
        (tx) =>
          (tx.description?.toLowerCase().includes(q) ?? false) ||
          (tx.notes?.toLowerCase().includes(q) ?? false) ||
          tx.categoryName.toLowerCase().includes(q) ||
          (tx.paymentMethod?.toLowerCase().includes(q) ?? false),
      );
    }

    if (filter.limit && filter.limit > 0) {
      return result.slice(0, filter.limit);
    }
    return result;
  },

  async getById(id: string): Promise<TransactionRow | null> {
    const rows = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), isNull(transactions.deletedAt)));
    return rows[0] ?? null;
  },

  async create(input: CreateTransactionInput): Promise<TransactionRow> {
    const now = new Date().toISOString();
    const record: TransactionRow = {
      id: generateUUID(),
      userId: input.userId,
      type: input.type,
      amountPaise: input.amountPaise,
      categoryId: input.categoryId,
      description: input.description?.trim() || null,
      paymentMethod: input.paymentMethod ?? null,
      transactionDate: input.transactionDate,
      transactionTime: input.transactionTime ?? null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
      deviceId: input.deviceId,
      syncStatus: 'PENDING',
    };

    await db.insert(transactions).values(record);
    await enqueueOutboxEvent({
      entityType: 'transactions',
      entityId: record.id,
      operation: 'UPSERT',
      payload: record,
      version: record.version,
    });

    return record;
  },

  async update(input: UpdateTransactionInput): Promise<TransactionRow | null> {
    const existing = await this.getById(input.id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const nextVersion = existing.version + 1;
    const updated: TransactionRow = {
      ...existing,
      type: input.type,
      amountPaise: input.amountPaise,
      categoryId: input.categoryId,
      description: input.description?.trim() || null,
      paymentMethod: input.paymentMethod ?? null,
      transactionDate: input.transactionDate,
      transactionTime: input.transactionTime ?? null,
      notes: input.notes?.trim() || null,
      updatedAt: now,
      version: nextVersion,
      syncStatus: 'PENDING',
    };

    await db
      .update(transactions)
      .set({
        type: updated.type,
        amountPaise: updated.amountPaise,
        categoryId: updated.categoryId,
        description: updated.description,
        paymentMethod: updated.paymentMethod,
        transactionDate: updated.transactionDate,
        transactionTime: updated.transactionTime,
        notes: updated.notes,
        updatedAt: updated.updatedAt,
        version: updated.version,
        syncStatus: updated.syncStatus,
      })
      .where(eq(transactions.id, input.id));

    await enqueueOutboxEvent({
      entityType: 'transactions',
      entityId: updated.id,
      operation: 'UPSERT',
      payload: updated,
      version: updated.version,
    });

    return updated;
  },

  async softDelete(id: string): Promise<boolean> {
    const existing = await this.getById(id);
    if (!existing) return false;

    const now = new Date().toISOString();
    const nextVersion = existing.version + 1;

    await db
      .update(transactions)
      .set({
        deletedAt: now,
        updatedAt: now,
        version: nextVersion,
        syncStatus: 'PENDING',
      })
      .where(eq(transactions.id, id));

    await enqueueOutboxEvent({
      entityType: 'transactions',
      entityId: id,
      operation: 'DELETE',
      payload: { ...existing, deletedAt: now, updatedAt: now, version: nextVersion },
      version: nextVersion,
    });

    return true;
  },

  async bulkSoftDelete(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;

    const rows = await db
      .select()
      .from(transactions)
      .where(and(inArray(transactions.id, ids), isNull(transactions.deletedAt)));

    const now = new Date().toISOString();
    for (const row of rows) {
      const nextVersion = row.version + 1;
      await db
        .update(transactions)
        .set({
          deletedAt: now,
          updatedAt: now,
          version: nextVersion,
          syncStatus: 'PENDING',
        })
        .where(eq(transactions.id, row.id));

      await enqueueOutboxEvent({
        entityType: 'transactions',
        entityId: row.id,
        operation: 'DELETE',
        payload: { ...row, deletedAt: now, updatedAt: now, version: nextVersion },
        version: nextVersion,
      });
    }

    return rows.length;
  },
};
