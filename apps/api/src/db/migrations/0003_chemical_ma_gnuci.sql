CREATE TABLE `settings` (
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
	`default_payment_terms_days` integer DEFAULT 30 NOT NULL,
	`payment_instructions` text,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
