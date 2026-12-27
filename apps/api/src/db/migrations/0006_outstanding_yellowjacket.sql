PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`company` text,
	`address_line_1` text,
	`city` text,
	`state` text,
	`postal_code` text,
	`billing_type` text DEFAULT 'hourly' NOT NULL,
	`default_rate_cents` integer DEFAULT 0 NOT NULL,
	`payment_terms_days` integer DEFAULT 10 NOT NULL,
	`payment_instructions` text,
	`payment_terms` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_clients`("id", "name", "email", "company", "address_line_1", "city", "state", "postal_code", "billing_type", "default_rate_cents", "payment_terms_days", "payment_instructions", "payment_terms", "created_at", "updated_at") SELECT "id", "name", "email", "company", "address_line_1", "city", "state", "postal_code", "billing_type", "default_rate_cents", "payment_terms_days", NULL, NULL, "created_at", "updated_at" FROM `clients`;--> statement-breakpoint
DROP TABLE `clients`;--> statement-breakpoint
ALTER TABLE `__new_clients` RENAME TO `clients`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_settings` (
	`id` text PRIMARY KEY DEFAULT 'default' NOT NULL,
	`full_name` text DEFAULT '' NOT NULL,
	`company` text,
	`email` text DEFAULT '' NOT NULL,
	`phone` text,
	`tax_id` text,
	`address_line_1` text,
	`city` text,
	`state` text,
	`postal_code` text,
	`default_tax_rate_bps` integer DEFAULT 3000 NOT NULL,
	`default_payment_terms_days` integer DEFAULT 10 NOT NULL,
	`payment_instructions` text,
	`default_payment_terms` text,
	`payment_instruction_presets` text DEFAULT '[]' NOT NULL,
	`payment_term_presets` text DEFAULT '[]' NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_settings`("id", "full_name", "company", "email", "phone", "tax_id", "address_line_1", "city", "state", "postal_code", "default_tax_rate_bps", "default_payment_terms_days", "payment_instructions", "default_payment_terms", "payment_instruction_presets", "payment_term_presets", "updated_at") SELECT "id", "full_name", "company", "email", "phone", "tax_id", "address_line_1", "city", "state", "postal_code", "default_tax_rate_bps", "default_payment_terms_days", "payment_instructions", NULL, '[]', '[]', "updated_at" FROM `settings`;--> statement-breakpoint
DROP TABLE `settings`;--> statement-breakpoint
ALTER TABLE `__new_settings` RENAME TO `settings`;--> statement-breakpoint
ALTER TABLE `invoices` ADD `payment_instructions` text;--> statement-breakpoint
ALTER TABLE `invoices` ADD `payment_terms` text;--> statement-breakpoint
CREATE INDEX `invoices_client_id_idx` ON `invoices` (`client_id`);--> statement-breakpoint
CREATE INDEX `invoices_status_paid_date_idx` ON `invoices` (`status`,`paid_date`);--> statement-breakpoint
CREATE INDEX `invoices_status_due_date_idx` ON `invoices` (`status`,`due_date`);--> statement-breakpoint
CREATE INDEX `expenses_expense_date_idx` ON `expenses` (`expense_date`);--> statement-breakpoint
CREATE INDEX `invoice_line_items_invoice_id_idx` ON `invoice_line_items` (`invoice_id`);
