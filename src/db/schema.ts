import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/**
 * 1. profiles — User identity & locale profile synced with Supabase Auth.
 */
export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(), // UUID (matches auth.users.id when signed in, local UUID when offline)
  email: text('email'),
  fullName: text('full_name'),
  currency: text('currency').notNull().default('INR'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  syncStatus: text('sync_status').notNull().default('PENDING'), // PENDING | SYNCED | FAILED | CONFLICT
});

/**
 * 2. categories — Default and custom INCOME / EXPENSE categories.
 */
export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(), // UUID
    userId: text('user_id').notNull(),
    name: text('name').notNull(),
    type: text('type').notNull(), // INCOME | EXPENSE
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'),
    version: integer('version').notNull().default(1),
    syncStatus: text('sync_status').notNull().default('PENDING'),
  },
  (table) => ({
    userTypeIdx: index('idx_categories_user_type').on(table.userId, table.type),
    userActiveIdx: index('idx_categories_user_active').on(table.userId, table.isActive),
  }),
);

/**
 * 3. transactions — Core financial ledger.
 * ALL monetary values are stored as integer paise (₹1 = 100 paise).
 */
export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(), // UUID
    userId: text('user_id').notNull(),
    type: text('type').notNull(), // INCOME | EXPENSE
    amountPaise: integer('amount_paise').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    description: text('description'),
    paymentMethod: text('payment_method'), // UPI | CASH | DEBIT_CARD | CREDIT_CARD | NET_BANKING | WALLET | OTHER
    transactionDate: text('transaction_date').notNull(), // YYYY-MM-DD (Asia/Kolkata)
    transactionTime: text('transaction_time'), // HH:mm:ss (Asia/Kolkata)
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'), // Soft-delete tombstone
    version: integer('version').notNull().default(1),
    deviceId: text('device_id').notNull(),
    syncStatus: text('sync_status').notNull().default('PENDING'),
  },
  (table) => ({
    userDateIdx: index('idx_transactions_user_date').on(table.userId, table.transactionDate),
    userTypeDateIdx: index('idx_transactions_user_type_date').on(
      table.userId,
      table.type,
      table.transactionDate,
    ),
    categoryIdx: index('idx_transactions_category').on(table.categoryId),
    syncStatusIdx: index('idx_transactions_sync_status').on(table.syncStatus),
    deletedAtIdx: index('idx_transactions_deleted_at').on(table.deletedAt),
  }),
);

/**
 * 4. budgets — Overall (categoryId = NULL) and category-specific budgets.
 */
export const budgets = sqliteTable(
  'budgets',
  {
    id: text('id').primaryKey(), // UUID
    userId: text('user_id').notNull(),
    categoryId: text('category_id').references(() => categories.id, { onDelete: 'restrict' }),
    amountPaise: integer('amount_paise').notNull(),
    period: text('period').notNull().default('MONTHLY'), // WEEKLY | MONTHLY | YEARLY
    startDate: text('start_date').notNull(), // YYYY-MM-DD
    endDate: text('end_date').notNull(), // YYYY-MM-DD
    warningThresholds: text('warning_thresholds').notNull().default('[75,90,100]'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'),
    version: integer('version').notNull().default(1),
    syncStatus: text('sync_status').notNull().default('PENDING'),
  },
  (table) => ({
    userPeriodIdx: index('idx_budgets_user_period').on(
      table.userId,
      table.period,
      table.startDate,
      table.endDate,
    ),
    categoryIdx: index('idx_budgets_category').on(table.categoryId),
  }),
);

/**
 * 5. recurring_transactions — Scheduled weekly, monthly, or yearly entries.
 */
export const recurringTransactions = sqliteTable(
  'recurring_transactions',
  {
    id: text('id').primaryKey(), // UUID
    userId: text('user_id').notNull(),
    type: text('type').notNull(), // INCOME | EXPENSE
    amountPaise: integer('amount_paise').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    description: text('description').notNull(),
    paymentMethod: text('payment_method'),
    notes: text('notes'),
    frequency: text('frequency').notNull(), // WEEKLY | MONTHLY | YEARLY
    interval: integer('interval').notNull().default(1),
    startDate: text('start_date').notNull(), // YYYY-MM-DD
    nextOccurrence: text('next_occurrence').notNull(), // YYYY-MM-DD
    endDate: text('end_date'), // nullable YYYY-MM-DD
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'),
    version: integer('version').notNull().default(1),
    syncStatus: text('sync_status').notNull().default('PENDING'),
  },
  (table) => ({
    userActiveNextIdx: index('idx_recurring_user_active_next').on(
      table.userId,
      table.isActive,
      table.nextOccurrence,
    ),
  }),
);

/**
 * 6. app_settings — Local user preferences and security flags.
 */
export const appSettings = sqliteTable('app_settings', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  currency: text('currency').notNull().default('INR'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  themeMode: text('theme_mode').notNull().default('system'), // light | dark | system
  weekStartsOnMonday: integer('week_starts_on_monday', { mode: 'boolean' }).notNull().default(true),
  dateFormat: text('date_format').notNull().default('DD MMM YYYY'),
  notificationsEnabled: integer('notifications_enabled', { mode: 'boolean' })
    .notNull()
    .default(true),
  budgetAlertThresholds: text('budget_alert_thresholds').notNull().default('[75,90,100]'),
  appLockEnabled: integer('app_lock_enabled', { mode: 'boolean' }).notNull().default(false),
  biometricEnabled: integer('biometric_enabled', { mode: 'boolean' }).notNull().default(false),
  deviceId: text('device_id').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * 7. sync_outbox — Durable local queue for idempotent cloud synchronization.
 */
export const syncOutbox = sqliteTable(
  'sync_outbox',
  {
    id: text('id').primaryKey(), // UUID
    entityType: text('entity_type').notNull(), // profiles | categories | transactions | budgets | recurring_transactions
    entityId: text('entity_id').notNull(),
    operation: text('operation').notNull(), // UPSERT | DELETE
    payload: text('payload').notNull(), // JSON serialized record
    idempotencyKey: text('idempotency_key').notNull(),
    retryCount: integer('retry_count').notNull().default(0),
    maxRetries: integer('max_retries').notNull().default(5),
    status: text('status').notNull().default('PENDING'), // PENDING | IN_PROGRESS | COMPLETED | FAILED
    lastError: text('last_error'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    idempotencyKeyUnique: uniqueIndex('idx_sync_outbox_idempotency').on(table.idempotencyKey),
    statusCreatedIdx: index('idx_sync_outbox_status_created').on(table.status, table.createdAt),
    entityIdx: index('idx_sync_outbox_entity').on(table.entityType, table.entityId),
  }),
);

/**
 * 8. sync_metadata — Key-value store for sync cursors, timestamps, and device identity.
 */
export const syncMetadata = sqliteTable('sync_metadata', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * 9. sync_conflicts — Explicit conflict records so financial data is never silently overwritten.
 */
export const syncConflicts = sqliteTable(
  'sync_conflicts',
  {
    id: text('id').primaryKey(), // UUID
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    localPayload: text('local_payload').notNull(),
    remotePayload: text('remote_payload').notNull(),
    localVersion: integer('local_version').notNull(),
    remoteVersion: integer('remote_version').notNull(),
    resolutionStatus: text('resolution_status').notNull().default('UNRESOLVED'), // UNRESOLVED | KEEP_LOCAL | KEEP_REMOTE | MERGED
    createdAt: text('created_at').notNull(),
    resolvedAt: text('resolved_at'),
  },
  (table) => ({
    statusIdx: index('idx_sync_conflicts_status').on(table.resolutionStatus),
    entityIdx: index('idx_sync_conflicts_entity').on(table.entityType, table.entityId),
  }),
);

export type ProfileRow = typeof profiles.$inferSelect;
export type CategoryRow = typeof categories.$inferSelect;
export type TransactionRow = typeof transactions.$inferSelect;
export type BudgetRow = typeof budgets.$inferSelect;
export type RecurringTransactionRow = typeof recurringTransactions.$inferSelect;
export type AppSettingsRow = typeof appSettings.$inferSelect;
export type SyncOutboxRow = typeof syncOutbox.$inferSelect;
export type SyncMetadataRow = typeof syncMetadata.$inferSelect;
export type SyncConflictRow = typeof syncConflicts.$inferSelect;
