ALTER TABLE `clients` ADD `billing_type` text DEFAULT 'hourly' NOT NULL;--> statement-breakpoint
ALTER TABLE `invoice_line_items` ADD `billing_type` text DEFAULT 'hourly' NOT NULL;