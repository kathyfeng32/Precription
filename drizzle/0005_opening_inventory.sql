CREATE TYPE "public"."purchase_entry_type" AS ENUM('PURCHASE', 'OPENING_BALANCE', 'IT_IMPORT');--> statement-breakpoint
DROP INDEX "books_active_org_drug_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "books_active_org_drug_license_unique" ON "books" USING btree ("organization_id","drug_id","drug_license_no_snapshot") WHERE "books"."status" = 'ACTIVE';--> statement-breakpoint
ALTER TABLE "purchases" ADD COLUMN "expiry_date" date;--> statement-breakpoint
ALTER TABLE "purchases" ADD COLUMN "entry_type" "purchase_entry_type" DEFAULT 'PURCHASE' NOT NULL;--> statement-breakpoint
ALTER TABLE "purchases" ADD COLUMN "source_reference" varchar(64);--> statement-breakpoint
CREATE UNIQUE INDEX "purchases_source_reference_unique" ON "purchases" USING btree ("source_reference") WHERE "purchases"."source_reference" is not null;
