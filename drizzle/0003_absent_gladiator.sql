ALTER TABLE "drugs" ADD COLUMN "product_code" varchar(100);--> statement-breakpoint
UPDATE "drugs" SET "product_code" = 'LEGACY-' || upper(substr(replace("id"::text, '-', ''), 1, 12)) WHERE "product_code" IS NULL;--> statement-breakpoint
ALTER TABLE "drugs" ALTER COLUMN "product_code" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "drugs_product_code_unique" ON "drugs" USING btree ("product_code");
