# Testing — RupeeLedger

Run the automated suite:

```bash
npm run typecheck
npm run lint
npm test
```

## Coverage

- `tests/currency.test.ts` — Integer-paise conversion (`₹0`, `₹0.01`, `₹100.50`, large amounts), Indian grouping, compact INR formatting, percentage math.
- `tests/date.test.ts` — `Asia/Kolkata` UTC midnight boundaries, leap years (`2024`, `2025`, `2000`, `1900`), month-end rollovers, Monday–Sunday week ranges.
- `tests/dbSchema.test.ts` — All 9 normalized Drizzle tables, 16 expense + 7 income default categories, unique deterministic UUIDs.
- `tests/transactionValidation.test.ts` — Quick & detailed entry Zod schemas, rejection of zero/negative/3-decimal amounts, category schema, integer-paise summaries.
- `tests/analytics.test.ts` — Inclusive day counts, category breakdown percentages, daily trend padding, highest spending day, comparisons, budget statuses (`SAFE`/`WARNING`/`EXCEEDED`), empty months.
- `tests/insightsAndRecurrence.test.ts` — 12-month yearly buckets, rule-based financial insights, weekly/monthly/yearly leap-year recurrence advancement.
- `tests/excelImportExport.test.ts` — Genuine 4-sheet `.xlsx` write & reload round-trip, CSV quoting/parsing, duplicate detection, date parsing, invalid row reporting.
- `tests/syncLogic.test.ts` — Conflict detection (pending + divergent version), retry backoff cap, snake_case Supabase payload mapping.
- `tests/backupIntegrity.test.ts` — Backup envelope structure and checksum requirement validation.
