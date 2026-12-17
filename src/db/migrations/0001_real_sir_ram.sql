CREATE TABLE `budgets` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`category_id` text,
	`amount_paise` integer NOT NULL,
	`period` text DEFAULT 'MONTHLY' NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`warning_thresholds` text DEFAULT '[75,90,100]' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`version` integer DEFAULT 1 NOT NULL,
	`sync_status` text DEFAULT 'PENDING' NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_budgets_user_period` ON `budgets` (`user_id`,`period`,`start_date`,`end_date`);--> statement-breakpoint
CREATE INDEX `idx_budgets_category` ON `budgets` (`category_id`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`version` integer DEFAULT 1 NOT NULL,
	`sync_status` text DEFAULT 'PENDING' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_categories_user_type` ON `categories` (`user_id`,`type`);--> statement-breakpoint
CREATE INDEX `idx_categories_user_active` ON `categories` (`user_id`,`is_active`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text,
	`full_name` text,
	`currency` text DEFAULT 'INR' NOT NULL,
	`timezone` text DEFAULT 'Asia/Kolkata' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`sync_status` text DEFAULT 'PENDING' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recurring_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`category_id` text NOT NULL,
	`description` text NOT NULL,
	`payment_method` text,
	`notes` text,
	`frequency` text NOT NULL,
	`interval` integer DEFAULT 1 NOT NULL,
	`start_date` text NOT NULL,
	`next_occurrence` text NOT NULL,
	`end_date` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`version` integer DEFAULT 1 NOT NULL,
	`sync_status` text DEFAULT 'PENDING' NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_recurring_user_active_next` ON `recurring_transactions` (`user_id`,`is_active`,`next_occurrence`);--> statement-breakpoint
CREATE TABLE `sync_conflicts` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`local_payload` text NOT NULL,
	`remote_payload` text NOT NULL,
	`local_version` integer NOT NULL,
	`remote_version` integer NOT NULL,
	`resolution_status` text DEFAULT 'UNRESOLVED' NOT NULL,
	`created_at` text NOT NULL,
	`resolved_at` text
);
--> statement-breakpoint
CREATE INDEX `idx_sync_conflicts_status` ON `sync_conflicts` (`resolution_status`);--> statement-breakpoint
CREATE INDEX `idx_sync_conflicts_entity` ON `sync_conflicts` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE TABLE `sync_metadata` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`operation` text NOT NULL,
	`payload` text NOT NULL,
	`idempotency_key` text NOT NULL,
	`retry_count` integer DEFAULT 0 NOT NULL,
	`max_retries` integer DEFAULT 5 NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`last_error` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_sync_outbox_idempotency` ON `sync_outbox` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `idx_sync_outbox_status_created` ON `sync_outbox` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_sync_outbox_entity` ON `sync_outbox` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`category_id` text NOT NULL,
	`description` text,
	`payment_method` text,
	`transaction_date` text NOT NULL,
	`transaction_time` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`version` integer DEFAULT 1 NOT NULL,
	`device_id` text NOT NULL,
	`sync_status` text DEFAULT 'PENDING' NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_transactions_user_date` ON `transactions` (`user_id`,`transaction_date`);--> statement-breakpoint
CREATE INDEX `idx_transactions_user_type_date` ON `transactions` (`user_id`,`type`,`transaction_date`);--> statement-breakpoint
CREATE INDEX `idx_transactions_category` ON `transactions` (`category_id`);--> statement-breakpoint
CREATE INDEX `idx_transactions_sync_status` ON `transactions` (`sync_status`);--> statement-breakpoint
CREATE INDEX `idx_transactions_deleted_at` ON `transactions` (`deleted_at`);--> statement-breakpoint
ALTER TABLE `app_settings` ADD `user_id` text NOT NULL;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `week_starts_on_monday` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `date_format` text DEFAULT 'DD MMM YYYY' NOT NULL;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `notifications_enabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `budget_alert_thresholds` text DEFAULT '[75,90,100]' NOT NULL;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `app_lock_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `biometric_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `device_id` text NOT NULL;--> statement-breakpoint
ALTER TABLE `app_settings` ADD `created_at` text NOT NULL;