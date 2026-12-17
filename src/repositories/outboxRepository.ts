import { db } from '@/db/client';
import { syncOutbox } from '@/db/schema';
import { generateUUID } from '@/utils/uuid';

export type SyncEntityType =
  | 'profiles'
  | 'categories'
  | 'transactions'
  | 'budgets'
  | 'recurring_transactions';

export type SyncOperation = 'UPSERT' | 'DELETE';

export interface EnqueueOutboxParams {
  entityType: SyncEntityType;
  entityId: string;
  operation: SyncOperation;
  payload: Record<string, unknown>;
  version: number;
}

/**
 * Queues a durable, idempotent synchronization event in sync_outbox.
 */
export async function enqueueOutboxEvent(params: EnqueueOutboxParams): Promise<void> {
  const now = new Date().toISOString();
  const idempotencyKey = `${params.entityType}:${params.entityId}:v${params.version}:${params.operation}`;

  await db
    .insert(syncOutbox)
    .values({
      id: generateUUID(),
      entityType: params.entityType,
      entityId: params.entityId,
      operation: params.operation,
      payload: JSON.stringify(params.payload),
      idempotencyKey,
      retryCount: 0,
      maxRetries: 5,
      status: 'PENDING',
      lastError: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();
}
