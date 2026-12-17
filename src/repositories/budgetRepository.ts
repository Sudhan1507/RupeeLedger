import { and, desc, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { budgets, categories, type BudgetRow } from '@/db/schema';
import { enqueueOutboxEvent } from '@/repositories/outboxRepository';
import type { BudgetPeriod } from '@/types/domain';
import { generateUUID } from '@/utils/uuid';

export interface BudgetWithCategory extends BudgetRow {
  categoryName: string | null;
  categoryColor: string | null;
  categoryIcon: string | null;
}

export interface UpsertBudgetInput {
  id?: string;
  userId: string;
  categoryId: string | null;
  amountPaise: number;
  period: BudgetPeriod;
  startDate: string;
  endDate: string;
  warningThresholds?: number[];
}

export const budgetRepository = {
  async list(userId: string): Promise<BudgetWithCategory[]> {
    const rows = await db
      .select({
        id: budgets.id,
        userId: budgets.userId,
        categoryId: budgets.categoryId,
        amountPaise: budgets.amountPaise,
        period: budgets.period,
        startDate: budgets.startDate,
        endDate: budgets.endDate,
        warningThresholds: budgets.warningThresholds,
        createdAt: budgets.createdAt,
        updatedAt: budgets.updatedAt,
        deletedAt: budgets.deletedAt,
        version: budgets.version,
        syncStatus: budgets.syncStatus,
        categoryName: categories.name,
        categoryColor: categories.color,
        categoryIcon: categories.icon,
      })
      .from(budgets)
      .leftJoin(categories, eq(budgets.categoryId, categories.id))
      .where(and(eq(budgets.userId, userId), isNull(budgets.deletedAt)))
      .orderBy(desc(budgets.startDate));

    return rows;
  },

  async upsert(input: UpsertBudgetInput): Promise<BudgetRow> {
    const now = new Date().toISOString();
    const thresholdsJson = JSON.stringify(input.warningThresholds ?? [75, 90, 100]);

    if (input.id) {
      const existingRows = await db
        .select()
        .from(budgets)
        .where(and(eq(budgets.id, input.id), isNull(budgets.deletedAt)));
      const existing = existingRows[0];
      if (existing) {
        const nextVersion = existing.version + 1;
        const updated: BudgetRow = {
          ...existing,
          categoryId: input.categoryId,
          amountPaise: input.amountPaise,
          period: input.period,
          startDate: input.startDate,
          endDate: input.endDate,
          warningThresholds: thresholdsJson,
          updatedAt: now,
          version: nextVersion,
          syncStatus: 'PENDING',
        };
        await db
          .update(budgets)
          .set({
            categoryId: updated.categoryId,
            amountPaise: updated.amountPaise,
            period: updated.period,
            startDate: updated.startDate,
            endDate: updated.endDate,
            warningThresholds: updated.warningThresholds,
            updatedAt: updated.updatedAt,
            version: updated.version,
            syncStatus: updated.syncStatus,
          })
          .where(eq(budgets.id, input.id));

        await enqueueOutboxEvent({
          entityType: 'budgets',
          entityId: updated.id,
          operation: 'UPSERT',
          payload: updated,
          version: updated.version,
        });
        return updated;
      }
    }

    const record: BudgetRow = {
      id: generateUUID(),
      userId: input.userId,
      categoryId: input.categoryId,
      amountPaise: input.amountPaise,
      period: input.period,
      startDate: input.startDate,
      endDate: input.endDate,
      warningThresholds: thresholdsJson,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
      syncStatus: 'PENDING',
    };

    await db.insert(budgets).values(record);
    await enqueueOutboxEvent({
      entityType: 'budgets',
      entityId: record.id,
      operation: 'UPSERT',
      payload: record,
      version: record.version,
    });
    return record;
  },

  async softDelete(id: string): Promise<boolean> {
    const existingRows = await db
      .select()
      .from(budgets)
      .where(and(eq(budgets.id, id), isNull(budgets.deletedAt)));
    const existing = existingRows[0];
    if (!existing) return false;

    const now = new Date().toISOString();
    const nextVersion = existing.version + 1;
    await db
      .update(budgets)
      .set({
        deletedAt: now,
        updatedAt: now,
        version: nextVersion,
        syncStatus: 'PENDING',
      })
      .where(eq(budgets.id, id));

    await enqueueOutboxEvent({
      entityType: 'budgets',
      entityId: id,
      operation: 'DELETE',
      payload: { ...existing, deletedAt: now, updatedAt: now, version: nextVersion },
      version: nextVersion,
    });
    return true;
  },
};
