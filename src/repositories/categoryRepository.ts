import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import { categories, transactions, type CategoryRow } from '@/db/schema';
import { enqueueOutboxEvent } from '@/repositories/outboxRepository';
import type { TransactionType } from '@/types/domain';
import { generateUUID } from '@/utils/uuid';

export interface CreateCategoryInput {
  userId: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
}

export interface UpdateCategoryInput {
  id: string;
  name: string;
  icon: string;
  color: string;
  isActive?: boolean;
}

export const categoryRepository = {
  async list(options?: {
    userId?: string;
    type?: TransactionType;
    activeOnly?: boolean;
  }): Promise<CategoryRow[]> {
    const conditions = [isNull(categories.deletedAt)];
    if (options?.userId) {
      conditions.push(eq(categories.userId, options.userId));
    }
    if (options?.type) {
      conditions.push(eq(categories.type, options.type));
    }
    if (options?.activeOnly) {
      conditions.push(eq(categories.isActive, true));
    }

    return db
      .select()
      .from(categories)
      .where(and(...conditions))
      .orderBy(asc(categories.name));
  },

  async getById(id: string): Promise<CategoryRow | null> {
    const rows = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)));
    return rows[0] ?? null;
  },

  async countTransactions(categoryId: string): Promise<number> {
    const rows = await db
      .select({ count: sql<number>`count(*)` })
      .from(transactions)
      .where(and(eq(transactions.categoryId, categoryId), isNull(transactions.deletedAt)));
    return Number(rows[0]?.count ?? 0);
  },

  async create(input: CreateCategoryInput): Promise<CategoryRow> {
    const now = new Date().toISOString();
    const record: CategoryRow = {
      id: generateUUID(),
      userId: input.userId,
      name: input.name.trim(),
      type: input.type,
      icon: input.icon,
      color: input.color,
      isDefault: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
      syncStatus: 'PENDING',
    };

    await db.insert(categories).values(record);
    await enqueueOutboxEvent({
      entityType: 'categories',
      entityId: record.id,
      operation: 'UPSERT',
      payload: record,
      version: record.version,
    });

    return record;
  },

  async update(input: UpdateCategoryInput): Promise<CategoryRow | null> {
    const existing = await this.getById(input.id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const nextVersion = existing.version + 1;
    const updated: CategoryRow = {
      ...existing,
      name: input.name.trim(),
      icon: input.icon,
      color: input.color,
      isActive: input.isActive ?? existing.isActive,
      updatedAt: now,
      version: nextVersion,
      syncStatus: 'PENDING',
    };

    await db
      .update(categories)
      .set({
        name: updated.name,
        icon: updated.icon,
        color: updated.color,
        isActive: updated.isActive,
        updatedAt: updated.updatedAt,
        version: updated.version,
        syncStatus: updated.syncStatus,
      })
      .where(eq(categories.id, input.id));

    await enqueueOutboxEvent({
      entityType: 'categories',
      entityId: updated.id,
      operation: 'UPSERT',
      payload: updated,
      version: updated.version,
    });

    return updated;
  },

  async setActive(id: string, isActive: boolean): Promise<CategoryRow | null> {
    const existing = await this.getById(id);
    if (!existing) return null;
    return this.update({
      id,
      name: existing.name,
      icon: existing.icon,
      color: existing.color,
      isActive,
    });
  },

  async softDelete(id: string): Promise<boolean> {
    const existing = await this.getById(id);
    if (!existing) return false;

    const now = new Date().toISOString();
    const nextVersion = existing.version + 1;

    await db
      .update(categories)
      .set({
        deletedAt: now,
        isActive: false,
        updatedAt: now,
        version: nextVersion,
        syncStatus: 'PENDING',
      })
      .where(eq(categories.id, id));

    await enqueueOutboxEvent({
      entityType: 'categories',
      entityId: id,
      operation: 'DELETE',
      payload: { ...existing, deletedAt: now, isActive: false, updatedAt: now, version: nextVersion },
      version: nextVersion,
    });

    return true;
  },

  async reassignAndSoftDelete(sourceCategoryId: string, targetCategoryId: string): Promise<number> {
    const now = new Date().toISOString();
    const affected = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.categoryId, sourceCategoryId), isNull(transactions.deletedAt)));

    for (const tx of affected) {
      const nextVersion = tx.version + 1;
      await db
        .update(transactions)
        .set({
          categoryId: targetCategoryId,
          updatedAt: now,
          version: nextVersion,
          syncStatus: 'PENDING',
        })
        .where(eq(transactions.id, tx.id));

      await enqueueOutboxEvent({
        entityType: 'transactions',
        entityId: tx.id,
        operation: 'UPSERT',
        payload: {
          ...tx,
          categoryId: targetCategoryId,
          updatedAt: now,
          version: nextVersion,
          syncStatus: 'PENDING',
        },
        version: nextVersion,
      });
    }

    await this.softDelete(sourceCategoryId);
    return affected.length;
  },
};
