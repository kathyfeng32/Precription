import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const recordStatus = pgEnum("record_status", ["ACTIVE", "ARCHIVED"]);
export const userStatus = pgEnum("user_status", ["ACTIVE", "DISABLED"]);
export const userRole = pgEnum("user_role", ["USER", "ADMIN"]);
export const transactionStatus = pgEnum("transaction_status", ["ACTIVE", "VOIDED"]);
export const packageType = pgEnum("package_type", ["盒", "瓶"]);
export const purchaseEntryType = pgEnum("purchase_entry_type", ["PURCHASE", "OPENING_BALANCE", "IT_IMPORT"]);
export const targetType = pgEnum("target_type", ["OWNER", "VET_CLINIC", "DEALER"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const organizations = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyName: varchar("company_name", { length: 200 }).notNull(),
  businessAddress: varchar("business_address", { length: 500 }).notNull(),
  responsiblePerson: varchar("responsible_person", { length: 100 }).notNull(),
  sellerLicenseNo: varchar("seller_license_no", { length: 100 }).notNull(),
  status: userStatus("status").default("ACTIVE").notNull(),
  ...timestamps,
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "restrict" }),
    login: varchar("login", { length: 64 }).notNull(),
    displayName: varchar("display_name", { length: 100 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").default("USER").notNull(),
    status: userStatus("status").default("ACTIVE").notNull(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    passwordChangedAt: timestamp("password_changed_at", { withTimezone: true }).defaultNow().notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("users_login_unique").on(table.login),
    uniqueIndex("users_one_per_organization_unique").on(table.organizationId).where(sql`${table.organizationId} is not null`),
    check("users_role_scope_check", sql`(${table.role} = 'ADMIN') OR (${table.organizationId} IS NOT NULL)`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("sessions_token_hash_unique").on(table.tokenHash), index("sessions_user_idx").on(table.userId)],
);

export const drugs = pgTable(
  "drugs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productCode: varchar("product_code", { length: 100 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    drugLicenseNo: varchar("drug_license_no", { length: 100 }).notNull(),
    supplierName: varchar("supplier_name", { length: 200 }).notNull(),
    status: recordStatus("status").default("ACTIVE").notNull(),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("drugs_product_code_unique").on(table.productCode),
    index("drugs_name_idx").on(table.name),
  ],
);

export const books = pgTable(
  "books",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    drugId: uuid("drug_id").notNull().references(() => drugs.id, { onDelete: "restrict" }),
    drugNameSnapshot: varchar("drug_name_snapshot", { length: 200 }).notNull(),
    drugLicenseNoSnapshot: varchar("drug_license_no_snapshot", { length: 100 }).notNull(),
    supplierNameSnapshot: varchar("supplier_name_snapshot", { length: 200 }).notNull(),
    status: recordStatus("status").default("ACTIVE").notNull(),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("books_active_org_drug_license_unique")
      .on(table.organizationId, table.drugId, table.drugLicenseNoSnapshot)
      .where(sql`${table.status} = 'ACTIVE'`),
    index("books_org_drug_idx").on(table.organizationId, table.drugId),
  ],
);

export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookId: uuid("book_id").notNull().references(() => books.id, { onDelete: "restrict" }),
    purchaseDate: date("purchase_date").notNull(),
    lotNo: varchar("lot_no", { length: 100 }).notNull(),
    expiryDate: date("expiry_date"),
    packageType: packageType("package_type").notNull(),
    quantity: numeric("quantity", { precision: 14, scale: 0 }).notNull(),
    remainingQuantity: numeric("remaining_quantity", { precision: 14, scale: 0 }).notNull(),
    supplierNameSnapshot: varchar("supplier_name_snapshot", { length: 200 }).notNull(),
    entryType: purchaseEntryType("entry_type").default("PURCHASE").notNull(),
    sourceReference: varchar("source_reference", { length: 64 }),
    status: transactionStatus("status").default("ACTIVE").notNull(),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (table) => [
    check("purchases_quantity_positive", sql`${table.quantity} > 0`),
    check("purchases_remaining_nonnegative", sql`${table.remainingQuantity} >= 0 AND ${table.remainingQuantity} <= ${table.quantity}`),
    index("purchases_fifo_idx").on(table.bookId, table.purchaseDate, table.createdAt, table.id),
    index("purchases_lot_idx").on(table.lotNo),
    uniqueIndex("purchases_source_reference_unique").on(table.sourceReference).where(sql`${table.sourceReference} is not null`),
  ],
);

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookId: uuid("book_id").notNull().references(() => books.id, { onDelete: "restrict" }),
    saleDate: date("sale_date").notNull(),
    targetType: targetType("target_type").notNull(),
    targetName: varchar("target_name", { length: 200 }),
    quantity: numeric("quantity", { precision: 14, scale: 0 }).notNull(),
    invoiceOrReceiptNo: varchar("invoice_or_receipt_no", { length: 100 }).notNull(),
    hasPrescription: boolean("has_prescription").default(false).notNull(),
    note: varchar("note", { length: 500 }),
    status: transactionStatus("status").default("ACTIVE").notNull(),
    voidReason: varchar("void_reason", { length: 500 }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: uuid("voided_by").references(() => users.id, { onDelete: "restrict" }),
    idempotencyKey: varchar("idempotency_key", { length: 100 }),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (table) => [
    check("sales_quantity_positive", sql`${table.quantity} > 0`),
    uniqueIndex("sales_book_idempotency_unique").on(table.bookId, table.idempotencyKey).where(sql`${table.idempotencyKey} is not null`),
    index("sales_book_date_idx").on(table.bookId, table.saleDate, table.createdAt),
  ],
);

export const saleAllocations = pgTable(
  "sale_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    saleId: uuid("sale_id").notNull().references(() => sales.id, { onDelete: "restrict" }),
    purchaseId: uuid("purchase_id").notNull().references(() => purchases.id, { onDelete: "restrict" }),
    lotNoSnapshot: varchar("lot_no_snapshot", { length: 100 }).notNull(),
    allocatedQuantity: numeric("allocated_quantity", { precision: 14, scale: 0 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check("allocations_quantity_positive", sql`${table.allocatedQuantity} > 0`),
    index("allocations_sale_idx").on(table.saleId),
    index("allocations_purchase_idx").on(table.purchaseId),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "restrict" }),
    action: varchar("action", { length: 100 }).notNull(),
    resourceType: varchar("resource_type", { length: 100 }).notNull(),
    resourceId: uuid("resource_id"),
    beforeJson: jsonb("before_json"),
    afterJson: jsonb("after_json"),
    requestId: varchar("request_id", { length: 100 }).notNull(),
    ip: varchar("ip", { length: 64 }),
    userAgent: varchar("user_agent", { length: 500 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("audit_org_created_idx").on(table.organizationId, table.createdAt),
    index("audit_actor_created_idx").on(table.actorUserId, table.createdAt),
    index("audit_resource_idx").on(table.resourceType, table.resourceId),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type DrugRow = typeof drugs.$inferSelect;
export type BookRow = typeof books.$inferSelect;
export type PurchaseRow = typeof purchases.$inferSelect;
export type SaleRow = typeof sales.$inferSelect;
