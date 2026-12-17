CREATE TABLE `app_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`currency` text DEFAULT 'INR' NOT NULL,
	`timezone` text DEFAULT 'Asia/Kolkata' NOT NULL,
	`theme_mode` text DEFAULT 'system' NOT NULL,
	`updated_at` text NOT NULL
);
