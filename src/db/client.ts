import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from '@/db/schema';

const DATABASE_NAME = 'rupeeledger.db';

const expoDb = openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });

// Enable foreign key constraints and WAL mode for reliability and concurrency
expoDb.execSync('PRAGMA foreign_keys = ON;');
expoDb.execSync('PRAGMA journal_mode = WAL;');

export const db = drizzle(expoDb, { schema });
export { expoDb };
