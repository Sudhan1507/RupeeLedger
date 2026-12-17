import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BarChart, PieChart } from 'react-native-gifted-charts';

import { CategoryBadge } from '@/components/CategoryBadge';
import { DateRangeModal } from '@/components/DateRangeModal';
import { FAB } from '@/components/FAB';
import { TransactionModal } from '@/components/TransactionModal';
import { dashboardService, type DashboardData } from '@/services/dashboardService';
import { useAppStore } from '@/stores/appStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import type { DateRange, DateRangePreset } from '@/types/domain';
import { formatINR, formatINRCompact, paiseToRupeesDecimal } from '@/utils/currency';
import { formatDisplayDate, resolveDateRangePreset } from '@/utils/date';

const PRESETS: { key: DateRangePreset; label: string }[] = [
  { key: 'TODAY', label: 'Today' },
  { key: 'YESTERDAY', label: 'Yesterday' },
  { key: 'THIS_WEEK', label: 'This Week' },
  { key: 'LAST_WEEK', label: 'Last Week' },
  { key: 'THIS_MONTH', label: 'This Month' },
  { key: 'LAST_MONTH', label: 'Last Month' },
  { key: 'THIS_YEAR', label: 'This Year' },
  { key: 'LAST_YEAR', label: 'Last Year' },
  { key: 'CUSTOM', label: 'Custom' },
];

export default function HomeScreen() {
  const { colors } = useTheme();
  const { userId, dataVersion } = useAppStore();

  const [preset, setPreset] = useState<DateRangePreset>('THIS_MONTH');
  const [customRange, setCustomRange] = useState<DateRange>(() =>
    resolveDateRangePreset('THIS_MONTH'),
  );
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [txModalVisible, setTxModalVisible] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const activeRange = useMemo<DateRange>(() => {
    if (preset === 'CUSTOM') return customRange;
    return resolveDateRangePreset(preset);
  }, [preset, customRange]);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!userId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const result = await dashboardService.loadDashboard(userId, activeRange);
        setData(result);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId, activeRange],
  );

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const navigateToCategory = useCallback(
    (categoryId: string) => {
      router.push({
        pathname: '/transactions',
        params: {
          categoryId,
          type: 'EXPENSE',
          startDate: activeRange.startDate,
          endDate: activeRange.endDate,
        },
      });
    },
    [activeRange.startDate, activeRange.endDate],
  );

  const pieData = useMemo(() => {
    if (!data) return [];
    return data.categoryBreakdown.slice(0, 6).map((item) => ({
      value: paiseToRupeesDecimal(item.totalPaise),
      color: item.color,
      text: `${item.percentage}%`,
      onPress: () => navigateToCategory(item.categoryId),
    }));
  }, [data, navigateToCategory]);

  const barData = useMemo(() => {
    if (!data) return [];
    return data.weeklyTrend.map((pt) => ({
      value: paiseToRupeesDecimal(pt.expensePaise),
      label: pt.label,
      frontColor: pt.expensePaise > 0 ? colors.expense : colors.border,
      onPress: () =>
        router.push({
          pathname: '/transactions',
          params: { type: 'EXPENSE', startDate: pt.date, endDate: pt.date },
        }),
    }));
  }, [data, colors.expense, colors.border]);

  const maxWeeklyExpense = useMemo(() => {
    if (!data || data.weeklyTrend.length === 0) return 100;
    const maxVal = Math.max(...data.weeklyTrend.map((p) => paiseToRupeesDecimal(p.expensePaise)));
    return maxVal > 0 ? Math.ceil(maxVal * 1.2) : 100;
  }, [data]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load(true)}
            tintColor={colors.primary}
          />
        }
      >
        {/* Date Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.presetRow}
        >
          {PRESETS.map((p) => {
            const active = preset === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => {
                  if (p.key === 'CUSTOM') {
                    setDateModalVisible(true);
                  } else {
                    setPreset(p.key);
                  }
                }}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: active ? colors.primaryText : colors.textSecondary,
                  }}
                >
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={[styles.rangeLabel, { color: colors.textMuted }]}>
          {formatDisplayDate(activeRange.startDate)} – {formatDisplayDate(activeRange.endDate)}
        </Text>

        {loading || !data ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <>
            {/* Net Cash Flow Hero Card */}
            <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.heroLabel, { color: colors.textSecondary }]}>Net Cash Flow</Text>
              <Text
                style={[
                  styles.heroValue,
                  {
                    color:
                      data.summary.netCashFlowPaise >= 0 ? colors.income : colors.expense,
                  },
                ]}
              >
                {formatINR(data.summary.netCashFlowPaise)}
              </Text>
              <View style={styles.heroSplit}>
                <View style={styles.heroStat}>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Income</Text>
                  <Text style={[styles.statValue, { color: colors.income }]}>
                    {formatINR(data.summary.totalIncomePaise)}
                  </Text>
                </View>
                <View style={[styles.dividerV, { backgroundColor: colors.border }]} />
                <View style={styles.heroStat}>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Expenses</Text>
                  <Text style={[styles.statValue, { color: colors.expense }]}>
                    {formatINR(data.summary.totalExpensePaise)}
                  </Text>
                </View>
              </View>
            </View>

            {/* KPI Grid */}
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Savings Rate</Text>
                <Text style={[styles.kpiValue, { color: colors.textPrimary }]}>
                  {data.summary.savingsRatePercent}%
                </Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Avg Daily Spend</Text>
                <Text style={[styles.kpiValue, { color: colors.textPrimary }]}>
                  {formatINR(data.averageDailyExpensePaise)}
                </Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>This Month</Text>
                <Text style={[styles.kpiValue, { color: colors.expense }]}>
                  {formatINRCompact(data.currentMonthExpensePaise)}
                </Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>vs Last Month</Text>
                <Text
                  style={[
                    styles.kpiValue,
                    {
                      color:
                        data.monthComparison.deltaPaise <= 0 ? colors.income : colors.expense,
                    },
                  ]}
                >
                  {data.monthComparison.deltaPercent !== null
                    ? `${data.monthComparison.deltaPaise > 0 ? '+' : ''}${data.monthComparison.deltaPercent}%`
                    : '—'}
                </Text>
              </View>
            </View>

            {/* Budget Utilization Card */}
            <Pressable
              onPress={() => router.push('/budgets')}
              style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Monthly Budget
                </Text>
                <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '600' }}>
                  Manage
                </Text>
              </View>
              {data.budgetStatus ? (
                <>
                  <View style={styles.budgetRow}>
                    <Text style={[styles.budgetSub, { color: colors.textSecondary }]}>
                      Spent {formatINR(data.budgetStatus.spentPaise)} of{' '}
                      {formatINR(data.budgetStatus.budgetPaise)}
                    </Text>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color:
                          data.budgetStatus.state === 'EXCEEDED'
                            ? colors.danger
                            : data.budgetStatus.state === 'WARNING'
                              ? colors.warning
                              : colors.income,
                      }}
                    >
                      {data.budgetStatus.utilizationPercent}%
                    </Text>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(data.budgetStatus.utilizationPercent, 100)}%`,
                          backgroundColor:
                            data.budgetStatus.state === 'EXCEEDED'
                              ? colors.danger
                              : data.budgetStatus.state === 'WARNING'
                                ? colors.warning
                                : colors.primary,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.budgetRemaining, { color: colors.textMuted }]}>
                    {data.budgetStatus.remainingPaise >= 0
                      ? `Remaining: ${formatINR(data.budgetStatus.remainingPaise)}`
                      : `Exceeded by ${formatINR(Math.abs(data.budgetStatus.remainingPaise))}`}
                  </Text>
                </>
              ) : (
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  No monthly budget set yet. Tap to configure your overall budget.
                </Text>
              )}
            </Pressable>

            {/* Highlights */}
            {(data.highestCategory || data.highestDay) && (
              <View style={styles.kpiGrid}>
                {data.highestCategory && (
                  <Pressable
                    onPress={() => navigateToCategory(data.highestCategory!.categoryId)}
                    style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Top Category</Text>
                    <Text numberOfLines={1} style={[styles.highlightTitle, { color: colors.textPrimary }]}>
                      {data.highestCategory.categoryName}
                    </Text>
                    <Text style={[styles.highlightSub, { color: colors.expense }]}>
                      {formatINR(data.highestCategory.totalPaise)} ({data.highestCategory.percentage}%)
                    </Text>
                  </Pressable>
                )}
                {data.highestDay && (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/transactions',
                        params: {
                          type: 'EXPENSE',
                          startDate: data.highestDay!.date,
                          endDate: data.highestDay!.date,
                        },
                      })
                    }
                    style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Highest Spend Day</Text>
                    <Text style={[styles.highlightTitle, { color: colors.textPrimary }]}>
                      {formatDisplayDate(data.highestDay.date)}
                    </Text>
                    <Text style={[styles.highlightSub, { color: colors.expense }]}>
                      {formatINR(data.highestDay.amountPaise)}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* Weekly Spending Trend Chart */}
            <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginBottom: Spacing.md }]}>
                This Week Spending (Mon–Sun)
              </Text>
              <BarChart
                data={barData}
                barWidth={22}
                spacing={16}
                roundedTop
                noOfSections={4}
                maxValue={maxWeeklyExpense}
                yAxisThickness={0}
                xAxisThickness={1}
                xAxisColor={colors.border}
                yAxisTextStyle={{ color: colors.textMuted, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                rulesColor={colors.border}
                isAnimated
              />
            </View>

            {/* Category-wise Breakdown */}
            <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginBottom: Spacing.md }]}>
                Spending by Category
              </Text>
              {data.categoryBreakdown.length === 0 ? (
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  No expenses recorded for this period.
                </Text>
              ) : (
                <>
                  <View style={styles.pieWrap}>
                    <PieChart
                      data={pieData}
                      donut
                      radius={78}
                      innerRadius={48}
                      innerCircleColor={colors.surface}
                      centerLabelComponent={() => (
                        <View style={styles.pieCenter}>
                          <Text style={{ fontSize: 10, color: colors.textMuted }}>Expenses</Text>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textPrimary }}>
                            {formatINRCompact(data.summary.totalExpensePaise)}
                          </Text>
                        </View>
                      )}
                    />
                  </View>
                  <View style={styles.catList}>
                    {data.categoryBreakdown.slice(0, 6).map((item) => (
                      <Pressable
                        key={item.categoryId}
                        onPress={() => navigateToCategory(item.categoryId)}
                        style={styles.catRow}
                      >
                        <CategoryBadge icon={item.icon} color={item.color} size={32} />
                        <Text numberOfLines={1} style={[styles.catName, { color: colors.textPrimary }]}>
                          {item.categoryName}
                        </Text>
                        <Text style={[styles.catPct, { color: colors.textMuted }]}>
                          {item.percentage}%
                        </Text>
                        <Text style={[styles.catAmt, { color: colors.textPrimary }]}>
                          {formatINR(item.totalPaise)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
            </View>

            {/* Recent Transactions */}
            <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Recent Transactions
                </Text>
                <Pressable onPress={() => router.push('/transactions')}>
                  <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '600' }}>
                    View All
                  </Text>
                </Pressable>
              </View>
              {data.recentTransactions.length === 0 ? (
                <View style={styles.emptyMini}>
                  <Ionicons name="add-circle-outline" size={28} color={colors.textMuted} />
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                    Tap + below to add your first transaction.
                  </Text>
                </View>
              ) : (
                data.recentTransactions.map((tx) => {
                  const isExpense = tx.type === 'EXPENSE';
                  return (
                    <View key={tx.id} style={styles.recentRow}>
                      <CategoryBadge icon={tx.categoryIcon} color={tx.categoryColor} size={34} />
                      <View style={styles.flex1}>
                        <Text numberOfLines={1} style={[styles.recentTitle, { color: colors.textPrimary }]}>
                          {tx.description || tx.categoryName}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          {formatDisplayDate(tx.transactionDate)}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '700',
                          color: isExpense ? colors.expense : colors.income,
                        }}
                      >
                        {isExpense ? '-' : '+'}
                        {formatINR(tx.amountPaise)}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>

      <FAB onPress={() => setTxModalVisible(true)} />

      <TransactionModal visible={txModalVisible} onClose={() => setTxModalVisible(false)} />
      <DateRangeModal
        visible={dateModalVisible}
        initialRange={activeRange}
        onApply={(range) => {
          setCustomRange(range);
          setPreset('CUSTOM');
        }}
        onClose={() => setDateModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.md },
  presetRow: { gap: Spacing.xs, paddingBottom: Spacing.xs },
  presetChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  rangeLabel: { fontSize: 12, fontWeight: '500' },
  loadingWrap: { paddingVertical: 80, alignItems: 'center' },
  heroCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  heroLabel: { fontSize: 13, fontWeight: '600' },
  heroValue: { fontSize: 32, fontWeight: '800', marginTop: 4 },
  heroSplit: {
    flexDirection: 'row',
    marginTop: Spacing.lg,
    width: '100%',
    alignItems: 'center',
  },
  heroStat: { flex: 1, alignItems: 'center' },
  statLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  statValue: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  dividerV: { width: 1, height: 32 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  kpiCard: {
    width: '48.5%',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
  },
  kpiLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  kpiValue: { fontSize: 18, fontWeight: '700', marginTop: 4 },
  highlightTitle: { fontSize: 15, fontWeight: '700', marginTop: 4 },
  highlightSub: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  sectionCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  budgetRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.xs },
  budgetSub: { fontSize: 13 },
  progressTrack: { height: 10, borderRadius: Radius.full, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: Radius.full },
  budgetRemaining: { fontSize: 12, marginTop: Spacing.xs },
  pieWrap: { alignItems: 'center', marginVertical: Spacing.sm },
  pieCenter: { alignItems: 'center' },
  catList: { marginTop: Spacing.md, gap: Spacing.sm },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  catName: { flex: 1, fontSize: 14, fontWeight: '600' },
  catPct: { fontSize: 12, width: 42, textAlign: 'right' },
  catAmt: { fontSize: 14, fontWeight: '700', minWidth: 72, textAlign: 'right' },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 6 },
  flex1: { flex: 1 },
  recentTitle: { fontSize: 14, fontWeight: '600' },
  emptyMini: { alignItems: 'center', paddingVertical: Spacing.lg, gap: Spacing.xs },
});
