import { DEFAULT_CATEGORIES } from '@/db/constants';
import {
  appSettings,
  budgets,
  categories,
  profiles,
  recurringTransactions,
  syncConflicts,
  syncMetadata,
  syncOutbox,
  transactions,
} from '@/db/schema';

describe('Database schema & default seed integrity', () => {
  it('defines all 9 required normalized tables', () => {
    expect(profiles).toBeDefined();
    expect(categories).toBeDefined();
    expect(transactions).toBeDefined();
    expect(budgets).toBeDefined();
    expect(recurringTransactions).toBeDefined();
    expect(appSettings).toBeDefined();
    expect(syncOutbox).toBeDefined();
    expect(syncMetadata).toBeDefined();
    expect(syncConflicts).toBeDefined();
  });

  it('includes exactly 16 default expense and 7 default income categories', () => {
    const expense = DEFAULT_CATEGORIES.filter((c) => c.type === 'EXPENSE');
    const income = DEFAULT_CATEGORIES.filter((c) => c.type === 'INCOME');
    expect(expense).toHaveLength(16);
    expect(income).toHaveLength(7);
  });

  it('assigns unique deterministic UUIDs to all default categories', () => {
    const ids = DEFAULT_CATEGORIES.map((c) => c.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(DEFAULT_CATEGORIES.length);
  });

  it('does not have duplicate names within the same category type', () => {
    const keys = DEFAULT_CATEGORIES.map((c) => `${c.type}:${c.name.toLowerCase()}`);
    expect(new Set(keys).size).toBe(DEFAULT_CATEGORIES.length);
  });
});
