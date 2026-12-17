import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { SyncConflictRow } from '@/db/schema';
import { isSupabaseConfigured } from '@/lib/supabase';
import { authService } from '@/services/authService';
import { syncService } from '@/services/syncService';
import { useAppStore } from '@/stores/appStore';
import { useSyncStore } from '@/stores/syncStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';

export default function SyncAuthScreen() {
  const { colors } = useTheme();
  const { userId, bumpDataVersion } = useAppStore();
  const sync = useSyncStore();

  const [mode, setMode] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [conflicts, setConflicts] = useState<SyncConflictRow[]>([]);

  const configured = isSupabaseConfigured();

  const refresh = useCallback(async () => {
    await syncService.refreshStatusCounts();
    const list = await syncService.listConflicts();
    setConflicts(list);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleAuth = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing Fields', 'Enter email and password.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'LOGIN') {
        await authService.signIn(email, password);
        Alert.alert('Signed In', 'Cloud synchronization is now available.');
      } else {
        await authService.signUp(email, password, fullName);
        Alert.alert('Account Created', 'Check your email to verify if required.');
      }
      await refresh();
    } catch (err: unknown) {
      Alert.alert('Auth Error', err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    if (!userId) return;
    setBusy(true);
    try {
      const res = await syncService.runSync(userId);
      bumpDataVersion();
      await refresh();
      if (res.error) {
        Alert.alert('Sync Notice', res.error);
      } else {
        Alert.alert(
          'Sync Complete',
          `Pushed: ${res.pushed} • Pulled: ${res.pulled} • Conflicts: ${res.conflicts}`,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async (id: string, resolution: 'KEEP_LOCAL' | 'KEEP_REMOTE') => {
    await syncService.resolveConflict(id, resolution);
    bumpDataVersion();
    await refresh();
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Sync Status Card */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Cloud Sync Status</Text>
          <View
            style={[
              styles.badge,
              {
                backgroundColor:
                  sync.status === 'SYNCED'
                    ? colors.incomeBg
                    : sync.status === 'FAILED'
                      ? colors.dangerBg
                      : colors.warningBg,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: '700',
                color:
                  sync.status === 'SYNCED'
                    ? colors.income
                    : sync.status === 'FAILED'
                      ? colors.danger
                      : colors.warning,
              }}
            >
              {sync.status}
            </Text>
          </View>
        </View>

        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Pending outbox items: {sync.pendingCount}
        </Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Unresolved conflicts: {sync.conflictCount}
        </Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Last successful sync: {sync.lastSyncAt ?? 'Never'}
        </Text>
        {sync.lastError && (
          <Text style={{ fontSize: 12, color: colors.danger, marginTop: 4 }}>{sync.lastError}</Text>
        )}

        <Pressable
          disabled={busy || !configured}
          onPress={() => void handleSyncNow()}
          style={[
            styles.primaryBtn,
            { backgroundColor: colors.primary, opacity: !configured || busy ? 0.6 : 1 },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.primaryText} />
          ) : (
            <>
              <Ionicons name="sync-outline" size={18} color={colors.primaryText} />
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                Sync & Backup Now
              </Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Supabase Account Card */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Supabase Cloud Account</Text>
        {!configured && (
          <Text style={{ fontSize: 12, color: colors.warning }}>
            Configure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env to enable cloud sync. Local offline usage works normally.
          </Text>
        )}

        {sync.userEmail ? (
          <>
            <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>
              Signed in as {sync.userEmail}
            </Text>
            <Pressable
              onPress={async () => {
                await authService.signOut();
                await refresh();
              }}
              style={[styles.secondaryBtn, { borderColor: colors.danger }]}
            >
              <Text style={{ color: colors.danger, fontWeight: '700' }}>Sign Out</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.chipRow}>
              {(['LOGIN', 'SIGNUP'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setMode(m)}
                  style={[
                    styles.chip,
                    {
                      borderColor: mode === m ? colors.primary : colors.border,
                      backgroundColor: mode === m ? colors.incomeBg : colors.background,
                    },
                  ]}
                >
                  <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
                    {m === 'LOGIN' ? 'Sign In' : 'Create Account'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {mode === 'SIGNUP' && (
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Full Name (optional)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
              />
            )}
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email address"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
            />

            <Pressable
              disabled={busy || !configured}
              onPress={() => void handleAuth()}
              style={[
                styles.primaryBtn,
                { backgroundColor: colors.primary, opacity: !configured || busy ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                {mode === 'LOGIN' ? 'Sign In' : 'Register'}
              </Text>
            </Pressable>

            {mode === 'LOGIN' && (
              <Pressable
                disabled={!configured || !email.trim()}
                onPress={async () => {
                  try {
                    await authService.resetPassword(email);
                    Alert.alert('Email Sent', 'Check your inbox for password reset instructions.');
                  } catch (err: unknown) {
                    Alert.alert('Error', err instanceof Error ? err.message : 'Reset failed.');
                  }
                }}
              >
                <Text style={{ color: colors.primary, textAlign: 'center', fontSize: 13 }}>
                  Forgot password?
                </Text>
              </Pressable>
            )}
          </>
        )}
      </View>

      {/* Conflicts Resolver */}
      {conflicts.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.warning }]}>
          <Text style={[styles.title, { color: colors.warning }]}>Resolve Sync Conflicts</Text>
          {conflicts.map((c) => (
            <View key={c.id} style={[styles.conflictBox, { borderColor: colors.border }]}>
              <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 13 }}>
                {c.entityType} • Local v{c.localVersion} vs Cloud v{c.remoteVersion}
              </Text>
              <View style={styles.chipRow}>
                <Pressable
                  onPress={() => void handleResolve(c.id, 'KEEP_LOCAL')}
                  style={[styles.secondaryBtn, { borderColor: colors.primary }]}
                >
                  <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 12 }}>
                    Keep Local
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleResolve(c.id, 'KEEP_REMOTE')}
                  style={[styles.secondaryBtn, { borderColor: colors.textSecondary }]}
                >
                  <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
                    Keep Cloud
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.lg },
  card: { padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1, gap: Spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '700' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  meta: { fontSize: 13 },
  input: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, fontSize: 15 },
  chipRow: { flexDirection: 'row', gap: Spacing.sm },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 7, borderRadius: Radius.full, borderWidth: 1 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    marginTop: 4,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  conflictBox: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.sm },
});
