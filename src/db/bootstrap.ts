import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import { db } from '@/db/client';
import migrations from '@/db/migrations/migrations';
import { seedDatabase } from '@/db/seed';

export interface BootstrapResult {
  deviceId: string;
  userId: string;
}

/**
 * Runs Drizzle SQLite migrations and idempotent seeding on app launch.
 */
export async function bootstrapDatabase(): Promise<BootstrapResult> {
  await migrate(db, migrations);
  return seedDatabase();
}
