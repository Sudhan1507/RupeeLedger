import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { CategoryBadge } from '@/components/CategoryBadge';
import { DateRangeModal } from '@/components/DateRangeModal';
import { reportService, type ReportMode, type ReportResult } from '@/services/reportService';
import { useAppStore } from '@/stores/appStore';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import type { DateRange } from '@/types/domain';
import { formatINR, paiseToRupeesDecimal } from '@/utils/currency';
import { formatDisplayDate, resolveDateRangePreset } from '@/utils/date';

const MODES: { key: ReportMode; label: string }[] = [
  { key: 'DAILY', label: 'Daily' },
  { key: 'WEEKLY', label: 'Weekly' },
  { key: 'MONTHLY', label: 'Monthly' },
  { key: 'YEARLY', label: 'Yearly' },
  { key: 'CUSTOM', label: 'Custom' },
  { key: 'COMPARE', label: 'Compare' },
];

export default function ReportsScreen() {
  const { colors } = useTheme();
  const { userId, dataVersion } = useAppStore();
  const [mode, setMode] = useState<ReportMode>('MONTHLY');
  const [customRange, setCustomRange] = useState<DateRange>(() =>
    resolveDateRangePreset('THIS_MONTH'),
  );
  const [compareA, setCompareA] = useState<DateRange>(() => resolveDateRangePreset('THIS_MONTH'));
  const [compareB, setCompareB] = useState<DateRange>(() => resolveDateRangePreset('LAST_MONTH'));
  const [rangePickerTarget, setRangePickerTarget] = useState<'CUSTOM' | 'A' | 'B' | null>(null);

  const [report, setReport] = useState<ReportResult | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const result = await reportService.generate({
        userId,
        mode,
        customRange,
        compareRangeA: compareA,
        compareRangeB: compareB,
      });
      setReport(result);
    } finally {
      setLoading(false);
    }
  }, [userId, mode, customRange, compareA, compareB]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const chartData = useMemo(() => {
    if (!report) return [];
    if (report.mode === 'YEARLY') {
      return report.monthlyBuckets.map((m) => ({
        value: paiseToRupeesDecimal(m.expensePaise),
        label: m.label,
        frontColor: m.expensePaise > 0 ? colors.expense : colors.border,
      }));
    }
    return report.dailyTrend.slice(-14).map((d) => ({
      value: paiseToRupeesDecimal(d.expensePaise),
      label: d.label,
      frontColor: d.expensePaise > 0 ? colors.primary : colors.border,
    }));
  }, [report, colors.expense, colors.primary, colors.border]);

  const chartMax = useMemo(() => {
    const maxVal = chartData.reduce((m, d) => Math.max(m, d.value), 0);
    return maxVal > 0 ? Math.ceil(maxVal * 1.2) : 100;
  }, [chartData]);

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Mode Switcher */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeRow}>
        {MODES.map((m) => {
          const active = mode === m.key;
          return (
            <Pressable
              key={m.key}
              onPress={() => {
                setMode(m.key);
                if (m.key === 'CUSTOM') setRangePickerTarget('CUSTOM');
              }}
              style={[
                styles.modeChip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: active ? colors.primaryText : colors.textSecondary,
                }}
              >
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {mode === 'COMPARE' && (
        <View style={styles.comparePickers}>
          <Pressable
            onPress={() => setRangePickerTarget('A')}
            style={[styles.rangeBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={{ fontSize: 11, color: colors.textMuted }}>Period A</Text>
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textPrimary }}>
              {formatDisplayDate(compareA.startDate)} – {formatDisplayDate(compareA.endDate)}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setRangePickerTarget('B')}
            style={[styles.rangeBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={{ fontSize: 11, color: colors.textMuted }}>Period B</Text>
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textPrimary }}>
              {formatDisplayDate(compareB.startDate)} – {formatDisplayDate(compareB.endDate)}
            </Text>
          </Pressable>
        </View>
      )}

      {loading || !report ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <>
          <Text style={[styles.periodText, { color: colors.textMuted }]}>
            {formatDisplayDate(report.range.startDate)} – {formatDisplayDate(report.range.endDate)}
          </Text>

          {/* Summary KPIs */}
          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Income</Text>
              <Text style={[styles.kpiVal, { color: colors.income }]}>
                {formatINR(report.summary.totalIncomePaise)}
              </Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Expenses</Text>
              <Text style={[styles.kpiVal, { color: colors.expense }]}>
                {formatINR(report.summary.totalExpensePaise)}
              </Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Net Cash Flow</Text>
              <Text
                style={[
                  styles.kpiVal,
                  { color: report.summary.netCashFlowPaise >= 0 ? colors.income : colors.expense },
                ]}
              >
                {formatINR(report.summary.netCashFlowPaise)}
              </Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Savings Rate</Text>
              <Text style={[styles.kpiVal, { color: colors.textPrimary }]}>
                {report.summary.savingsRatePercent}%
              </Text>
            </View>
          </View>

          {/* Period Comparison */}
          {report.expenseComparison && report.previousSummary && (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Period Comparison</Text>
              <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 4 }}>
                Previous Expenses: {formatINR(report.previousSummary.totalExpensePaise)}
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '700',
                  marginTop: 4,
                  color: report.expenseComparison.deltaPaise <= 0 ? colors.income : colors.expense,
                }}
              >
                Difference: {report.expenseComparison.deltaPaise > 0 ? '+' : ''}
                {formatINR(report.expenseComparison.deltaPaise)}
                {report.expenseComparison.deltaPercent !== null
                  ? ` (${report.expenseComparison.deltaPaise > 0 ? '+' : ''}${report.expenseComparison.deltaPercent}%)`
                  : ''}
              </Text>
            </View>
          )}

          {/* Trend Chart */}
          {chartData.length > 0 && (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary, marginBottom: Spacing.md }]}>
                {report.mode === 'YEARLY' ? 'Month-wise Expenditure' : 'Spending Trend'}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <BarChart
                  data={chartData}
                  barWidth={20}
                  spacing={14}
                  roundedTop
                  noOfSections={4}
                  maxValue={chartMax}
                  yAxisThickness={0}
                  xAxisThickness={1}
                  xAxisColor={colors.border}
                  yAxisTextStyle={{ color: colors.textMuted, fontSize: 10 }}
                  xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 10 }}
                  rulesColor={colors.border}
                />
              </ScrollView>
              {report.mode === 'YEARLY' && (report.highestMonth || report.lowestMonth) && (
                <View style={styles.monthHighlights}>
                  {report.highestMonth && (
                    <Text style={{ fontSize: 12, color: colors.expense }}>
                      Highest: {report.highestMonth.label} ({formatINR(report.highestMonth.expensePaise)})
                    </Text>
                  )}
                  {report.lowestMonth && (
                    <Text style={{ fontSize: 12, color: colors.income }}>
                      Lowest: {report.lowestMonth.label} ({formatINR(report.lowestMonth.expensePaise)})
                    </Text>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Rule-Based Financial Insights */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary, marginBottom: Spacing.sm }]}>
              Financial Insights
            </Text>
            {report.insights.map((ins) => (
              <View key={ins.id} style={styles.insightRow}>
                <Ionicons
                  name={
                    ins.tone === 'warning'
                      ? 'alert-circle-outline'
                      : ins.tone === 'positive'
                        ? 'checkmark-circle-outline'
                        : 'information-circle-outline'
                  }
                  size={18}
                  color={
                    ins.tone === 'warning'
                      ? colors.warning
                      : ins.tone === 'positive'
                        ? colors.income
                        : colors.primary
                  }
                />
                <Text style={[styles.insightText, { color: colors.textSecondary }]}>
                  {ins.message}
                </Text>
              </View>
            ))}
          </View>

          {/* Category Breakdown */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary, marginBottom: Spacing.sm }]}>
              Category Breakdown
            </Text>
            {report.categoryBreakdown.length === 0 ? (
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>No expense data.</Text>
            ) : (
              report.categoryBreakdown.map((item) => (
                <View key={item.categoryId} style={styles.catRow}>
                  <CategoryBadge icon={item.icon} color={item.color} size={32} />
                  <Text style={[styles.catName, { color: colors.textPrimary }]}>{item.categoryName}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.percentage}%</Text>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary, minWidth: 74, textAlign: 'right' }}>
                    {formatINR(item.totalPaise)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}

      <DateRangeModal
        visible={rangePickerTarget !== null}
        initialRange={
          rangePickerTarget === 'A'
            ? compareA
            : rangePickerTarget === 'B'
              ? compareB
              : customRange
        }
        onApply={(range) => {
          if (rangePickerTarget === 'A') setCompareA(range);
          else if (rangePickerTarget === 'B') setCompareB(range);
          else setCustomRange(range);
        }}
        onClose={() => setRangePickerTarget(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 40, gap: Spacing.md },
  modeRow: { gap: Spacing.xs },
  modeChip: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.full, borderWidth: 1 },
  comparePickers: { flexDirection: 'row', gap: Spacing.sm },
  rangeBtn: { flex: 1, padding: Spacing.sm, borderRadius: Radius.md, borderWidth: 1 },
  periodText: { fontSize: 12, fontWeight: '500' },
  center: { paddingVertical: 60, alignItems: 'center' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  kpiCard: { width: '48.5%', padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1 },
  kpiLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  kpiVal: { fontSize: 17, fontWeight: '700', marginTop: 4 },
  card: { padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  monthHighlights: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.md },
  insightRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, marginTop: 6 },
  insightText: { flex: 1, fontSize: 13, lineHeight: 19 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 6 },
  catName: { flex: 1, fontSize: 14, fontWeight: '600' },
});
