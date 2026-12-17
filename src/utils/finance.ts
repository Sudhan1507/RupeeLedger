/**
 * Pure integer-paise financial calculation helpers.
 * Zero database or React Native runtime dependencies.
 */

export interface FinancialSummary {
  totalIncomePaise: number;
  totalExpensePaise: number;
  netCashFlowPaise: number;
  savingsRatePercent: number;
}

export function summarizeTransactions(
  rows: readonly { type: string; amountPaise: number }[],
): FinancialSummary {
  let totalIncomePaise = 0;
  let totalExpensePaise = 0;

  for (const row of rows) {
    if (row.type === 'INCOME') {
      totalIncomePaise += row.amountPaise;
    } else if (row.type === 'EXPENSE') {
      totalExpensePaise += row.amountPaise;
    }
  }

  const netCashFlowPaise = totalIncomePaise - totalExpensePaise;
  const savingsRatePercent =
    totalIncomePaise > 0
      ? Math.round((netCashFlowPaise * 1000) / totalIncomePaise) / 10
      : 0;

  return {
    totalIncomePaise,
    totalExpensePaise,
    netCashFlowPaise,
    savingsRatePercent,
  };
}
