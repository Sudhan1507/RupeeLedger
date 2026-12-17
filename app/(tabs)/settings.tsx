import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { backupService } from '@/services/backupService';
import { securityService } from '@/services/securityService';
import { useAppStore } from '@/stores/appStore';
import { useSyncStore } from '@/stores/syncStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import type { ThemeMode } from '@/types/domain';

export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const { bumpDataVersion } = useAppStore();
  const sync = useSyncStore();

  const [pinEnabled, setPinEnabled] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinInput, setPinInput] = useState('');

  useEffect(() => {
    Promise.all([
      securityService.hasPinConfigured(),
      securityService.isBiometricAvailable(),
      securityService.isBiometricEnabled(),
    ])
      .then(([hasPin, bioAvail, bioOn]) => {
        setPinEnabled(hasPin);
        setBioAvailable(bioAvail);
        setBioEnabled(bioOn);
      })
      .catch(() => undefined);
  }, []);

  const handleSavePin = async () => {
    try {
      await securityService.setPin(pinInput);
      setPinEnabled(true);
      setPinInput('');
      setPinModalVisible(false);
      Alert.alert('App Lock Enabled', 'Your 4–6 digit PIN is hashed and stored securely.');
    } catch (err: unknown) {
      Alert.alert('Invalid PIN', err instanceof Error ? err.message : 'Unable to save PIN.');
    }
  };

  const handleTogglePin = async (value: boolean) => {
    if (value) {
      setPinModalVisible(true);
    } else {
      await securityService.clearPin();
      setPinEnabled(false);
    }
  };

  const handleToggleBio = async (value: boolean) => {
    if (value) {
      const ok = await securityService.authenticateWithBiometrics();
      if (!ok) return;
    }
    await securityService.setBiometricEnabled(value);
    setBioEnabled(value);
  };

  const handleExportJson = async () => {
    try {
      await backupService.exportJsonBackup();
    } catch (err: unknown) {
      Alert.alert('Backup Failed', err instanceof Error ? err.message : 'Unable to export backup.');
    }
  };

  const handleRestoreJson = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/json'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets[0]) return;
    const uri = res.assets[0].uri;

    Alert.alert(
      'Restore Backup',
      'Restore verified records from this JSON backup into your local database?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: async () => {
            try {
              const out = await backupService.restoreFromJsonFile(uri);
              bumpDataVersion();
              Alert.alert(
                'Restore Complete',
                `Processed ${out.restoredTransactions} transaction record(s).`,
              );
            } catch (err: unknown) {
              Alert.alert(
                'Restore Failed',
                err instanceof Error ? err.message : 'Invalid backup file.',
              );
            }
          },
        },
      ],
    );
  };

  const handleDeleteAll = () => {
    Alert.alert(
      'Delete All Application Data',
      'This will permanently remove all local transactions, budgets, recurring schedules, and custom categories. Export a backup first if needed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            await backupService.deleteAllLocalData();
            bumpDataVersion();
            Alert.alert('Data Cleared', 'All local records were removed and default categories restored.');
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Account & Cloud Sync */}
      <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Cloud & Backup</Text>
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pressable onPress={() => router.push('/sync-auth')} style={styles.row}>
          <Ionicons name="cloud-outline" size={20} color={colors.primary} />
          <View style={styles.flex1}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Cloud Sync & Account</Text>
            <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
              {sync.userEmail ?? 'Offline local mode'} • {sync.status}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable onPress={() => router.push('/import-export')} style={styles.row}>
          <Ionicons name="document-text-outline" size={20} color={colors.primary} />
          <View style={styles.flex1}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Excel Import & Export</Text>
            <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
              .xlsx multi-sheet report, CSV, and template
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable onPress={() => void handleExportJson()} style={styles.row}>
          <Ionicons name="download-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.rowTitle, styles.flex1, { color: colors.textPrimary }]}>
            Export Full JSON Backup (SHA-256)
          </Text>
        </Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable onPress={() => void handleRestoreJson()} style={styles.row}>
          <Ionicons name="refresh-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.rowTitle, styles.flex1, { color: colors.textPrimary }]}>
            Restore from JSON Backup
          </Text>
        </Pressable>
      </View>

      {/* Organization */}
      <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Organization</Text>
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pressable onPress={() => router.push('/categories')} style={styles.row}>
          <Ionicons name="pricetags-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.rowTitle, styles.flex1, { color: colors.textPrimary }]}>
            Manage Categories
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable onPress={() => router.push('/recurring')} style={styles.row}>
          <Ionicons name="repeat-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.rowTitle, styles.flex1, { color: colors.textPrimary }]}>
            Recurring Transactions
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Appearance & Locale */}
      <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Appearance & Locale</Text>
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border, padding: Spacing.md }]}>
        <Text style={[styles.rowTitle, { color: colors.textPrimary, marginBottom: Spacing.sm }]}>
          Theme
        </Text>
        <View style={styles.chipRow}>
          {(['light', 'dark', 'system'] as ThemeMode[]).map((t) => {
            const active = mode === t;
            return (
              <Pressable
                key={t}
                onPress={() => setMode(t)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.background,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    textTransform: 'capitalize',
                    color: active ? colors.primaryText : colors.textSecondary,
                  }}
                >
                  {t}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.rowSub, { color: colors.textMuted, marginTop: Spacing.md }]}>
          Currency: INR (₹) • Timezone: Asia/Kolkata • Week Start: Monday
        </Text>
      </View>

      {/* Security */}
      <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Security</Text>
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.row}>
          <Ionicons name="keypad-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.rowTitle, styles.flex1, { color: colors.textPrimary }]}>
            App PIN Lock
          </Text>
          <Switch value={pinEnabled} onValueChange={(v) => void handleTogglePin(v)} />
        </View>
        {bioAvailable && (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.row}>
              <Ionicons name="finger-print-outline" size={20} color={colors.textSecondary} />
              <Text style={[styles.rowTitle, styles.flex1, { color: colors.textPrimary }]}>
                Biometric Unlock
              </Text>
              <Switch value={bioEnabled} onValueChange={(v) => void handleToggleBio(v)} />
            </View>
          </>
        )}
      </View>

      {/* Privacy & Danger Zone */}
      <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Data Management</Text>
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pressable onPress={handleDeleteAll} style={styles.row}>
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
          <Text style={[styles.rowTitle, styles.flex1, { color: colors.danger }]}>
            Delete All Local Data
          </Text>
        </Pressable>
      </View>

      <Text style={[styles.footer, { color: colors.textMuted }]}>
        RupeeLedger v1.0.0 • Local-first SQLite storage with optional Supabase RLS backup. No financial records are sent to third parties.
      </Text>

      <Modal visible={pinModalVisible} animationType="fade" transparent onRequestClose={() => setPinModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Set App PIN (4–6 digits)</Text>
            <TextInput
              value={pinInput}
              onChangeText={setPinInput}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              placeholder="••••"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
            />
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setPinModalVisible(false)}
                style={[styles.chip, { flex: 1, alignItems: 'center', borderColor: colors.border }]}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSavePin()}
                style={[styles.chip, { flex: 1, alignItems: 'center', backgroundColor: colors.primary, borderColor: colors.primary }]}
              >
                <Text style={{ color: colors.primaryText, fontWeight: '700' }}>Save PIN</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 48, gap: Spacing.xs },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: Spacing.md,
    marginBottom: 4,
    marginLeft: 4,
  },
  group: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  flex1: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 1 },
  divider: { height: 1, marginLeft: Spacing.lg },
  chipRow: { flexDirection: 'row', gap: Spacing.sm },
  chip: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: Radius.md, borderWidth: 1 },
  footer: { fontSize: 12, textAlign: 'center', marginTop: Spacing.xl, lineHeight: 18 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: Spacing.xl },
  modalCard: { borderRadius: Radius.lg, padding: Spacing.xl, gap: Spacing.md },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, fontSize: 20, textAlign: 'center', letterSpacing: 6 },
});
