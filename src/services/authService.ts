import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { profiles, syncMetadata } from '@/db/schema';
import { getSupabaseClient } from '@/lib/supabase';
import { useAppStore } from '@/stores/appStore';
import { useSyncStore } from '@/stores/syncStore';

export const authService = {
  async signUp(email: string, password: string, fullName?: string) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase is not configured. Add keys to .env.');

    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName?.trim() || null } },
    });
    if (error) throw error;
    if (data.user) {
      await this.bindAuthenticatedUser(data.user.id, data.user.email ?? email);
    }
    return data;
  },

  async signIn(email: string, password: string) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase is not configured. Add keys to .env.');

    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    if (data.user) {
      await this.bindAuthenticatedUser(data.user.id, data.user.email ?? email);
    }
    return data;
  },

  async signOut() {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    useSyncStore.getState().setSyncSnapshot({ userEmail: null, status: 'OFFLINE' });
  },

  async resetPassword(email: string) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase is not configured. Add keys to .env.');
    const { error } = await client.auth.resetPasswordForEmail(email.trim());
    if (error) throw error;
  },

  async restoreSession() {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data } = await client.auth.getSession();
    if (data.session?.user) {
      await this.bindAuthenticatedUser(
        data.session.user.id,
        data.session.user.email ?? null,
      );
    }
    return data.session;
  },

  async bindAuthenticatedUser(userId: string, email: string | null) {
    const now = new Date().toISOString();
    await db
      .insert(profiles)
      .values({
        id: userId,
        email,
        fullName: null,
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        createdAt: now,
        updatedAt: now,
        syncStatus: 'SYNCED',
      })
      .onConflictDoNothing();

    await db
      .insert(syncMetadata)
      .values({ key: 'active_user_id', value: userId, updatedAt: now })
      .onConflictDoUpdate({
        target: syncMetadata.key,
        set: { value: userId, updatedAt: now },
      });

    const currentDeviceId = (
      await db.select().from(syncMetadata).where(eq(syncMetadata.key, 'device_id'))
    )[0]?.value;

    if (currentDeviceId) {
      useAppStore.getState().setIdentity(currentDeviceId, userId);
    }
    useSyncStore.getState().setSyncSnapshot({ userEmail: email });
  },
};
