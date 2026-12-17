import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CategoryBadge } from '@/components/CategoryBadge';
import type { CategoryRow, TransactionRow } from '@/db/schema';
import { categoryService } from '@/services/categoryService';
import { transactionService } from '@/services/transactionService';
import { useAppStore } from '@/stores/appStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import type { PaymentMethod, TransactionType } from '@/types/domain';
import { paiseToRupeesDecimal } from '@/utils/currency';
import { getCurrentTimeIST, getTodayIST } from '@/utils/date';
import {
  PAYMENT_METHODS,
  transactionFormSchema,
  type TransactionFormValues,
} from '@/validation/transaction';

interface TransactionModalProps {
  visible: boolean;
  onClose: () => void;
  editingTransaction?: TransactionRow | null;
  defaultType?: TransactionType;
  onSaved?: () => void;
}

export function TransactionModal({
  visible,
  onClose,
  editingTransaction,
  defaultType = 'EXPENSE',
  onSaved,
}: TransactionModalProps) {
  const { colors } = useTheme();
  const { userId, deviceId, bumpDataVersion } = useAppStore();
  const [entryMode, setEntryMode] = useState<'QUICK' | 'DETAILED'>('QUICK');
  const [allCategories, setAllCategories] = useState<CategoryRow[]>([]);
  const [saving, setSaving] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      type: defaultType,
      amount: '',
      categoryId: '',
      transactionDate: getTodayIST(),
      transactionTime: getCurrentTimeIST().slice(0, 5),
      paymentMethod: 'UPI',
      description: '',
      notes: '',
    },
  });

  const selectedType = watch('type');
  const selectedCategoryId = watch('categoryId');

  const filteredCategories = useMemo(
    () => allCategories.filter((c) => c.type === selectedType && c.isActive),
    [allCategories, selectedType],
  );

  useEffect(() => {
    if (!visible) return;
    categoryService
      .list({ activeOnly: false })
      .then((cats) => {
        setAllCategories(cats);
      })
      .catch(() => {
        Alert.alert('Error', 'Unable to load categories.');
      });
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    if (editingTransaction) {
      setEntryMode(
        editingTransaction.notes || editingTransaction.paymentMethod || editingTransaction.transactionTime
          ? 'DETAILED'
          : 'QUICK',
      );
      reset({
        type: editingTransaction.type as TransactionType,
        amount: paiseToRupeesDecimal(editingTransaction.amountPaise).toString(),
        categoryId: editingTransaction.categoryId,
        transactionDate: editingTransaction.transactionDate,
        transactionTime: editingTransaction.transactionTime?.slice(0, 5) ?? '',
        paymentMethod: (editingTransaction.paymentMethod as PaymentMethod) ?? 'UPI',
        description: editingTransaction.description ?? '',
        notes: editingTransaction.notes ?? '',
      });
    } else {
      setEntryMode('QUICK');
      reset({
        type: defaultType,
        amount: '',
        categoryId: '',
        transactionDate: getTodayIST(),
        transactionTime: getCurrentTimeIST().slice(0, 5),
        paymentMethod: 'UPI',
        description: '',
        notes: '',
      });
    }
  }, [visible, editingTransaction, defaultType, reset]);

  // Keep category selection valid when switching Expense <-> Income
  useEffect(() => {
    if (!visible || filteredCategories.length === 0) return;
    const stillValid = filteredCategories.some((c) => c.id === selectedCategoryId);
    if (!stillValid) {
      const first = filteredCategories[0];
      if (first) {
        setValue('categoryId', first.id);
      }
    }
  }, [visible, filteredCategories, selectedCategoryId, setValue]);

  const onSubmit = async (values: TransactionFormValues) => {
    if (!userId || !deviceId) {
      Alert.alert('Not Ready', 'Local database is still initializing.');
      return;
    }

    setSaving(true);
    try {
      const payload: TransactionFormValues =
        entryMode === 'QUICK'
          ? {
              ...values,
              transactionTime: '',
              paymentMethod: null,
              notes: '',
            }
          : values;

      if (editingTransaction) {
        await transactionService.update(editingTransaction.id, payload);
      } else {
        await transactionService.create(userId, deviceId, payload);
      }
      bumpDataVersion();
      onSaved?.();
      onClose();
    } catch (error: unknown) {
      Alert.alert(
        'Save Failed',
        error instanceof Error ? error.message : 'Unable to save transaction.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
            </Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {/* Entry Mode Switch */}
            <View style={[styles.segmented, { backgroundColor: colors.surfaceElevated }]}>
              {(['QUICK', 'DETAILED'] as const).map((mode) => {
                const active = entryMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => setEntryMode(mode)}
                    style={[
                      styles.segmentBtn,
                      active && { backgroundColor: colors.surface },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        { color: active ? colors.textPrimary : colors.textSecondary },
                      ]}
                    >
                      {mode === 'QUICK' ? 'Quick Entry' : 'Detailed'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Type Toggle */}
            <Controller
              control={control}
              name="type"
              render={({ field: { value, onChange } }) => (
                <View style={styles.typeRow}>
                  {(['EXPENSE', 'INCOME'] as const).map((type) => {
                    const active = value === type;
                    const tint = type === 'EXPENSE' ? colors.expense : colors.income;
                    const bg = type === 'EXPENSE' ? colors.expenseBg : colors.incomeBg;
                    return (
                      <Pressable
                        key={type}
                        onPress={() => onChange(type)}
                        style={[
                          styles.typeBtn,
                          {
                            borderColor: active ? tint : colors.border,
                            backgroundColor: active ? bg : colors.background,
                          },
                        ]}
                      >
                        <Ionicons
                          name={type === 'EXPENSE' ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'}
                          size={18}
                          color={active ? tint : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.typeText,
                            { color: active ? tint : colors.textSecondary },
                          ]}
                        >
                          {type === 'EXPENSE' ? 'Expense' : 'Income'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            />

            {/* Amount */}
            <Text style={[styles.label, { color: colors.textSecondary }]}>Amount (₹)</Text>
            <Controller
              control={control}
              name="amount"
              render={({ field: { value, onChange, onBlur } }) => (
                <View
                  style={[
                    styles.amountWrap,
                    {
                      backgroundColor: colors.background,
                      borderColor: errors.amount ? colors.danger : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.currencySymbol, { color: colors.textPrimary }]}>₹</Text>
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="0.00"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    style={[styles.amountInput, { color: colors.textPrimary }]}
                  />
                </View>
              )}
            />
            {errors.amount && (
              <Text style={[styles.errorText, { color: colors.danger }]}>{errors.amount.message}</Text>
            )}

            {/* Category Selector */}
            <Text style={[styles.label, { color: colors.textSecondary }]}>Category</Text>
            <Controller
              control={control}
              name="categoryId"
              render={({ field: { value, onChange } }) => (
                <View style={styles.categoryGrid}>
                  {filteredCategories.map((cat) => {
                    const active = value === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => onChange(cat.id)}
                        style={[
                          styles.categoryChip,
                          {
                            borderColor: active ? cat.color : colors.border,
                            backgroundColor: active ? `${cat.color}18` : colors.background,
                          },
                        ]}
                      >
                        <CategoryBadge icon={cat.icon} color={cat.color} size={28} />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.categoryChipText,
                            { color: active ? colors.textPrimary : colors.textSecondary },
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            />
            {errors.categoryId && (
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {errors.categoryId.message}
              </Text>
            )}

            {/* Date */}
            <View style={styles.row}>
              <View style={styles.flex1}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Date (YYYY-MM-DD)</Text>
                <Controller
                  control={control}
                  name="transactionDate"
                  render={({ field: { value, onChange } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="2026-12-17"
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.background,
                          borderColor: errors.transactionDate ? colors.danger : colors.border,
                          color: colors.textPrimary,
                        },
                      ]}
                    />
                  )}
                />
                {errors.transactionDate && (
                  <Text style={[styles.errorText, { color: colors.danger }]}>
                    {errors.transactionDate.message}
                  </Text>
                )}
              </View>

              {entryMode === 'DETAILED' && (
                <View style={styles.timeCol}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>Time (HH:mm)</Text>
                  <Controller
                    control={control}
                    name="transactionTime"
                    render={({ field: { value, onChange } }) => (
                      <TextInput
                        value={value ?? ''}
                        onChangeText={onChange}
                        placeholder="14:30"
                        placeholderTextColor={colors.textMuted}
                        style={[
                          styles.input,
                          {
                            backgroundColor: colors.background,
                            borderColor: errors.transactionTime ? colors.danger : colors.border,
                            color: colors.textPrimary,
                          },
                        ]}
                      />
                    )}
                  />
                </View>
              )}
            </View>

            {/* Description */}
            <Text style={[styles.label, { color: colors.textSecondary }]}>Description (optional)</Text>
            <Controller
              control={control}
              name="description"
              render={({ field: { value, onChange } }) => (
                <TextInput
                  value={value ?? ''}
                  onChangeText={onChange}
                  placeholder="e.g., Lunch at cafe"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                />
              )}
            />

            {/* Detailed Fields */}
            {entryMode === 'DETAILED' && (
              <>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Payment Method</Text>
                <Controller
                  control={control}
                  name="paymentMethod"
                  render={({ field: { value, onChange } }) => (
                    <View style={styles.pmRow}>
                      {PAYMENT_METHODS.map((pm) => {
                        const active = value === pm.value;
                        return (
                          <Pressable
                            key={pm.value}
                            onPress={() => onChange(pm.value)}
                            style={[
                              styles.pmChip,
                              {
                                borderColor: active ? colors.primary : colors.border,
                                backgroundColor: active ? colors.incomeBg : colors.background,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.pmText,
                                { color: active ? colors.primary : colors.textSecondary },
                              ]}
                            >
                              {pm.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                />

                <Text style={[styles.label, { color: colors.textSecondary }]}>Notes (optional)</Text>
                <Controller
                  control={control}
                  name="notes"
                  render={({ field: { value, onChange } }) => (
                    <TextInput
                      value={value ?? ''}
                      onChangeText={onChange}
                      placeholder="Additional details..."
                      placeholderTextColor={colors.textMuted}
                      multiline
                      numberOfLines={3}
                      style={[
                        styles.input,
                        styles.notesInput,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                          color: colors.textPrimary,
                        },
                      ]}
                    />
                  )}
                />
              </>
            )}

            <Pressable
              onPress={handleSubmit(onSubmit)}
              disabled={saving}
              style={[
                styles.saveBtn,
                { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.saveBtnText, { color: colors.primaryText }]}>
                {saving
                  ? 'Saving...'
                  : editingTransaction
                    ? 'Save Changes'
                    : 'Save Transaction'}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '92%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    padding: 4,
    marginBottom: Spacing.lg,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  typeRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  typeText: {
    fontSize: 15,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    height: 54,
  },
  currencySymbol: {
    fontSize: 22,
    fontWeight: '700',
    marginRight: Spacing.sm,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '700',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    maxWidth: '48%',
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  flex1: {
    flex: 1,
  },
  timeCol: {
    width: 110,
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: 15,
  },
  notesInput: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  pmRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  pmChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  pmText: {
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
  },
  saveBtn: {
    marginTop: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
