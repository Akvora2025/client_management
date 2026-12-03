CREATE TYPE "public"."invoice_kind" AS ENUM('invoice', 'quotation');--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "kind" "invoice_kind" DEFAULT 'invoice' NOT NULL;