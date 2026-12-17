import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CategoryBadge } from '@/components/CategoryBadge';
import type { CategoryRow } from '@/db/schema';
import { budgetService, type BudgetWithProgress } from '@/services/budgetService';
import { categoryService } from '@/services/categoryService';
import { useAppStore } from '@/stores/appStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import { formatINR, paiseToRupeesDecimal, rupeesToPaise } from '@/utils/currency';
import { formatDisplayDate, resolveDateRangePreset } from '@/utils/date';

export default function BudgetsScreen() {
  const { colors } = useTheme();
  const { userId, dataVersion, bumpDataVersion } = useAppStore();

  const [budgets, setBudgets] = useState<BudgetWithProgress[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [modalVisible, setModalVisible] = useState(false);

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [thresholdsInput, setThresholdsInput] = useState('75,90,100');

  const load = useCallback(async () => {
    if (!userId) return;
    const [bList, cList] = await Promise.all([
      budgetService.listWithProgress(userId),
      categoryService.list({ type: 'EXPENSE', activeOnly: true }),
    ]);
    setBudgets(bList);
    setCategories(cList);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const openAdd = () => {
    setEditingId(undefined);
    setSelectedCategoryId(null);
    setAmountInput('');
    setThresholdsInput('75,90,100');
    setModalVisible(true);
  };

  const openEdit = (b: BudgetWithProgress) => {
    setEditingId(b.id);
    setSelectedCategoryId(b.categoryId);
    setAmountInput(paiseToRupeesDecimal(b.amountPaise).toString());
    setThresholdsInput(b.thresholds.join(','));
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!userId) return;
    let amountPaise: number;
    try {
      amountPaise = rupeesToPaise(amountInput);
      if (amountPaise <= 0) throw new Error('Must be > 0');
    } catch {
      Alert.alert('Invalid Amount', 'Enter a valid budget amount greater than ₹0.');
      return;
    }

    const thresholds = thresholdsInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0 && n <= 200);

    const month = resolveDateRangePreset('THIS_MONTH');
    await budgetService.save({
      id: editingId,
      userId,
      categoryId: selectedCategoryId,
      amountPaise,
      period: 'MONTHLY',
      startDate: month.startDate,
      endDate: month.endDate,
      warningThresholds: thresholds.length > 0 ? thresholds : [75, 90, 100],
    });
    bumpDataVersion();
    setModalVisible(false);
    await load();
  };

  const handleDelete = (b: BudgetWithProgress) => {
    Alert.alert('Delete Budget', `Delete budget for ${b.categoryName ?? 'Overall Monthly'}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await budgetService.remove(b.id);
          bumpDataVersion();
          await load();
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.topRow}>
        <Pressable
          onPress={() => router.push('/recurring')}
          style={[styles.recurringBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="repeat-outline" size={18} color={colors.primary} />
          <Text style={{ fontWeight: '600', color: colors.textPrimary }}>Recurring Transactions</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      <FlatList
        data={budgets}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="wallet-outline" size={48} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No budgets set</Text>
            <Text style={{ color: colors.textSecondary, textAlign: 'center', fontSize: 13 }}>
              Create an overall monthly budget or category-specific budgets to track spending limits.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const barColor =
            item.status.state === 'EXCEEDED'
              ? colors.danger
              : item.status.state === 'WARNING'
                ? colors.warning
                : colors.primary;
          return (
            <Pressable
              onPress={() => openEdit(item)}
              onLongPress={() => handleDelete(item)}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={styles.cardHeader}>
                {item.categoryIcon && item.categoryColor ? (
                  <CategoryBadge icon={item.categoryIcon} color={item.categoryColor} size={36} />
                ) : (
                  <CategoryBadge icon="wallet-outline" color={colors.primary} size={36} />
                )}
                <View style={styles.flex1}>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                    {item.categoryName ?? 'Overall Monthly Budget'}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    {formatDisplayDate(item.startDate)} – {formatDisplayDate(item.endDate)}
                  </Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '700', color: barColor }}>
                  {item.status.utilizationPercent}%
                </Text>
              </View>

              <View style={[styles.track, { backgroundColor: colors.surfaceElevated }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.min(item.status.utilizationPercent, 100)}%`,
                      backgroundColor: barColor,
                    },
                  ]}
                />
              </View>

              <View style={styles.cardFooter}>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  Spent {formatINR(item.status.spentPaise)} / {formatINR(item.amountPaise)}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: item.status.remainingPaise >= 0 ? colors.income : colors.danger,
                  }}
                >
                  {item.status.remainingPaise >= 0
                    ? `${formatINR(item.status.remainingPaise)} left`
                    : `Over by ${formatINR(Math.abs(item.status.remainingPaise))}`}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />

      <Pressable onPress={openAdd} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
        <Ionicons name="add" size={20} color={colors.primaryText} />
        <Text style={{ color: colors.primaryText, fontWeight: '700', fontSize: 15 }}>Add Budget</Text>
      </Pressable>

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                {editingId ? 'Edit Budget' : 'New Monthly Budget'}
              </Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Scope</Text>
              <View style={styles.chipGrid}>
                <Pressable
                  onPress={() => setSelectedCategoryId(null)}
                  style={[
                    styles.chip,
                    {
                      borderColor: selectedCategoryId === null ? colors.primary : colors.border,
                      backgroundColor: selectedCategoryId === null ? colors.incomeBg : colors.background,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textPrimary }}>
                    Overall Monthly
                  </Text>
                </Pressable>
                {categories.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setSelectedCategoryId(cat.id)}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? cat.color : colors.border,
                          backgroundColor: active ? `${cat.color}20` : colors.background,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, color: colors.textPrimary }}>{cat.name}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Monthly Limit (₹)</Text>
              <TextInput
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="decimal-pad"
                placeholder="25000"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
              />

              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Warning Thresholds (%)
              </Text>
              <TextInput
                value={thresholdsInput}
                onChangeText={setThresholdsInput}
                placeholder="75,90,100"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
              />

              <Pressable onPress={() => void handleSave()} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                <Text style={{ color: colors.primaryText, fontWeight: '700', fontSize: 15 }}>Save Budget</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topRow: { padding: Spacing.lg, paddingBottom: 0 },
  recurringBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  list: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: 96 },
  empty: { alignItems: 'center', paddingVertical: 60, gap: Spacing.sm },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  card: { padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1, gap: Spacing.sm },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex1: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  track: { height: 10, borderRadius: Radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.full },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    margin: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '85%', borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700' },
  sheetBody: { padding: Spacing.lg, paddingBottom: Spacing.xxxl },
  label: { fontSize: 13, fontWeight: '600', marginTop: Spacing.md, marginBottom: Spacing.xs },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, fontSize: 15 },
  saveBtn: { marginTop: Spacing.xl, paddingVertical: Spacing.md, borderRadius: Radius.md, alignItems: 'center' },
});
