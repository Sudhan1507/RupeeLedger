import { validateBackupEnvelope } from '@/utils/backup';

describe('Backup envelope validation', () => {
  it('accepts a valid schemaVersion 1 backup envelope', () => {
    expect(
      validateBackupEnvelope({
        schemaVersion: 1,
        exportedAt: '2026-12-17T00:00:00.000Z',
        checksum: 'abc123',
        data: {
          profiles: [],
          categories: [],
          transactions: [],
          budgets: [],
          recurringTransactions: [],
        },
      }),
    ).toBe(true);
  });

  it('rejects malformed or missing checksum backup payloads', () => {
    expect(validateBackupEnvelope(null)).toBe(false);
    expect(validateBackupEnvelope({ schemaVersion: 2, data: {} })).toBe(false);
    expect(
      validateBackupEnvelope({
        schemaVersion: 1,
        checksum: '',
        data: {
          profiles: [],
          categories: [],
          transactions: [],
          budgets: [],
          recurringTransactions: [],
        },
      }),
    ).toBe(false);
  });
});
