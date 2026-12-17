import ExcelJS from 'exceljs';

import {
  buildCsvContent,
  buildDuplicateKey,
  buildExcelWorkbook,
  parseCsvToRecords,
  parseImportDate,
  validateImportRows,
} from '@/utils/excel';

describe('Excel (.xlsx) & CSV import/export engine', () => {
  it('builds a genuine multi-worksheet XLSX workbook with formulas', async () => {
    const wb = await buildExcelWorkbook([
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
        description: 'Lunch',
        paymentMethod: 'UPI',
        amountPaise: 25050,
      },
    ]);

    expect(wb.worksheets.map((s) => s.name)).toEqual([
      'Transactions',
      'Monthly Summary',
      'Category Summary',
      'Yearly Summary',
    ]);

    const buffer = await wb.xlsx.writeBuffer();
    const reloaded = new ExcelJS.Workbook();
    await reloaded.xlsx.load(buffer);

    const txSheet = reloaded.getWorksheet('Transactions');
    expect(txSheet?.getCell('A1').value).toBe('Date');
    expect(txSheet?.getCell('F2').value).toBe(50000);
    expect(txSheet?.getCell('G3').value).toBe(250.5);
  });

  it('round-trips CSV and detects duplicates & invalid rows', () => {
    const csv = buildCsvContent([
      {
        transactionDate: '2026-12-02',
        type: 'EXPENSE',
        categoryName: 'Food',
        description: 'Coffee, sandwich',
        paymentMethod: 'UPI',
        amountPaise: 35000,
      },
    ]);
    const records = parseCsvToRecords(csv);
    expect(records).toHaveLength(1);
    expect(records[0]?.Description).toBe('Coffee, sandwich');

    const existing = new Set([
      buildDuplicateKey({
        transactionDate: '2026-12-02',
        type: 'EXPENSE',
        amountPaise: 35000,
        description: 'Coffee, sandwich',
      }),
    ]);

    const preview = validateImportRows(
      [
        ...records,
        { Date: '03/12/2026', Type: 'EXPENSE', Category: 'Travel', Description: 'Cab', Amount: '180.50' },
        { Date: 'bad-date', Type: 'EXPENSE', Category: 'Food', Amount: '100' },
      ],
      existing,
    );

    expect(preview.duplicateRows).toHaveLength(1);
    expect(preview.validRows).toHaveLength(1);
    expect(preview.validRows[0]?.transactionDate).toBe('2026-12-03');
    expect(preview.validRows[0]?.amountPaise).toBe(18050);
    expect(preview.invalidRows).toHaveLength(1);
  });

  it('parses multiple date formats safely', () => {
    expect(parseImportDate('2026-12-17')).toBe('2026-12-17');
    expect(parseImportDate('17/12/2026')).toBe('2026-12-17');
    expect(parseImportDate('invalid')).toBeNull();
  });
});
