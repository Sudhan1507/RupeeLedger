import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { db } from '@/db/client';
import {
  budgets,
  categories,
  profiles,
  recurringTransactions,
  syncConflicts,
  syncOutbox,
  transactions,
} from '@/db/schema';
import { seedDatabase } from '@/db/seed';
import { validateBackupEnvelope, type BackupEnvelope } from '@/utils/backup';

export const backupService = {
  async exportJsonBackup(): Promise<string> {
    const [p, c, t, b, r] = await Promise.all([
      db.select().from(profiles),
      db.select().from(categories),
      db.select().from(transactions),
      db.select().from(budgets),
      db.select().from(recurringTransactions),
    ]);

    const data = {
      profiles: p as unknown as Record<string, unknown>[],
      categories: c as unknown as Record<string, unknown>[],
      transactions: t as unknown as Record<string, unknown>[],
      budgets: b as unknown as Record<string, unknown>[],
      recurringTransactions: r as unknown as Record<string, unknown>[],
    };

    const checksum = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      JSON.stringify(data),
    );

    const envelope: BackupEnvelope = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      checksum,
      data,
    };

    const filename = `RupeeLedger_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    const uri = `${FileSystem.cacheDirectory ?? ''}${filename}`;
    await FileSystem.writeAsStringAsync(uri, JSON.stringify(envelope, null, 2), {
      encoding: FileSystem.EncodingType.UTF8,
    });

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/json',
        dialogTitle: 'Save RupeeLedger Backup',
      });
    }
    return uri;
  },

  async restoreFromJsonFile(fileUri: string): Promise<{ restoredTransactions: number }> {
    const raw = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    const parsed: unknown = JSON.parse(raw);
    if (!validateBackupEnvelope(parsed)) {
      throw new Error('Invalid backup file format.');
    }

    const expectedChecksum = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      JSON.stringify(parsed.data),
    );
    if (expectedChecksum !== parsed.checksum) {
      throw new Error('Backup integrity check failed (checksum mismatch).');
    }

    // Upsert categories before transactions to satisfy FK constraints
    for (const c of parsed.data.categories) {
      await db
        .insert(categories)
        .values(c as unknown as typeof categories.$inferInsert)
        .onConflictDoNothing();
    }
    for (const t of parsed.data.transactions) {
      await db
        .insert(transactions)
        .values(t as unknown as typeof transactions.$inferInsert)
        .onConflictDoNothing();
    }
    for (const b of parsed.data.budgets) {
      await db
        .insert(budgets)
        .values(b as unknown as typeof budgets.$inferInsert)
        .onConflictDoNothing();
    }
    for (const r of parsed.data.recurringTransactions) {
      await db
        .insert(recurringTransactions)
        .values(r as unknown as typeof recurringTransactions.$inferInsert)
        .onConflictDoNothing();
    }

    return { restoredTransactions: parsed.data.transactions.length };
  },

  async deleteAllLocalData(): Promise<void> {
    await db.delete(syncConflicts);
    await db.delete(syncOutbox);
    await db.delete(transactions);
    await db.delete(budgets);
    await db.delete(recurringTransactions);
    await db.delete(categories);
    await seedDatabase();
  },
};
