# Excel Import & Export — RupeeLedger

## Genuine `.xlsx` Workbook Export

RupeeLedger uses `exceljs` to generate genuine OpenXML `.xlsx` workbooks with:

1. **`Transactions`**: `Date`, `Type`, `Category`, `Description`, `Payment Method`, `Income`, `Expense`, `Amount` (INR format `₹#,##0.00`, AutoFilter, frozen header row, and `SUM` total row formulas).
2. **`Monthly Summary`**: `Month`, `Income`, `Expenses`, `Net Cash Flow`, `Savings Rate (%)`.
3. **`Category Summary`**: `Category`, `Total Expenses`, `Percentage of Expenditure (%)`.
4. **`Yearly Summary`**: `Year`, `Total Income`, `Total Expenses`, `Net Cash Flow`.

CSV export and a downloadable sample `.xlsx` import template are also included.

## Validated Import (`.xlsx` & `.csv`)

- Accepts `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, and native Excel `Date` cells.
- Validates positive amounts in integer paise (max 2 decimals).
- Detects duplicates against both existing local SQLite rows and earlier rows inside the same file (`date | type | amountPaise | normalizedDescription`).
- Shows a validation preview (valid, duplicate, and invalid counts + row-level reasons) and requires explicit user confirmation before committing.
