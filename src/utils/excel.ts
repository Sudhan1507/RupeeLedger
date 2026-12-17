import ExcelJS from 'exceljs';

import type { PaymentMethod, TransactionType } from '@/types/domain';
import { computePercentage, paiseToRupeesDecimal, rupeesToPaise } from '@/utils/currency';

export interface ExportTransactionRecord {
  transactionDate: string;
  type: TransactionType;
  categoryName: string;
  description: string | null;
  paymentMethod: string | null;
  amountPaise: number;
  notes?: string | null;
}

export interface ParsedImportRow {
  rowNumber: number;
  transactionDate: string;
  type: TransactionType;
  categoryName: string;
  description: string;
  paymentMethod: PaymentMethod | null;
  amountPaise: number;
  isDuplicate: boolean;
}

export interface InvalidImportRow {
  rowNumber: number;
  reason: string;
}

export interface ImportPreviewResult {
  validRows: ParsedImportRow[];
  duplicateRows: ParsedImportRow[];
  invalidRows: InvalidImportRow[];
}

const VALID_PAYMENT_METHODS = new Set<string>([
  'UPI',
  'CASH',
  'DEBIT_CARD',
  'CREDIT_CARD',
  'NET_BANKING',
  'WALLET',
  'OTHER',
]);

/**
 * Normalizes a date cell from Excel/CSV into YYYY-MM-DD.
 */
export function parseImportDate(raw: unknown): string | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return null;
}

export function buildDuplicateKey(row: {
  transactionDate: string;
  type: string;
  amountPaise: number;
  description: string | null;
}): string {
  const desc = (row.description ?? '').trim().toLowerCase();
  return `${row.transactionDate}|${row.type}|${row.amountPaise}|${desc}`;
}

/**
 * Generates a genuine multi-worksheet Excel (.xlsx) workbook with formatting,
 * freeze panes, auto-filters, INR currency format, and summary formulas.
 */
export async function buildExcelWorkbook(
  records: readonly ExportTransactionRecord[],
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'RupeeLedger';
  workbook.created = new Date();

  const headerStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF0F172A' } },
    alignment: { vertical: 'middle' as const, horizontal: 'left' as const },
  };
  const currencyFmt = '₹#,##0.00';

  // --- Sheet 1: Transactions ---
  const txSheet = workbook.addWorksheet('Transactions', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  txSheet.columns = [
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Type', key: 'type', width: 12 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Description', key: 'description', width: 28 },
    { header: 'Payment Method', key: 'paymentMethod', width: 16 },
    { header: 'Income', key: 'income', width: 15 },
    { header: 'Expense', key: 'expense', width: 15 },
    { header: 'Amount', key: 'amount', width: 15 },
  ];
  txSheet.getRow(1).eachCell((cell) => {
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
    cell.alignment = headerStyle.alignment;
  });

  for (const r of records) {
    const amt = paiseToRupeesDecimal(r.amountPaise);
    const row = txSheet.addRow({
      date: r.transactionDate,
      type: r.type,
      category: r.categoryName,
      description: r.description ?? '',
      paymentMethod: r.paymentMethod ?? '',
      income: r.type === 'INCOME' ? amt : 0,
      expense: r.type === 'EXPENSE' ? amt : 0,
      amount: r.type === 'INCOME' ? amt : -amt,
    });
    row.getCell('income').numFmt = currencyFmt;
    row.getCell('expense').numFmt = currencyFmt;
    row.getCell('amount').numFmt = currencyFmt;
  }

  if (records.length > 0) {
    const lastRow = records.length + 1;
    txSheet.autoFilter = `A1:H${lastRow}`;
    const totalRow = txSheet.addRow({
      date: 'TOTAL',
      income: { formula: `SUM(F2:F${lastRow})` },
      expense: { formula: `SUM(G2:G${lastRow})` },
      amount: { formula: `SUM(H2:H${lastRow})` },
    });
    totalRow.font = { bold: true };
    totalRow.getCell('income').numFmt = currencyFmt;
    totalRow.getCell('expense').numFmt = currencyFmt;
    totalRow.getCell('amount').numFmt = currencyFmt;
  }

  // --- Sheet 2: Monthly Summary ---
  const monthlyMap = new Map<string, { incomePaise: number; expensePaise: number }>();
  for (const r of records) {
    const monthKey = r.transactionDate.slice(0, 7);
    const entry = monthlyMap.get(monthKey) ?? { incomePaise: 0, expensePaise: 0 };
    if (r.type === 'INCOME') entry.incomePaise += r.amountPaise;
    else entry.expensePaise += r.amountPaise;
    monthlyMap.set(monthKey, entry);
  }

  const monthSheet = workbook.addWorksheet('Monthly Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  monthSheet.columns = [
    { header: 'Month', key: 'month', width: 14 },
    { header: 'Income', key: 'income', width: 16 },
    { header: 'Expenses', key: 'expenses', width: 16 },
    { header: 'Net Cash Flow', key: 'net', width: 16 },
    { header: 'Savings Rate (%)', key: 'rate', width: 16 },
  ];
  monthSheet.getRow(1).eachCell((cell) => {
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
  });

  const sortedMonths = Array.from(monthlyMap.entries()).sort(([a], [b]) => a.localeCompare(b));
  for (const [month, val] of sortedMonths) {
    const netPaise = val.incomePaise - val.expensePaise;
    const rate =
      val.incomePaise > 0 ? Math.round((netPaise * 1000) / val.incomePaise) / 10 : 0;
    const row = monthSheet.addRow({
      month,
      income: paiseToRupeesDecimal(val.incomePaise),
      expenses: paiseToRupeesDecimal(val.expensePaise),
      net: paiseToRupeesDecimal(netPaise),
      rate,
    });
    row.getCell('income').numFmt = currencyFmt;
    row.getCell('expenses').numFmt = currencyFmt;
    row.getCell('net').numFmt = currencyFmt;
  }

  // --- Sheet 3: Category Summary ---
  const catMap = new Map<string, number>();
  let totalExpPaise = 0;
  for (const r of records) {
    if (r.type !== 'EXPENSE') continue;
    totalExpPaise += r.amountPaise;
    catMap.set(r.categoryName, (catMap.get(r.categoryName) ?? 0) + r.amountPaise);
  }

  const catSheet = workbook.addWorksheet('Category Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  catSheet.columns = [
    { header: 'Category', key: 'category', width: 22 },
    { header: 'Total Expenses', key: 'total', width: 18 },
    { header: 'Percentage of Expenditure (%)', key: 'pct', width: 28 },
  ];
  catSheet.getRow(1).eachCell((cell) => {
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
  });

  const sortedCats = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);
  for (const [catName, paise] of sortedCats) {
    const row = catSheet.addRow({
      category: catName,
      total: paiseToRupeesDecimal(paise),
      pct: computePercentage(paise, totalExpPaise),
    });
    row.getCell('total').numFmt = currencyFmt;
  }

  // --- Sheet 4: Yearly Summary ---
  const yearMap = new Map<string, { incomePaise: number; expensePaise: number }>();
  for (const r of records) {
    const yearKey = r.transactionDate.slice(0, 4);
    const entry = yearMap.get(yearKey) ?? { incomePaise: 0, expensePaise: 0 };
    if (r.type === 'INCOME') entry.incomePaise += r.amountPaise;
    else entry.expensePaise += r.amountPaise;
    yearMap.set(yearKey, entry);
  }

  const yearSheet = workbook.addWorksheet('Yearly Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  yearSheet.columns = [
    { header: 'Year', key: 'year', width: 12 },
    { header: 'Total Income', key: 'income', width: 16 },
    { header: 'Total Expenses', key: 'expenses', width: 16 },
    { header: 'Net Cash Flow', key: 'net', width: 16 },
  ];
  yearSheet.getRow(1).eachCell((cell) => {
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
  });

  const sortedYears = Array.from(yearMap.entries()).sort(([a], [b]) => a.localeCompare(b));
  for (const [year, val] of sortedYears) {
    const row = yearSheet.addRow({
      year,
      income: paiseToRupeesDecimal(val.incomePaise),
      expenses: paiseToRupeesDecimal(val.expensePaise),
      net: paiseToRupeesDecimal(val.incomePaise - val.expensePaise),
    });
    row.getCell('income').numFmt = currencyFmt;
    row.getCell('expenses').numFmt = currencyFmt;
    row.getCell('net').numFmt = currencyFmt;
  }

  return workbook;
}

/**
 * Generates RFC-4180 CSV content for transactions.
 */
export function buildCsvContent(records: readonly ExportTransactionRecord[]): string {
  const escapeCsv = (val: string) => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };
  const header = ['Date', 'Type', 'Category', 'Description', 'Payment Method', 'Amount'].join(',');
  const lines = records.map((r) =>
    [
      r.transactionDate,
      r.type,
      escapeCsv(r.categoryName),
      escapeCsv(r.description ?? ''),
      r.paymentMethod ?? '',
      paiseToRupeesDecimal(r.amountPaise).toFixed(2),
    ].join(','),
  );
  return [header, ...lines].join('\n');
}

/**
 * Parses and validates raw tabular rows (from XLSX or CSV) and classifies duplicates.
 */
export function validateImportRows(
  rawRows: readonly Record<string, unknown>[],
  existingDuplicateKeys: ReadonlySet<string>,
): ImportPreviewResult {
  const validRows: ParsedImportRow[] = [];
  const duplicateRows: ParsedImportRow[] = [];
  const invalidRows: InvalidImportRow[] = [];
  const seenKeys = new Set<string>(existingDuplicateKeys);

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // Account for header row
    const dateRaw = raw.Date ?? raw.date ?? raw.transaction_date;
    const transactionDate = parseImportDate(dateRaw);
    if (!transactionDate) {
      invalidRows.push({ rowNumber, reason: `Invalid date: "${String(dateRaw ?? '')}"` });
      return;
    }
    if (transactionDate === 'TOTAL') {
      return;
    }

    const typeRaw = String(raw.Type ?? raw.type ?? 'EXPENSE').trim().toUpperCase();
    const type: TransactionType = typeRaw === 'INCOME' ? 'INCOME' : 'EXPENSE';

    const rawAmount =
      raw.Amount ?? raw.amount ?? (type === 'INCOME' ? raw.Income : raw.Expense);
    let amountPaise: number;
    try {
      const parsed = rupeesToPaise(String(rawAmount ?? '').replace(/^-/, ''));
      if (parsed <= 0) throw new Error('Must be > 0');
      amountPaise = parsed;
    } catch {
      invalidRows.push({ rowNumber, reason: `Invalid amount: "${String(rawAmount ?? '')}"` });
      return;
    }

    const categoryName = String(raw.Category ?? raw.category ?? 'Other').trim() || 'Other';
    const description = String(raw.Description ?? raw.description ?? '').trim();
    const pmRaw = String(raw['Payment Method'] ?? raw.payment_method ?? '').trim().toUpperCase();
    const paymentMethod = VALID_PAYMENT_METHODS.has(pmRaw) ? (pmRaw as PaymentMethod) : null;

    const dupKey = buildDuplicateKey({ transactionDate, type, amountPaise, description });
    const isDuplicate = seenKeys.has(dupKey);
    const parsedRow: ParsedImportRow = {
      rowNumber,
      transactionDate,
      type,
      categoryName,
      description,
      paymentMethod,
      amountPaise,
      isDuplicate,
    };

    if (isDuplicate) {
      duplicateRows.push(parsedRow);
    } else {
      seenKeys.add(dupKey);
      validRows.push(parsedRow);
    }
  });

  return { validRows, duplicateRows, invalidRows };
}

/**
 * Simple CSV line parser supporting quoted fields.
 */
export function parseCsvToRecords(csvText: string): Record<string, unknown>[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };

  const headers = splitLine(lines[0] ?? '').map((h) => h.trim());
  const rows: Record<string, unknown>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = splitLine(lines[i] ?? '');
    const record: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      record[h] = values[idx] ?? '';
    });
    rows.push(record);
  }
  return rows;
}
