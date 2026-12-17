import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { excelService, type ExportScope } from '@/services/excelService';
import { useAppStore } from '@/stores/appStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import { formatINR } from '@/utils/currency';
import type { ImportPreviewResult } from '@/utils/excel';

export default function ImportExportScreen() {
  const { colors } = useTheme();
  const { userId, deviceId, bumpDataVersion } = useAppStore();
  const [scope, setScope] = useState<ExportScope>('ALL');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [pickedName, setPickedName] = useState<string | null>(null);

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err: unknown) {
      Alert.alert('Operation Failed', err instanceof Error ? err.message : 'Unexpected error.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickImport = async () => {
    if (!userId) return;
    const res = await DocumentPicker.getDocumentAsync({
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/csv',
      ],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setPickedName(asset.name);
    await runAction(async () => {
      const result = await excelService.previewImportFile(userId, asset.uri, asset.name);
      setPreview(result);
    });
  };

  const handleConfirmImport = async () => {
    if (!userId || !deviceId || !preview || preview.validRows.length === 0) return;
    await runAction(async () => {
      const count = await excelService.commitImportRows(userId, deviceId, preview.validRows);
      bumpDataVersion();
      setPreview(null);
      setPickedName(null);
      Alert.alert('Import Complete', `Successfully imported ${count} transaction(s).`);
    });
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Export Card */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Export Data</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Generates a formatted Excel (.xlsx) workbook with Transactions, Monthly Summary, Category Summary, and Yearly Summary sheets.
        </Text>

        <View style={styles.chipRow}>
          {(['ALL', 'INCOME', 'EXPENSE'] as const).map((s) => (
            <Pressable
              key={s}
              onPress={() => setScope(s)}
              style={[
                styles.chip,
                {
                  borderColor: scope === s ? colors.primary : colors.border,
                  backgroundColor: scope === s ? colors.incomeBg : colors.background,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textPrimary }}>
                {s === 'ALL' ? 'All Transactions' : s === 'INCOME' ? 'Income Only' : 'Expenses Only'}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          disabled={busy || !userId}
          onPress={() => userId && void runAction(async () => { await excelService.exportXlsx({ userId, scope }); })}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="document-text-outline" size={18} color={colors.primaryText} />
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>Export Excel (.xlsx)</Text>
        </Pressable>

        <View style={styles.btnRow}>
          <Pressable
            disabled={busy || !userId}
            onPress={() => userId && void runAction(async () => { await excelService.exportCsv(userId); })}
            style={[styles.secondaryBtn, { borderColor: colors.border }]}
          >
            <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Export CSV</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => void runAction(async () => { await excelService.exportSampleTemplate(); })}
            style={[styles.secondaryBtn, { borderColor: colors.border }]}
          >
            <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Sample Template</Text>
          </Pressable>
        </View>
      </View>

      {/* Import Card */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Import Historical Data</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Select an .xlsx or .csv file. Records are validated and checked for duplicates before you confirm import.
        </Text>

        <Pressable
          disabled={busy}
          onPress={() => void handlePickImport()}
          style={[styles.secondaryBtn, { borderColor: colors.primary, marginTop: Spacing.md }]}
        >
          <Ionicons name="cloud-upload-outline" size={18} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '700', marginLeft: 6 }}>
            Choose .xlsx / .csv File
          </Text>
        </Pressable>

        {busy && <ActivityIndicator style={{ marginTop: Spacing.md }} color={colors.primary} />}

        {preview && (
          <View style={[styles.previewBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={{ fontWeight: '700', color: colors.textPrimary }}>
              Preview: {pickedName}
            </Text>
            <Text style={{ color: colors.income, fontSize: 13 }}>
              Valid new rows: {preview.validRows.length}
            </Text>
            <Text style={{ color: colors.warning, fontSize: 13 }}>
              Duplicates skipped: {preview.duplicateRows.length}
            </Text>
            <Text style={{ color: colors.danger, fontSize: 13 }}>
              Invalid rows: {preview.invalidRows.length}
            </Text>

            {preview.validRows.slice(0, 5).map((r) => (
              <Text key={r.rowNumber} style={{ fontSize: 12, color: colors.textSecondary }}>
                Row {r.rowNumber}: {r.transactionDate} • {r.type} • {r.categoryName} • {formatINR(r.amountPaise)}
              </Text>
            ))}

            {preview.invalidRows.slice(0, 5).map((err) => (
              <Text key={err.rowNumber} style={{ fontSize: 12, color: colors.danger }}>
                Row {err.rowNumber}: {err.reason}
              </Text>
            ))}

            <Pressable
              disabled={busy || preview.validRows.length === 0}
              onPress={() => void handleConfirmImport()}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: colors.primary,
                  opacity: preview.validRows.length === 0 ? 0.5 : 1,
                },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                Confirm Import ({preview.validRows.length})
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.lg },
  card: { padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1, gap: Spacing.sm },
  title: { fontSize: 17, fontWeight: '700' },
  subtitle: { fontSize: 13, lineHeight: 18 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginVertical: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 1 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    marginTop: Spacing.xs,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '700' },
  btnRow: { flexDirection: 'row', gap: Spacing.sm },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  previewBox: { padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1, gap: 4, marginTop: Spacing.sm },
});
