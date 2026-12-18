DROP INDEX "books_active_org_license_unique";--> statement-breakpoint
DROP INDEX "drugs_license_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "books_active_org_drug_unique" ON "books" USING btree ("organization_id","drug_id") WHERE "books"."status" = 'ACTIVE';