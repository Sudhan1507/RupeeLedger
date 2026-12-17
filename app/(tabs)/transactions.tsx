import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CategoryBadge } from '@/components/CategoryBadge';
import { FAB } from '@/components/FAB';
import { TransactionModal } from '@/components/TransactionModal';
import type { CategoryRow, TransactionRow } from '@/db/schema';
import type { TransactionSort, TransactionWithCategory } from '@/repositories/transactionRepository';
import { categoryService } from '@/services/categoryService';
import { summarizeTransactions, transactionService } from '@/services/transactionService';
import { useAppStore } from '@/stores/appStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import type { PaymentMethod, TransactionType } from '@/types/domain';
import { formatINR } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import { PAYMENT_METHODS } from '@/validation/transaction';

const SORT_OPTIONS: { value: TransactionSort; label: string }[] = [
  { value: 'DATE_DESC', label: 'Newest' },
  { value: 'DATE_ASC', label: 'Oldest' },
  { value: 'AMOUNT_DESC', label: 'Highest ₹' },
  { value: 'AMOUNT_ASC', label: 'Lowest ₹' },
];

export default function TransactionsScreen() {
  const { colors } = useTheme();
  const { userId, deviceId, dataVersion, bumpDataVersion } = useAppStore();
  const params = useLocalSearchParams<{
    categoryId?: string;
    type?: TransactionType;
    startDate?: string;
    endDate?: string;
  }>();

  const [items, setItems] = useState<TransactionWithCategory[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [typeFilter, setTypeFilter] = useState<TransactionType | undefined>(params.type);
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>(params.categoryId);
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | undefined>(undefined);
  const [startDateFilter, setStartDateFilter] = useState<string | undefined>(params.startDate);
  const [endDateFilter, setEndDateFilter] = useState<string | undefined>(params.endDate);
  const [sort, setSort] = useState<TransactionSort>('DATE_DESC');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRow | null>(null);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Sync incoming navigation params from Dashboard/Reports taps
  useEffect(() => {
    if (params.categoryId !== undefined) setCategoryFilter(params.categoryId || undefined);
    if (params.type !== undefined) setTypeFilter(params.type || undefined);
    if (params.startDate !== undefined) setStartDateFilter(params.startDate || undefined);
    if (params.endDate !== undefined) setEndDateFilter(params.endDate || undefined);
  }, [params.categoryId, params.type, params.startDate, params.endDate]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [txList, catList] = await Promise.all([
        transactionService.list({
          userId: userId ?? undefined,
          type: typeFilter,
          categoryId: categoryFilter,
          paymentMethod: paymentFilter,
          startDate: startDateFilter,
          endDate: endDateFilter,
          search,
          sort,
        }),
        categoryService.list({ activeOnly: false }),
      ]);
      setItems(txList);
      setCategories(catList);
    } catch {
      Alert.alert('Error', 'Unable to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [
    userId,
    typeFilter,
    categoryFilter,
    paymentFilter,
    startDateFilter,
    endDateFilter,
    search,
    sort,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData, dataVersion]);

  const totals = useMemo(() => summarizeTransactions(items), [items]);

  const hasActiveFilters = Boolean(
    typeFilter || categoryFilter || paymentFilter || startDateFilter || endDateFilter,
  );

  const clearFilters = () => {
    setTypeFilter(undefined);
    setCategoryFilter(undefined);
    setPaymentFilter(undefined);
    setStartDateFilter(undefined);
    setEndDateFilter(undefined);
    setSearch('');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (next.size === 0) setSelectionMode(false);
      return next;
    });
  };

  const handleBulkDelete = () => {
    const count = selectedIds.size;
    if (count === 0) return;
    Alert.alert(
      'Delete Transactions',
      `Delete ${count} selected transaction${count === 1 ? '' : 's'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await transactionService.bulkDelete(Array.from(selectedIds));
            setSelectedIds(new Set());
            setSelectionMode(false);
            bumpDataVersion();
          },
        },
      ],
    );
  };

  const openActions = (tx: TransactionWithCategory) => {
    if (selectionMode) {
      toggleSelect(tx.id);
      return;
    }
    Alert.alert(
      tx.description || tx.categoryName,
      `${formatINR(tx.amountPaise)} • ${formatDisplayDate(tx.transactionDate)}`,
      [
        {
          text: 'Edit',
          onPress: () => {
            setEditingTx(tx);
            setModalVisible(true);
          },
        },
        {
          text: 'Duplicate (Today)',
          onPress: async () => {
            if (!userId || !deviceId) return;
            await transactionService.duplicate(userId, deviceId, tx);
            bumpDataVersion();
          },
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Confirm Delete', 'Remove this transaction?', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                  await transactionService.delete(tx.id);
                  bumpDataVersion();
                },
              },
            ]);
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search & Toolbar */}
      <View style={[styles.searchRow, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={[styles.searchBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search description, category, notes..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={() => setShowFilters((v) => !v)}
          style={[
            styles.iconBtn,
            {
              backgroundColor: showFilters || hasActiveFilters ? colors.incomeBg : colors.background,
              borderColor: showFilters || hasActiveFilters ? colors.primary : colors.border,
            },
          ]}
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={showFilters || hasActiveFilters ? colors.primary : colors.textSecondary}
          />
        </Pressable>
        <Pressable
          onPress={() => router.push('/categories')}
          style={[styles.iconBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
        >
          <Ionicons name="pricetags-outline" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      {/* Collapsible Filter Panel */}
      {showFilters && (
        <View style={[styles.filterPanel, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(['ALL', 'EXPENSE', 'INCOME'] as const).map((t) => {
              const active = t === 'ALL' ? !typeFilter : typeFilter === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setTypeFilter(t === 'ALL' ? undefined : t)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: active ? colors.primaryText : colors.textSecondary }}>
                    {t === 'ALL' ? 'All Types' : t === 'EXPENSE' ? 'Expense' : 'Income'}
                  </Text>
                </Pressable>
              );
            })}
            {SORT_OPTIONS.map((opt) => {
              const active = sort === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setSort(opt.value)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.surfaceElevated : colors.background,
                      borderColor: active ? colors.textPrimary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textPrimary }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {categories.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryFilter(active ? undefined : cat.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? `${cat.color}25` : colors.background,
                      borderColor: active ? cat.color : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, color: active ? colors.textPrimary : colors.textSecondary }}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {PAYMENT_METHODS.map((pm) => {
              const active = paymentFilter === pm.value;
              return (
                <Pressable
                  key={pm.value}
                  onPress={() => setPaymentFilter(active ? undefined : pm.value)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.incomeBg : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, color: active ? colors.primary : colors.textSecondary }}>
                    {pm.label}
                  </Text>
                </Pressable>
              );
            })}
            {hasActiveFilters && (
              <Pressable onPress={clearFilters} style={[styles.chip, { borderColor: colors.danger }]}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.danger }}>Clear All</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      )}

      {/* Selection Bar or Summary Strip */}
      {selectionMode ? (
        <View style={[styles.selectionBar, { backgroundColor: colors.surfaceElevated }]}>
          <Text style={[styles.selectionText, { color: colors.textPrimary }]}>
            {selectedIds.size} selected
          </Text>
          <View style={styles.rowGap}>
            <Pressable
              onPress={() => {
                setSelectedIds(new Set());
                setSelectionMode(false);
              }}
            >
              <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleBulkDelete}>
              <Text style={{ color: colors.danger, fontWeight: '700' }}>Delete</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={[styles.summaryStrip, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <View style={styles.summaryCol}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Income</Text>
            <Text style={[styles.summaryVal, { color: colors.income }]}>
              {formatINR(totals.totalIncomePaise)}
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Expense</Text>
            <Text style={[styles.summaryVal, { color: colors.expense }]}>
              {formatINR(totals.totalExpensePaise)}
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Net</Text>
            <Text
              style={[
                styles.summaryVal,
                { color: totals.netCashFlowPaise >= 0 ? colors.income : colors.expense },
              ]}
            >
              {formatINR(totals.netCashFlowPaise)}
            </Text>
          </View>
        </View>
      )}

      {/* Transaction List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={48} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No transactions yet</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                {hasActiveFilters || search
                  ? 'Try adjusting your search or filters.'
                  : 'Tap the + button to record your first income or expense.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isExpense = item.type === 'EXPENSE';
            const selected = selectedIds.has(item.id);
            return (
              <Pressable
                onPress={() => openActions(item)}
                onLongPress={() => {
                  setSelectionMode(true);
                  toggleSelect(item.id);
                }}
                style={[
                  styles.txRow,
                  {
                    backgroundColor: selected ? colors.incomeBg : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <CategoryBadge icon={item.categoryIcon} color={item.categoryColor} size={42} />
                <View style={styles.txInfo}>
                  <Text numberOfLines={1} style={[styles.txTitle, { color: colors.textPrimary }]}>
                    {item.description || item.categoryName}
                  </Text>
                  <Text style={[styles.txMeta, { color: colors.textSecondary }]}>
                    {item.categoryName} • {formatDisplayDate(item.transactionDate)}
                    {item.paymentMethod ? ` • ${item.paymentMethod.replace('_', ' ')}` : ''}
                  </Text>
                </View>
                <Text style={[styles.txAmount, { color: isExpense ? colors.expense : colors.income }]}>
                  {isExpense ? '-' : '+'}
                  {formatINR(item.amountPaise)}
                </Text>
              </Pressable>
            );
          }}
        />
      )}

      <FAB
        onPress={() => {
          setEditingTx(null);
          setModalVisible(true);
        }}
      />

      <TransactionModal
        visible={modalVisible}
        editingTransaction={editingTx}
        onClose={() => {
          setModalVisible(false);
          setEditingTx(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    height: 40,
    gap: Spacing.xs,
  },
  searchInput: { flex: 1, fontSize: 14 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterPanel: {
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    gap: Spacing.xs,
  },
  chipRow: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  summaryStrip: {
    flexDirection: 'row',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
  },
  summaryCol: { flex: 1, alignItems: 'center' },
  summaryLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  summaryVal: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  selectionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  selectionText: { fontSize: 15, fontWeight: '700' },
  rowGap: { flexDirection: 'row', gap: Spacing.xl },
  listContent: { padding: Spacing.lg, paddingBottom: 96, gap: Spacing.sm },
  emptyContainer: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xxl },
  emptyState: { alignItems: 'center', gap: Spacing.sm },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptySubtitle: { fontSize: 13, textAlign: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  txInfo: { flex: 1 },
  txTitle: { fontSize: 15, fontWeight: '600' },
  txMeta: { fontSize: 12, marginTop: 2 },
  txAmount: { fontSize: 15, fontWeight: '700' },
});
