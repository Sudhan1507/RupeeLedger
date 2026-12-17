# Database Schema — RupeeLedger

RupeeLedger uses a **local-first normalized SQLite schema** (via `expo-sqlite` + Drizzle ORM) mirrored in **Supabase PostgreSQL** with strict Row Level Security (RLS).

## Monetary Storage Rule

- **ALL** monetary amounts are stored as **integer paise** (`SQLite INTEGER` / `PostgreSQL BIGINT`).
- `₹100 = 10000`, `₹250.50 = 25050`, `₹1,000 = 100000`.
- Floating-point arithmetic is never used for monetary calculations.

## Tables (9 Local SQLite Tables)

1. **`profiles`**: User identity, email, full name, currency (`INR`), timezone (`Asia/Kolkata`), sync status.
2. **`categories`**: Default (16 expense + 7 income) and custom categories with `icon`, `color`, `is_default`, `is_active`, `deleted_at`, `version`, `sync_status`.
3. **`transactions`**: Core ledger with `id` (UUID), `user_id`, `type` (`INCOME | EXPENSE`), `amount_paise`, `category_id` (FK `RESTRICT`), `description`, `payment_method`, `transaction_date` (`YYYY-MM-DD` IST), `transaction_time` (`HH:mm:ss`), `notes`, `created_at`, `updated_at`, `deleted_at` (soft-delete tombstone), `version`, `device_id`, `sync_status`.
4. **`budgets`**: Overall (`category_id = NULL`) and category-specific budgets with `amount_paise`, `period` (`WEEKLY | MONTHLY | YEARLY`), `start_date`, `end_date`, `warning_thresholds` (JSON array `[75,90,100]`).
5. **`recurring_transactions`**: Scheduled weekly, monthly, or yearly entries with `frequency`, `interval`, `start_date`, `next_occurrence`, `end_date`, `is_active`.
6. **`app_settings`**: Local preferences (`currency`, `timezone`, `theme_mode`, `week_starts_on_monday`, `date_format`, `notifications_enabled`, `budget_alert_thresholds`, `app_lock_enabled`, `biometric_enabled`, `device_id`).
7. **`sync_outbox`**: Durable idempotent queue (`entity_type`, `entity_id`, `operation`, `payload`, unique `idempotency_key`, `retry_count`, `max_retries`, `status`, `last_error`).
8. **`sync_metadata`**: Key-value store for `device_id`, `active_user_id`, `last_pull_cursor`, `last_sync_at`.
9. **`sync_conflicts`**: Explicit multi-device conflict records storing `local_payload`, `remote_payload`, `local_version`, `remote_version`, `resolution_status`.

## Foreign Keys & Integrity

- `PRAGMA foreign_keys = ON;` and `PRAGMA journal_mode = WAL;` are enabled at DB initialization.
- `transactions.category_id`, `budgets.category_id`, and `recurring_transactions.category_id` use `ON DELETE RESTRICT` to prevent accidental deletion of categories referenced by financial records.
- Soft deletes (`deleted_at`) preserve tombstones for reliable multi-device synchronization.

## Supabase RLS

Every user-owned table in `supabase/migrations/0001_initial_schema.sql` enables Row Level Security and restricts `SELECT`, `INSERT`, `UPDATE`, and `DELETE` strictly to `auth.uid() = user_id` (`auth.uid() = id` on `profiles`).
