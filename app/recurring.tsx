import { Ionicons } from '@expo/vector-icons';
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
import type { RecurringWithCategory } from '@/repositories/recurringRepository';
import { categoryService } from '@/services/categoryService';
import { recurringService } from '@/services/recurringService';
import { useAppStore } from '@/stores/appStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import type { RecurrenceFrequency, TransactionType } from '@/types/domain';
import { formatINR, rupeesToPaise } from '@/utils/currency';
import { formatDisplayDate, getTodayIST } from '@/utils/date';

const FREQUENCIES: RecurrenceFrequency[] = ['WEEKLY', 'MONTHLY', 'YEARLY'];

export default function RecurringScreen() {
  const { colors } = useTheme();
  const { userId, deviceId, bumpDataVersion } = useAppStore();

  const [items, setItems] = useState<RecurringWithCategory[]>([]);
  const [dueItems, setDueItems] = useState<RecurringWithCategory[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [modalVisible, setModalVisible] = useState(false);

  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('MONTHLY');
  const [startDate, setStartDate] = useState(getTodayIST());

  const load = useCallback(async () => {
    if (!userId) return;
    const [all, due, cats] = await Promise.all([
      recurringService.list(userId),
      recurringService.listDue(userId),
      categoryService.list({ activeOnly: true }),
    ]);
    setItems(all);
    setDueItems(due);
    setCategories(cats);
    if (!categoryId) {
      const first = cats.find((c) => c.type === type);
      if (first) setCategoryId(first.id);
    }
  }, [userId, type, categoryId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!userId || !description.trim() || !categoryId) {
      Alert.alert('Missing Fields', 'Enter a description and select a category.');
      return;
    }
    let amountPaise: number;
    try {
      amountPaise = rupeesToPaise(amount);
      if (amountPaise <= 0) throw new Error('Must be > 0');
    } catch {
      Alert.alert('Invalid Amount', 'Enter a valid amount greater than ₹0.');
      return;
    }
    await recurringService.save({
      userId,
      type,
      amountPaise,
      categoryId,
      description,
      frequency,
      interval: 1,
      startDate,
      nextOccurrence: startDate,
    });
    setDescription('');
    setAmount('');
    setModalVisible(false);
    await load();
  };

  const handlePostDue = (item: RecurringWithCategory) => {
    if (!deviceId) return;
    Alert.alert(
      'Record Due Transaction',
      `Post "${item.description}" (${formatINR(item.amountPaise)}) dated ${formatDisplayDate(item.nextOccurrence)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Post',
          onPress: async () => {
            await recurringService.postDueOccurrence(item, deviceId);
            bumpDataVersion();
            await load();
          },
        },
      ],
    );
  };

  const typeCategories = categories.filter((c) => c.type === type);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {dueItems.length > 0 && (
        <View style={[styles.dueBanner, { backgroundColor: colors.warningBg, borderColor: colors.warning }]}>
          <Text style={{ fontWeight: '700', color: colors.warning }}>
            {dueItems.length} recurring transaction(s) due
          </Text>
          {dueItems.map((due) => (
            <Pressable key={due.id} onPress={() => handlePostDue(due)} style={styles.dueRow}>
              <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 13 }}>
                {due.description} • {formatINR(due.amountPaise)}
              </Text>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Post Now</Text>
            </Pressable>
          ))}
        </View>
      )}

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="repeat-outline" size={44} color={colors.textMuted} />
            <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
              No recurring schedules yet (salary, rent, bills, subscriptions).
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <CategoryBadge icon={item.categoryIcon} color={item.categoryColor} size={38} />
            <View style={styles.flex1}>
              <Text style={[styles.title, { color: item.isActive ? colors.textPrimary : colors.textMuted }]}>
                {item.description}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>
                {item.frequency} • Next: {formatDisplayDate(item.nextOccurrence)}
                {!item.isActive ? ' • Paused' : ''}
              </Text>
            </View>
            <Text
              style={{
                fontWeight: '700',
                color: item.type === 'EXPENSE' ? colors.expense : colors.income,
              }}
            >
              {formatINR(item.amountPaise)}
            </Text>
            <Pressable
              onPress={async () => {
                await recurringService.toggleActive(item);
                await load();
              }}
              hitSlop={8}
            >
              <Ionicons
                name={item.isActive ? 'pause-circle-outline' : 'play-circle-outline'}
                size={22}
                color={colors.textSecondary}
              />
            </Pressable>
            <Pressable
              onPress={() =>
                Alert.alert('Delete Schedule', `Remove "${item.description}"?`, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                      await recurringService.remove(item.id);
                      await load();
                    },
                  },
                ])
              }
              hitSlop={8}
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        )}
      />

      <Pressable onPress={() => setModalVisible(true)} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
        <Ionicons name="add" size={20} color={colors.primaryText} />
        <Text style={{ color: colors.primaryText, fontWeight: '700' }}>Add Recurring Schedule</Text>
      </Pressable>

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>New Recurring Entry</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody}>
              <View style={styles.chipRow}>
                {(['EXPENSE', 'INCOME'] as const).map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => {
                      setType(t);
                      const first = categories.find((c) => c.type === t);
                      if (first) setCategoryId(first.id);
                    }}
                    style={[
                      styles.chip,
                      {
                        borderColor: type === t ? colors.primary : colors.border,
                        backgroundColor: type === t ? colors.incomeBg : colors.background,
                      },
                    ]}
                  >
                    <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{t}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Description</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="e.g., Monthly Rent"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
              />

              <Text style={[styles.label, { color: colors.textSecondary }]}>Amount (₹)</Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="15000"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
              />

              <Text style={[styles.label, { color: colors.textSecondary }]}>Frequency</Text>
              <View style={styles.chipRow}>
                {FREQUENCIES.map((f) => (
                  <Pressable
                    key={f}
                    onPress={() => setFrequency(f)}
                    style={[
                      styles.chip,
                      {
                        borderColor: frequency === f ? colors.primary : colors.border,
                        backgroundColor: frequency === f ? colors.incomeBg : colors.background,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, color: colors.textPrimary }}>{f}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Start Date (YYYY-MM-DD)</Text>
              <TextInput
                value={startDate}
                onChangeText={setStartDate}
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
              />

              <Text style={[styles.label, { color: colors.textSecondary }]}>Category</Text>
              <View style={styles.chipRow}>
                {typeCategories.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setCategoryId(c.id)}
                    style={[
                      styles.chip,
                      {
                        borderColor: categoryId === c.id ? c.color : colors.border,
                        backgroundColor: categoryId === c.id ? `${c.color}20` : colors.background,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, color: colors.textPrimary }}>{c.name}</Text>
                  </Pressable>
                ))}
              </View>

              <Pressable onPress={() => void handleSave()} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                <Text style={{ color: colors.primaryText, fontWeight: '700' }}>Save Schedule</Text>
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
  dueBanner: { margin: Spacing.lg, marginBottom: 0, padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1, gap: Spacing.xs },
  dueRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  list: { padding: Spacing.lg, gap: Spacing.sm, paddingBottom: 96 },
  empty: { alignItems: 'center', paddingVertical: 60, gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1 },
  flex1: { flex: 1 },
  title: { fontSize: 14, fontWeight: '600' },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, margin: Spacing.lg, paddingVertical: Spacing.md, borderRadius: Radius.md },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.lg, borderBottomWidth: 1 },
  sheetTitle: { fontSize: 17, fontWeight: '700' },
  sheetBody: { padding: Spacing.lg, paddingBottom: Spacing.xxxl },
  label: { fontSize: 13, fontWeight: '600', marginTop: Spacing.md, marginBottom: Spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, fontSize: 15 },
  saveBtn: { marginTop: Spacing.xl, paddingVertical: Spacing.md, borderRadius: Radius.md, alignItems: 'center' },
});
