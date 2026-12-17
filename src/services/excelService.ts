import { Buffer } from 'buffer';
import ExcelJS from 'exceljs';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { categoryRepository } from '@/repositories/categoryRepository';
import { transactionRepository } from '@/repositories/transactionRepository';
import type { DateRange, TransactionType } from '@/types/domain';
import {
  buildCsvContent,
  buildDuplicateKey,
  buildExcelWorkbook,
  parseCsvToRecords,
  validateImportRows,
  type ImportPreviewResult,
  type ParsedImportRow,
} from '@/utils/excel';

export type ExportScope = 'ALL' | 'INCOME' | 'EXPENSE' | 'RANGE';

export const excelService = {
  async exportXlsx(params: {
    userId: string;
    scope: ExportScope;
    range?: DateRange;
  }): Promise<string> {
    const typeFilter: TransactionType | undefined =
      params.scope === 'INCOME' ? 'INCOME' : params.scope === 'EXPENSE' ? 'EXPENSE' : undefined;

    const rows = await transactionRepository.list({
      userId: params.userId,
      type: typeFilter,
      startDate: params.scope === 'RANGE' ? params.range?.startDate : undefined,
      endDate: params.scope === 'RANGE' ? params.range?.endDate : undefined,
      sort: 'DATE_ASC',
    });

    const workbook = await buildExcelWorkbook(
      rows.map((r) => ({
        transactionDate: r.transactionDate,
        type: r.type as TransactionType,
        categoryName: r.categoryName,
        description: r.description,
        paymentMethod: r.paymentMethod,
        amountPaise: r.amountPaise,
        notes: r.notes,
      })),
    );

    const buffer = await workbook.xlsx.writeBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    const filename = `RupeeLedger_Export_${new Date().toISOString().slice(0, 10)}.xlsx`;
    const uri = `${FileSystem.cacheDirectory ?? ''}${filename}`;

    await FileSystem.writeAsStringAsync(uri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: 'Export RupeeLedger Excel Report',
      });
    }
    return uri;
  },

  async exportCsv(userId: string): Promise<string> {
    const rows = await transactionRepository.list({ userId, sort: 'DATE_ASC' });
    const csv = buildCsvContent(
      rows.map((r) => ({
        transactionDate: r.transactionDate,
        type: r.type as TransactionType,
        categoryName: r.categoryName,
        description: r.description,
        paymentMethod: r.paymentMethod,
        amountPaise: r.amountPaise,
      })),
    );
    const filename = `RupeeLedger_Export_${new Date().toISOString().slice(0, 10)}.csv`;
    const uri = `${FileSystem.cacheDirectory ?? ''}${filename}`;
    await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'text/csv',
        dialogTitle: 'Export RupeeLedger CSV',
      });
    }
    return uri;
  },

  async exportSampleTemplate(): Promise<string> {
    const workbook = await buildExcelWorkbook([
      {
        transactionDate: '2026-12-01',
        type: 'INCOME',
        categoryName: 'Salary',
        description: 'Monthly salary',
        paymentMethod: 'NET_BANKING',
        amountPaise: 5000000,
      },
      {
        transactionDate: '2026-12-02',
        type: 'EXPENSE',
        categoryName: 'Food',
        description: 'Sample lunch entry',
        paymentMethod: 'UPI',
        amountPaise: 25000,
      },
    ]);
    const buffer = await workbook.xlsx.writeBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    const uri = `${FileSystem.cacheDirectory ?? ''}RupeeLedger_Import_Template.xlsx`;
    await FileSystem.writeAsStringAsync(uri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: 'Sample Import Template',
      });
    }
    return uri;
  },

  async previewImportFile(userId: string, fileUri: string, fileName: string): Promise<ImportPreviewResult> {
    const existing = await transactionRepository.list({ userId });
    const existingKeys = new Set(
      existing.map((tx) =>
        buildDuplicateKey({
          transactionDate: tx.transactionDate,
          type: tx.type,
          amountPaise: tx.amountPaise,
          description: tx.description,
        }),
      ),
    );

    const lowerName = fileName.toLowerCase();
    let rawRows: Record<string, unknown>[] = [];

    if (lowerName.endsWith('.csv')) {
      const text = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      rawRows = parseCsvToRecords(text);
    } else {
      const base64 = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const buf = Buffer.from(base64, 'base64');
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buf as unknown as ExcelJS.Buffer);
      const sheet = workbook.getWorksheet('Transactions') ?? workbook.worksheets[0];
      if (!sheet) {
        return { validRows: [], duplicateRows: [], invalidRows: [{ rowNumber: 1, reason: 'Workbook contains no sheets.' }] };
      }

      const headers: string[] = [];
      sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
        headers[colNumber - 1] = String(cell.value ?? '').trim();
      });

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const record: Record<string, unknown> = {};
        headers.forEach((h, idx) => {
          const val = row.getCell(idx + 1).value;
          if (h) record[h] = val;
        });
        rawRows.push(record);
      });
    }

    return validateImportRows(rawRows, existingKeys);
  },

  async commitImportRows(
    userId: string,
    deviceId: string,
    rows: readonly ParsedImportRow[],
  ): Promise<number> {
    const categories = await categoryRepository.list({ userId, activeOnly: false });
    const catByKey = new Map(
      categories.map((c) => [`${c.type}:${c.name.toLowerCase()}`, c.id]),
    );
    const defaultExpense = categories.find((c) => c.type === 'EXPENSE' && c.name === 'Other');
    const defaultIncome = categories.find((c) => c.type === 'INCOME' && c.name === 'Other');

    let imported = 0;
    for (const row of rows) {
      let categoryId = catByKey.get(`${row.type}:${row.categoryName.toLowerCase()}`);
      if (!categoryId) {
        categoryId = row.type === 'INCOME' ? defaultIncome?.id : defaultExpense?.id;
      }
      if (!categoryId) continue;

      await transactionRepository.create({
        userId,
        deviceId,
        type: row.type,
        amountPaise: row.amountPaise,
        categoryId,
        transactionDate: row.transactionDate,
        paymentMethod: row.paymentMethod,
        description: row.description || null,
      });
      imported++;
    }
    return imported;
  },
};
