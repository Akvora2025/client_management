ALTER TABLE "settings" ALTER COLUMN "app_name" SET DEFAULT 'Akvora';--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "items" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "pdf_base64" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "sent_to" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "company_name" text DEFAULT 'Akvora' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "company_email" text DEFAULT 'contactakvora@gmail.com';--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "company_website" text DEFAULT 'akvora.in';--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "logo_url" text DEFAULT '/logo.png';--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "whatsapp_number" text;