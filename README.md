# RupeeLedger — Personal Expense & Income Tracker

Production-quality, offline-first personal finance Android application built with React Native, Expo (SDK 52), TypeScript, Expo Router, SQLite + Drizzle ORM, and Supabase.

## Key Features

- **Offline-First Local Ledger**: SQLite (`expo-sqlite`) + Drizzle ORM storing all monetary values in exact **integer paise** (`1 INR = 100 paise`).
- **Indian Locale Defaults**: `INR (₹)` with Indian number grouping (`1,25,000`), `Asia/Kolkata` timezone, and Monday–Sunday reporting weeks.
- **Interactive Dashboard**: 9 date filters, KPI cards, budget utilization bar, interactive `BarChart` & donut `PieChart` drill-downs to filtered transactions.
- **Transactions & Categories**: Quick & detailed entry modes, search, multi-filter, sorting, duplicate, bulk delete, 23 seeded default categories (16 expense + 7 income), custom categories, and reassign-before-delete protection.
- **Reports, Budgets & Recurring**: Daily, Weekly, Monthly, Yearly, Custom, and Comparison reports, rule-based financial insights, overall & category budgets with warning thresholds, and duplicate-safe recurring transactions.
- **Excel Import & Export**: Genuine 4-sheet `.xlsx` export (`exceljs`), CSV export, sample import template, and validated import with duplicate detection & preview.
- **Cloud Sync & Auth**: Supabase Auth (`expo-secure-store` sessions), transactional `sync_outbox`, cursor pull, tombstones, and explicit `sync_conflicts` resolution.
- **Security & Backup**: Privacy-safe `ErrorBoundary`, hashed App PIN (`SHA-256`), optional biometric lock, and SHA-256 verified local JSON backup/restore.

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [SUPABASE_SETUP.md](./SUPABASE_SETUP.md)
- [SYNC_DESIGN.md](./SYNC_DESIGN.md)
- [EXCEL_IMPORT_EXPORT.md](./EXCEL_IMPORT_EXPORT.md)
- [SECURITY.md](./SECURITY.md)
- [TESTING.md](./TESTING.md)
- [ANDROID_BUILD.md](./ANDROID_BUILD.md)

## Quick Start

```bash
cp .env.example .env
npm install
npm run typecheck
npm run lint
npm test
npx expo export --platform android
```

## Milestone Progress

- [x] **Milestone 1**: Project initialization, compatibility verification, TypeScript, Expo Router, Drizzle SQLite foundation, linting, formatting, and initial unit tests.
- [x] **Milestone 2**: Normalized 9-table SQLite schema, Drizzle migrations, default category seeding, startup bootstrap, and Supabase PostgreSQL + RLS SQL script.
- [x] **Milestone 3**: Transaction CRUD (quick & detailed entry), search/filter/sort/duplicate/bulk delete, category management, and outbox event queueing.
- [x] **Milestone 4**: Interactive Home dashboard with 9 date presets, KPI cards, budget progress, BarChart/PieChart drill-downs, and pure integer-paise analytics engine.
- [x] **Milestone 5**: Daily/Weekly/Monthly/Yearly/Custom/Comparison reports, rule-based insights, budgets, and recurring transactions.
- [x] **Milestone 6**: Genuine 4-sheet `.xlsx` & `.csv` Excel export, sample template, and validated import with preview.
- [x] **Milestone 7**: Supabase Auth (SecureStore), outbox sync engine, conflict resolution, and cloud sync UI.
- [x] **Milestone 8**: App PIN/biometric lock, ErrorBoundary, SHA-256 JSON backup/restore, and complete Settings screen.
- [x] **Milestone 9**: Complete documentation suite, full verification pass, and Android EAS preview APK build configuration (EAS cloud APK build requires `eas login` outside this sandbox).
