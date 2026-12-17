import {
  computeRetryBackoffMs,
  evaluateSyncConflict,
  transactionToRemotePayload,
} from '@/utils/sync';

describe('Sync conflict detection, backoff, and payload mapping', () => {
  it('applies remote when record does not exist locally', () => {
    expect(
      evaluateSyncConflict({
        localVersion: null,
        localHasPendingChanges: false,
        remoteVersion: 1,
      }),
    ).toBe('APPLY_REMOTE');
  });

  it('flags explicit conflict when local has pending edits and remote version diverges', () => {
    expect(
      evaluateSyncConflict({
        localVersion: 2,
        localHasPendingChanges: true,
        remoteVersion: 3,
      }),
    ).toBe('CONFLICT');
  });

  it('applies remote when local has no pending changes and remote version is newer', () => {
    expect(
      evaluateSyncConflict({
        localVersion: 1,
        localHasPendingChanges: false,
        remoteVersion: 2,
      }),
    ).toBe('APPLY_REMOTE');
  });

  it('keeps local when local version is already equal or newer', () => {
    expect(
      evaluateSyncConflict({
        localVersion: 3,
        localHasPendingChanges: false,
        remoteVersion: 2,
      }),
    ).toBe('KEEP_LOCAL');
  });

  it('computes exponential retry backoff capped at 5 minutes', () => {
    expect(computeRetryBackoffMs(0)).toBe(2000);
    expect(computeRetryBackoffMs(1)).toBe(4000);
    expect(computeRetryBackoffMs(2)).toBe(8000);
    expect(computeRetryBackoffMs(20)).toBe(300000);
  });

  it('maps local camelCase transaction to Supabase snake_case payload', () => {
    const mapped = transactionToRemotePayload(
      {
        id: 'tx-1',
        type: 'EXPENSE',
        amountPaise: 25050,
        categoryId: 'cat-1',
        description: 'Tea',
        paymentMethod: 'UPI',
        transactionDate: '2026-12-17',
        createdAt: '2026-12-17T00:00:00Z',
        updatedAt: '2026-12-17T00:00:00Z',
        version: 2,
        deviceId: 'dev-1',
      },
      'user-1',
    );
    expect(mapped.user_id).toBe('user-1');
    expect(mapped.amount_paise).toBe(25050);
    expect(mapped.category_id).toBe('cat-1');
    expect(mapped.payment_method).toBe('UPI');
    expect(mapped.version).toBe(2);
  });
});
