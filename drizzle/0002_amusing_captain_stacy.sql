ALTER TABLE "invoices" ADD COLUMN "advance_paid" numeric(12, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "smtp_host" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "smtp_port" integer DEFAULT 587;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "smtp_user" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "smtp_pass_cipher" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "smtp_pass_iv" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "smtp_pass_tag" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "smtp_from" text;