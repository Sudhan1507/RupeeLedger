import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import React, { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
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
import { categoryService } from '@/services/categoryService';
import { useAppStore } from '@/stores/appStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import type { TransactionType } from '@/types/domain';
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  categoryFormSchema,
  type CategoryFormValues,
} from '@/validation/category';

export default function CategoriesScreen() {
  const { colors } = useTheme();
  const { userId, bumpDataVersion } = useAppStore();
  const [activeTab, setActiveTab] = useState<TransactionType>('EXPENSE');
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [reassignSource, setReassignSource] = useState<{ cat: CategoryRow; count: number } | null>(
    null,
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: '',
      type: 'EXPENSE',
      icon: CATEGORY_ICON_OPTIONS[0],
      color: CATEGORY_COLOR_OPTIONS[0],
    },
  });

  const load = useCallback(async () => {
    const list = await categoryService.list({ type: activeTab, activeOnly: false });
    setCategories(list);
  }, [activeTab]);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    reset({
      name: '',
      type: activeTab,
      icon: CATEGORY_ICON_OPTIONS[0],
      color: CATEGORY_COLOR_OPTIONS[3],
    });
    setModalVisible(true);
  };

  const openEdit = (cat: CategoryRow) => {
    setEditing(cat);
    reset({
      name: cat.name,
      type: cat.type as TransactionType,
      icon: cat.icon,
      color: cat.color,
    });
    setModalVisible(true);
  };

  const onSave = async (values: CategoryFormValues) => {
    if (!userId) return;
    try {
      if (editing) {
        await categoryService.update(editing.id, userId, values);
      } else {
        await categoryService.create(userId, values);
      }
      bumpDataVersion();
      setModalVisible(false);
      await load();
    } catch (error: unknown) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Unable to save category.');
    }
  };

  const handleDeletePress = async (cat: CategoryRow) => {
    const count = await categoryService.getTransactionCount(cat.id);
    if (count > 0) {
      setReassignSource({ cat, count });
      return;
    }

    Alert.alert('Delete Category', `Delete "${cat.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await categoryService.deleteCategory(cat.id);
          bumpDataVersion();
          await load();
        },
      },
    ]);
  };

  const handleReassignAndDelete = async (target: CategoryRow) => {
    if (!reassignSource) return;
    await categoryService.deleteCategory(reassignSource.cat.id, target.id);
    setReassignSource(null);
    bumpDataVersion();
    await load();
  };

  const reassignTargets = reassignSource
    ? categories.filter((c) => c.id !== reassignSource.cat.id && c.isActive)
    : [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.tabs, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {(['EXPENSE', 'INCOME'] as const).map((t) => {
          const active = activeTab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setActiveTab(t)}
              style={[
                styles.tab,
                active && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
              ]}
            >
              <Text
                style={{
                  fontWeight: '700',
                  color: active ? colors.primary : colors.textSecondary,
                }}
              >
                {t === 'EXPENSE' ? 'Expense' : 'Income'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={categories}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <CategoryBadge icon={item.icon} color={item.color} size={40} />
            <View style={styles.flex1}>
              <Text style={[styles.catName, { color: item.isActive ? colors.textPrimary : colors.textMuted }]}>
                {item.name}
                {item.isDefault ? ' (Default)' : ''}
              </Text>
              {!item.isActive && (
                <Text style={{ fontSize: 11, color: colors.warning }}>Inactive</Text>
              )}
            </View>
            <Pressable onPress={() => openEdit(item)} hitSlop={8}>
              <Ionicons name="create-outline" size={20} color={colors.textSecondary} />
            </Pressable>
            <Pressable
              onPress={async () => {
                await categoryService.toggleActive(item.id, !item.isActive);
                bumpDataVersion();
                await load();
              }}
              hitSlop={8}
            >
              <Ionicons
                name={item.isActive ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color={colors.textSecondary}
              />
            </Pressable>
            <Pressable onPress={() => void handleDeletePress(item)} hitSlop={8}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        )}
      />

      <Pressable
        onPress={openAdd}
        style={[styles.addBtn, { backgroundColor: colors.primary }]}
      >
        <Ionicons name="add" size={22} color={colors.primaryText} />
        <Text style={[styles.addBtnText, { color: colors.primaryText }]}>
          Add {activeTab === 'EXPENSE' ? 'Expense' : 'Income'} Category
        </Text>
      </Pressable>

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                {editing ? 'Edit Category' : 'New Category'}
              </Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Name</Text>
              <Controller
                control={control}
                name="name"
                render={({ field: { value, onChange } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    placeholder="e.g., Coffee"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
                  />
                )}
              />
              {errors.name && <Text style={{ color: colors.danger, fontSize: 12 }}>{errors.name.message}</Text>}

              <Text style={[styles.label, { color: colors.textSecondary }]}>Icon</Text>
              <Controller
                control={control}
                name="icon"
                render={({ field: { value, onChange } }) => (
                  <View style={styles.grid}>
                    {CATEGORY_ICON_OPTIONS.map((ic) => (
                      <Pressable
                        key={ic}
                        onPress={() => onChange(ic)}
                        style={[
                          styles.iconOption,
                          {
                            borderColor: value === ic ? colors.primary : colors.border,
                            backgroundColor: value === ic ? colors.incomeBg : colors.background,
                          },
                        ]}
                      >
                        <Ionicons name={ic as keyof typeof Ionicons.glyphMap} size={20} color={value === ic ? colors.primary : colors.textSecondary} />
                      </Pressable>
                    ))}
                  </View>
                )}
              />

              <Text style={[styles.label, { color: colors.textSecondary }]}>Color</Text>
              <Controller
                control={control}
                name="color"
                render={({ field: { value, onChange } }) => (
                  <View style={styles.grid}>
                    {CATEGORY_COLOR_OPTIONS.map((hex) => (
                      <Pressable
                        key={hex}
                        onPress={() => onChange(hex)}
                        style={[
                          styles.colorOption,
                          {
                            backgroundColor: hex,
                            borderWidth: value === hex ? 3 : 0,
                            borderColor: colors.textPrimary,
                          },
                        ]}
                      />
                    ))}
                  </View>
                )}
              />

              <Pressable onPress={handleSubmit(onSave)} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                <Text style={{ color: colors.primaryText, fontWeight: '700', fontSize: 15 }}>Save Category</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Reassign & Delete Modal */}
      <Modal visible={Boolean(reassignSource)} animationType="fade" transparent onRequestClose={() => setReassignSource(null)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>Reassign Transactions</Text>
              <Pressable onPress={() => setReassignSource(null)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody}>
              <Text style={{ color: colors.textSecondary, marginBottom: Spacing.md }}>
                &quot;{reassignSource?.cat.name}&quot; has {reassignSource?.count} transaction(s). Choose a replacement category before deleting:
              </Text>
              {reassignTargets.map((target) => (
                <Pressable
                  key={target.id}
                  onPress={() => void handleReassignAndDelete(target)}
                  style={[styles.targetRow, { borderColor: colors.border }]}
                >
                  <CategoryBadge icon={target.icon} color={target.color} size={32} />
                  <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{target.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: Spacing.md },
  list: { padding: Spacing.lg, gap: Spacing.sm, paddingBottom: 96 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  flex1: { flex: 1 },
  catName: { fontSize: 15, fontWeight: '600' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    margin: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
  },
  addBtnText: { fontSize: 15, fontWeight: '700' },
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
  input: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  iconOption: { width: 42, height: 42, borderRadius: Radius.md, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  colorOption: { width: 34, height: 34, borderRadius: 17 },
  saveBtn: { marginTop: Spacing.xl, paddingVertical: Spacing.md, borderRadius: Radius.md, alignItems: 'center' },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    marginBottom: Spacing.sm,
  },
});
