CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`vendor` text NOT NULL,
	`description` text NOT NULL,
	`category` text DEFAULT 'software' NOT NULL,
	`expense_date` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`business_use_bps` integer DEFAULT 10000 NOT NULL,
	`deductible_cents` integer NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
