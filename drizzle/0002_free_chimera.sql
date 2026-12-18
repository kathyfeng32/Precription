ALTER TABLE "purchases" ALTER COLUMN "quantity" SET DATA TYPE numeric(14, 0);--> statement-breakpoint
ALTER TABLE "purchases" ALTER COLUMN "remaining_quantity" SET DATA TYPE numeric(14, 0);--> statement-breakpoint
ALTER TABLE "sale_allocations" ALTER COLUMN "allocated_quantity" SET DATA TYPE numeric(14, 0);--> statement-breakpoint
ALTER TABLE "sales" ALTER COLUMN "quantity" SET DATA TYPE numeric(14, 0);