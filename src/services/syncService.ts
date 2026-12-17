import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import * as Network from 'expo-network';

import { db } from '@/db/client';
import {
  syncConflicts,
  syncMetadata,
  syncOutbox,
  transactions,
  type SyncConflictRow,
} from '@/db/schema';
import { getSupabaseClient } from '@/lib/supabase';
import { useSyncStore } from '@/stores/syncStore';
import { evaluateSyncConflict, transactionToRemotePayload } from '@/utils/sync';
import { generateUUID } from '@/utils/uuid';

export interface SyncRunResult {
  pushed: number;
  pulled: number;
  conflicts: number;
  error: string | null;
}

export const syncService = {
  async refreshStatusCounts(): Promise<void> {
    const [pendingRows, conflictRows, lastSyncRow] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(syncOutbox)
        .where(eq(syncOutbox.status, 'PENDING')),
      db
        .select({ count: sql<number>`count(*)` })
        .from(syncConflicts)
        .where(eq(syncConflicts.resolutionStatus, 'UNRESOLVED')),
      db.select().from(syncMetadata).where(eq(syncMetadata.key, 'last_sync_at')),
    ]);

    const pendingCount = Number(pendingRows[0]?.count ?? 0);
    const conflictCount = Number(conflictRows[0]?.count ?? 0);
    const lastSyncAt = lastSyncRow[0]?.value ?? null;

    useSyncStore.getState().setSyncSnapshot({
      pendingCount,
      conflictCount,
      lastSyncAt,
      status: pendingCount > 0 ? 'PENDING' : useSyncStore.getState().status,
    });
  },

  async runSync(userId: string): Promise<SyncRunResult> {
    const store = useSyncStore.getState();
    const netState = await Network.getNetworkStateAsync();
    if (!netState.isConnected || !netState.isInternetReachable) {
      store.setSyncSnapshot({ status: 'OFFLINE', lastError: 'No internet connection.' });
      return { pushed: 0, pulled: 0, conflicts: 0, error: 'Offline' };
    }

    const client = getSupabaseClient();
    if (!client) {
      store.setSyncSnapshot({
        status: 'OFFLINE',
        lastError: 'Supabase is not configured. Add credentials to .env.',
      });
      return { pushed: 0, pulled: 0, conflicts: 0, error: 'Supabase not configured' };
    }

    const { data: sessionData } = await client.auth.getSession();
    if (!sessionData.session) {
      store.setSyncSnapshot({ status: 'OFFLINE', lastError: 'Sign in to enable cloud sync.' });
      return { pushed: 0, pulled: 0, conflicts: 0, error: 'Not authenticated' };
    }

    store.setSyncSnapshot({ status: 'SYNCING', lastError: null });

    let pushed = 0;
    let pulled = 0;
    let conflicts = 0;

    try {
      // 1. Push pending outbox events idempotently
      const pendingEvents = await db
        .select()
        .from(syncOutbox)
        .where(eq(syncOutbox.status, 'PENDING'))
        .orderBy(asc(syncOutbox.createdAt));

      for (const evt of pendingEvents) {
        if (evt.retryCount >= evt.maxRetries) {
          await db
            .update(syncOutbox)
            .set({ status: 'FAILED', updatedAt: new Date().toISOString() })
            .where(eq(syncOutbox.id, evt.id));
          continue;
        }

        const payload = JSON.parse(evt.payload) as Record<string, unknown>;
        try {
          if (evt.entityType === 'transactions') {
            const remote = transactionToRemotePayload(payload, userId);
            const { error } = await client.from('transactions').upsert(remote, { onConflict: 'id' });
            if (error) throw error;
            await db
              .update(transactions)
              .set({ syncStatus: 'SYNCED' })
              .where(eq(transactions.id, evt.entityId));
          } else if (evt.entityType === 'categories') {
            const { error } = await client.from('categories').upsert(
              {
                id: payload.id,
                user_id: userId,
                name: payload.name,
                type: payload.type,
                icon: payload.icon,
                color: payload.color,
                is_default: Boolean(payload.isDefault ?? payload.is_default),
                is_active: Boolean(payload.isActive ?? payload.is_active),
                updated_at: payload.updatedAt ?? payload.updated_at,
                deleted_at: payload.deletedAt ?? payload.deleted_at ?? null,
                version: payload.version ?? 1,
              },
              { onConflict: 'id' },
            );
            if (error) throw error;
          }

          await db
            .update(syncOutbox)
            .set({ status: 'COMPLETED', updatedAt: new Date().toISOString() })
            .where(eq(syncOutbox.id, evt.id));
          pushed++;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Push failed';
          await db
            .update(syncOutbox)
            .set({
              retryCount: evt.retryCount + 1,
              lastError: message,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(syncOutbox.id, evt.id));
        }
      }

      // 2. Pull remote transactions updated since last cursor
      const cursorRow = (
        await db.select().from(syncMetadata).where(eq(syncMetadata.key, 'last_pull_cursor'))
      )[0];
      const cursor = cursorRow?.value ?? '1970-01-01T00:00:00.000Z';

      const { data: remoteTxs, error: pullError } = await client
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .gt('updated_at', cursor)
        .order('updated_at', { ascending: true });

      if (pullError) throw pullError;

      let latestCursor = cursor;
      for (const r of remoteTxs ?? []) {
        const localRow = (
          await db.select().from(transactions).where(eq(transactions.id, String(r.id)))
        )[0];

        const decision = evaluateSyncConflict({
          localVersion: localRow?.version ?? null,
          localHasPendingChanges: localRow?.syncStatus === 'PENDING',
          remoteVersion: Number(r.version ?? 1),
        });

        if (decision === 'CONFLICT' && localRow) {
          await db.insert(syncConflicts).values({
            id: generateUUID(),
            entityType: 'transactions',
            entityId: localRow.id,
            localPayload: JSON.stringify(localRow),
            remotePayload: JSON.stringify(r),
            localVersion: localRow.version,
            remoteVersion: Number(r.version ?? 1),
            resolutionStatus: 'UNRESOLVED',
            createdAt: new Date().toISOString(),
            resolvedAt: null,
          });
          await db
            .update(transactions)
            .set({ syncStatus: 'CONFLICT' })
            .where(eq(transactions.id, localRow.id));
          conflicts++;
        } else if (decision === 'APPLY_REMOTE') {
          await db
            .insert(transactions)
            .values({
              id: String(r.id),
              userId: String(r.user_id),
              type: String(r.type),
              amountPaise: Number(r.amount_paise),
              categoryId: String(r.category_id),
              description: r.description ? String(r.description) : null,
              paymentMethod: r.payment_method ? String(r.payment_method) : null,
              transactionDate: String(r.transaction_date),
              transactionTime: r.transaction_time ? String(r.transaction_time) : null,
              notes: r.notes ? String(r.notes) : null,
              createdAt: String(r.created_at),
              updatedAt: String(r.updated_at),
              deletedAt: r.deleted_at ? String(r.deleted_at) : null,
              version: Number(r.version ?? 1),
              deviceId: String(r.device_id),
              syncStatus: 'SYNCED',
            })
            .onConflictDoUpdate({
              target: transactions.id,
              set: {
                type: String(r.type),
                amountPaise: Number(r.amount_paise),
                categoryId: String(r.category_id),
                description: r.description ? String(r.description) : null,
                paymentMethod: r.payment_method ? String(r.payment_method) : null,
                transactionDate: String(r.transaction_date),
                transactionTime: r.transaction_time ? String(r.transaction_time) : null,
                notes: r.notes ? String(r.notes) : null,
                updatedAt: String(r.updated_at),
                deletedAt: r.deleted_at ? String(r.deleted_at) : null,
                version: Number(r.version ?? 1),
                syncStatus: 'SYNCED',
              },
            });
          pulled++;
        }

        if (String(r.updated_at) > latestCursor) {
          latestCursor = String(r.updated_at);
        }
      }

      const now = new Date().toISOString();
      await db
        .insert(syncMetadata)
        .values({ key: 'last_pull_cursor', value: latestCursor, updatedAt: now })
        .onConflictDoUpdate({
          target: syncMetadata.key,
          set: { value: latestCursor, updatedAt: now },
        });
      await db
        .insert(syncMetadata)
        .values({ key: 'last_sync_at', value: now, updatedAt: now })
        .onConflictDoUpdate({
          target: syncMetadata.key,
          set: { value: now, updatedAt: now },
        });

      await this.refreshStatusCounts();
      store.setSyncSnapshot({ status: 'SYNCED', lastSyncAt: now, lastError: null });
      return { pushed, pulled, conflicts, error: null };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Synchronization failed.';
      store.setSyncSnapshot({ status: 'FAILED', lastError: message });
      return { pushed, pulled, conflicts, error: message };
    }
  },

  async listConflicts(): Promise<SyncConflictRow[]> {
    return db
      .select()
      .from(syncConflicts)
      .where(eq(syncConflicts.resolutionStatus, 'UNRESOLVED'));
  },

  async resolveConflict(conflictId: string, resolution: 'KEEP_LOCAL' | 'KEEP_REMOTE'): Promise<void> {
    const row = (
      await db.select().from(syncConflicts).where(and(eq(syncConflicts.id, conflictId), isNull(syncConflicts.resolvedAt)))
    )[0];
    if (!row) return;

    const now = new Date().toISOString();
    if (resolution === 'KEEP_REMOTE' && row.entityType === 'transactions') {
      const r = JSON.parse(row.remotePayload) as Record<string, unknown>;
      await db
        .update(transactions)
        .set({
          amountPaise: Number(r.amount_paise),
          description: r.description ? String(r.description) : null,
          updatedAt: String(r.updated_at),
          version: Number(r.version ?? 1),
          syncStatus: 'SYNCED',
        })
        .where(eq(transactions.id, row.entityId));
    } else if (resolution === 'KEEP_LOCAL' && row.entityType === 'transactions') {
      await db
        .update(transactions)
        .set({ syncStatus: 'PENDING', updatedAt: now })
        .where(eq(transactions.id, row.entityId));
    }

    await db
      .update(syncConflicts)
      .set({ resolutionStatus: resolution, resolvedAt: now })
      .where(eq(syncConflicts.id, conflictId));

    await this.refreshStatusCounts();
  },
};
