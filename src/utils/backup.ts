/**
 * Pure backup payload validation & serialization helpers.
 */

export interface BackupEnvelope {
  schemaVersion: 1;
  exportedAt: string;
  checksum: string;
  data: {
    profiles: Record<string, unknown>[];
    categories: Record<string, unknown>[];
    transactions: Record<string, unknown>[];
    budgets: Record<string, unknown>[];
    recurringTransactions: Record<string, unknown>[];
  };
}

export function validateBackupEnvelope(parsed: unknown): parsed is BackupEnvelope {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Partial<BackupEnvelope>;
  if (obj.schemaVersion !== 1 || !obj.checksum || !obj.data) return false;
  const d = obj.data;
  return (
    Array.isArray(d.profiles) &&
    Array.isArray(d.categories) &&
    Array.isArray(d.transactions) &&
    Array.isArray(d.budgets) &&
    Array.isArray(d.recurringTransactions)
  );
}
