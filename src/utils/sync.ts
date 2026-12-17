/**
 * Pure synchronization & conflict-detection helpers.
 * Zero network or SQLite runtime dependencies so they are strictly unit-testable.
 */

export type SyncStateLabel = 'SYNCED' | 'PENDING' | 'FAILED' | 'OFFLINE' | 'SYNCING';

export interface VersionedRecord {
  id: string;
  version: number;
  updatedAt: string;
  deletedAt?: string | null;
}

export type ConflictCheckResult = 'APPLY_REMOTE' | 'KEEP_LOCAL' | 'CONFLICT';

/**
 * Determines how to reconcile a pulled remote record against a local record.
 * Financial records with diverged versions are NEVER silently overwritten.
 */
export function evaluateSyncConflict(params: {
  localVersion: number | null;
  localHasPendingChanges: boolean;
  remoteVersion: number;
}): ConflictCheckResult {
  if (params.localVersion === null) {
    return 'APPLY_REMOTE';
  }
  if (params.localHasPendingChanges && params.remoteVersion !== params.localVersion) {
    return 'CONFLICT';
  }
  if (params.remoteVersion > params.localVersion) {
    return 'APPLY_REMOTE';
  }
  return 'KEEP_LOCAL';
}

/**
 * Computes exponential backoff delay (ms) capped at 5 minutes.
 */
export function computeRetryBackoffMs(retryCount: number): number {
  const baseMs = 2000;
  const maxMs = 5 * 60 * 1000;
  return Math.min(baseMs * Math.pow(2, Math.max(0, retryCount)), maxMs);
}

/**
 * Maps local camelCase transaction row to Supabase snake_case payload.
 */
export function transactionToRemotePayload(local: Record<string, unknown>, userId: string) {
  return {
    id: local.id,
    user_id: userId,
    type: local.type,
    amount_paise: local.amountPaise ?? local.amount_paise,
    category_id: local.categoryId ?? local.category_id,
    description: local.description ?? null,
    payment_method: local.paymentMethod ?? local.payment_method ?? null,
    transaction_date: local.transactionDate ?? local.transaction_date,
    transaction_time: local.transactionTime ?? local.transaction_time ?? null,
    notes: local.notes ?? null,
    created_at: local.createdAt ?? local.created_at,
    updated_at: local.updatedAt ?? local.updated_at,
    deleted_at: local.deletedAt ?? local.deleted_at ?? null,
    version: local.version ?? 1,
    device_id: local.deviceId ?? local.device_id,
  };
}
