import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import {
  DEFAULT_APP_SETTINGS_ID,
  DEFAULT_CATEGORIES,
  LOCAL_DEFAULT_USER_ID,
} from '@/db/constants';
import { appSettings, categories, profiles, syncMetadata } from '@/db/schema';
import { generateUUID } from '@/utils/uuid';

/**
 * Idempotently seeds local profile, device ID, app_settings, and all 23 default categories.
 * Safe to invoke on every app launch.
 */
export async function seedDatabase(): Promise<{ deviceId: string; userId: string }> {
  const now = new Date().toISOString();

  // 1. Ensure device_id exists in sync_metadata
  const existingDevice = await db
    .select()
    .from(syncMetadata)
    .where(eq(syncMetadata.key, 'device_id'));

  let deviceId = existingDevice[0]?.value;
  if (!deviceId) {
    deviceId = generateUUID();
    await db
      .insert(syncMetadata)
      .values({ key: 'device_id', value: deviceId, updatedAt: now })
      .onConflictDoNothing();
  }

  // 2. Ensure active user_id exists (defaults to local offline user until Supabase sign-in)
  const existingUserMeta = await db
    .select()
    .from(syncMetadata)
    .where(eq(syncMetadata.key, 'active_user_id'));

  let userId = existingUserMeta[0]?.value;
  if (!userId) {
    userId = LOCAL_DEFAULT_USER_ID;
    await db
      .insert(syncMetadata)
      .values({ key: 'active_user_id', value: userId, updatedAt: now })
      .onConflictDoNothing();
  }

  // 3. Ensure local profile exists
  await db
    .insert(profiles)
    .values({
      id: userId,
      email: null,
      fullName: null,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      createdAt: now,
      updatedAt: now,
      syncStatus: 'PENDING',
    })
    .onConflictDoNothing();

  // 4. Ensure app_settings exists
  await db
    .insert(appSettings)
    .values({
      id: DEFAULT_APP_SETTINGS_ID,
      userId,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      themeMode: 'system',
      weekStartsOnMonday: true,
      dateFormat: 'DD MMM YYYY',
      notificationsEnabled: true,
      budgetAlertThresholds: '[75,90,100]',
      appLockEnabled: false,
      biometricEnabled: false,
      deviceId,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();

  // 5. Seed default categories (16 expense + 7 income)
  for (const cat of DEFAULT_CATEGORIES) {
    await db
      .insert(categories)
      .values({
        id: cat.id,
        userId,
        name: cat.name,
        type: cat.type,
        icon: cat.icon,
        color: cat.color,
        isDefault: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        version: 1,
        syncStatus: 'PENDING',
      })
      .onConflictDoNothing();
  }

  return { deviceId, userId };
}
