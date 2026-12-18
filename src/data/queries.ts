import "server-only";
import { and, asc, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import type { Actor } from "@/application/ports";
import { DomainError } from "@/domain/errors";
import { db } from "./db";
import { auditLogs, books, drugs, organizations, purchases, saleAllocations, sales, users } from "./schema";

export async function listActiveDrugs() {
  return db
    .select({ id: drugs.id, productCode: drugs.productCode, name: drugs.name, licenseNo: drugs.drugLicenseNo, supplierName: drugs.supplierName })
    .from(drugs)
    .where(eq(drugs.status, "ACTIVE"))
    .orderBy(asc(drugs.name));
}

export async function listBooks(
  actor: Actor,
  search = "",
  options: { status?: "ACTIVE" | "ARCHIVED"; from?: string; to?: string; prescription?: "YES" | "NO" } = {},
) {
  const filters = [];
  if (actor.role !== "ADMIN" || actor.organizationId) {
    if (!actor.organizationId) return [];
    filters.push(eq(books.organizationId, actor.organizationId));
  }
  if (search) {
    filters.push(or(
      ilike(organizations.companyName, `%${search}%`),
      ilike(drugs.productCode, `%${search}%`),
      ilike(books.drugNameSnapshot, `%${search}%`),
      ilike(books.drugLicenseNoSnapshot, `%${search}%`),
    )!);
  }
  if (options.status) filters.push(eq(books.status, options.status));
  if (options.from) {
    filters.push(sql`(exists (select 1 from purchases p where p.book_id = ${books.id} and p.purchase_date >= ${options.from}) or exists (select 1 from sales s where s.book_id = ${books.id} and s.sale_date >= ${options.from}))`);
  }
  if (options.to) {
    filters.push(sql`(exists (select 1 from purchases p where p.book_id = ${books.id} and p.purchase_date <= ${options.to}) or exists (select 1 from sales s where s.book_id = ${books.id} and s.sale_date <= ${options.to}))`);
  }
  if (options.prescription) {
    const hasPrescription = options.prescription === "YES";
    filters.push(sql`exists (select 1 from sales prescription_sale where prescription_sale.book_id = ${books.id} and prescription_sale.has_prescription = ${hasPrescription})`);
  }
  return db
    .select({
      id: books.id,
      productCode: drugs.productCode,
      drugName: books.drugNameSnapshot,
      licenseNo: books.drugLicenseNoSnapshot,
      supplierName: books.supplierNameSnapshot,
      companyName: organizations.companyName,
      status: books.status,
      availableQuantity: sql<string>`coalesce(sum(${purchases.remainingQuantity}) filter (where ${purchases.status} = 'ACTIVE'), 0)`,
      updatedAt: books.updatedAt,
    })
    .from(books)
    .innerJoin(organizations, eq(books.organizationId, organizations.id))
    .innerJoin(drugs, eq(books.drugId, drugs.id))
    .leftJoin(purchases, eq(books.id, purchases.bookId))
    .where(filters.length ? and(...filters) : undefined)
    .groupBy(books.id, organizations.companyName, drugs.productCode)
    .orderBy(desc(books.updatedAt));
}

export async function getBookDetail(actor: Actor, bookId: string, prescription?: "YES" | "NO") {
  const filters = [eq(books.id, bookId)];
  if (actor.role !== "ADMIN" || actor.organizationId) {
    if (!actor.organizationId) throw new DomainError("FORBIDDEN", "無權限存取");
    filters.push(eq(books.organizationId, actor.organizationId));
  }
  const [book] = await db
    .select({
      id: books.id,
      organizationId: books.organizationId,
      companyName: organizations.companyName,
      businessAddress: organizations.businessAddress,
      responsiblePerson: organizations.responsiblePerson,
      sellerLicenseNo: organizations.sellerLicenseNo,
      storeLogin: users.login,
      productCode: drugs.productCode,
      drugName: books.drugNameSnapshot,
      drugLicenseNo: books.drugLicenseNoSnapshot,
      supplierName: books.supplierNameSnapshot,
      status: books.status,
    })
    .from(books)
    .innerJoin(organizations, eq(books.organizationId, organizations.id))
    .innerJoin(users, eq(users.organizationId, organizations.id))
    .innerJoin(drugs, eq(books.drugId, drugs.id))
    .where(and(...filters))
    .limit(1);
  if (!book) throw new DomainError("NOT_FOUND", "找不到紀錄簿");

  const purchaseRows = await db
    .select()
    .from(purchases)
    .where(eq(purchases.bookId, bookId))
    .orderBy(asc(purchases.purchaseDate), asc(purchases.createdAt), asc(purchases.id));
  const saleRows = await db
    .select({
      id: sales.id,
      saleDate: sales.saleDate,
      targetType: sales.targetType,
      targetName: sales.targetName,
      quantity: sales.quantity,
      invoiceOrReceiptNo: sales.invoiceOrReceiptNo,
      hasPrescription: sales.hasPrescription,
      note: sales.note,
      status: sales.status,
      lotNo: saleAllocations.lotNoSnapshot,
      packageType: purchases.packageType,
      allocatedQuantity: saleAllocations.allocatedQuantity,
      createdAt: sales.createdAt,
    })
    .from(sales)
    .innerJoin(saleAllocations, eq(sales.id, saleAllocations.saleId))
    .innerJoin(purchases, eq(saleAllocations.purchaseId, purchases.id))
    .where(and(
      eq(sales.bookId, bookId),
      prescription ? eq(sales.hasPrescription, prescription === "YES") : undefined,
    ))
    .orderBy(asc(sales.saleDate), asc(sales.createdAt), asc(saleAllocations.id));
  return { book, purchases: purchaseRows, sales: saleRows };
}

export async function dashboardSummary(actor: Actor) {
  const rows = await listBooks(actor);
  return {
    bookCount: rows.length,
    activeBookCount: rows.filter((item) => item.status === "ACTIVE").length,
    recentBooks: rows.slice(0, 5),
  };
}

export async function listOrganizations(search = "") {
  const keyword = search.trim();
  return db
    .select({
      id: organizations.id,
      companyName: organizations.companyName,
      businessAddress: organizations.businessAddress,
      responsiblePerson: organizations.responsiblePerson,
      sellerLicenseNo: organizations.sellerLicenseNo,
      status: organizations.status,
      login: users.login,
      displayName: users.displayName,
    })
    .from(organizations)
    .leftJoin(users, eq(users.organizationId, organizations.id))
    .where(keyword ? ilike(organizations.companyName, `%${keyword}%`) : undefined)
    .orderBy(asc(organizations.companyName));
}

export async function getOrganizationAdmin(id: string) {
  const [row] = await db
    .select({
      id: organizations.id,
      companyName: organizations.companyName,
      businessAddress: organizations.businessAddress,
      responsiblePerson: organizations.responsiblePerson,
      sellerLicenseNo: organizations.sellerLicenseNo,
      status: organizations.status,
      userId: users.id,
      login: users.login,
      displayName: users.displayName,
    })
    .from(organizations)
    .innerJoin(users, eq(users.organizationId, organizations.id))
    .where(eq(organizations.id, id))
    .limit(1);
  return row ?? null;
}

export async function getDrugAdmin(id: string) {
  const [row] = await db.select().from(drugs).where(eq(drugs.id, id)).limit(1);
  return row ?? null;
}

export async function listAllDrugs(search = "") {
  const keyword = search.trim();
  return db
    .select()
    .from(drugs)
    .where(keyword ? or(ilike(drugs.productCode, `%${keyword}%`), ilike(drugs.name, `%${keyword}%`)) : undefined)
    .orderBy(asc(drugs.name));
}

export interface AuditLogFilters {
  from?: string;
  to?: string;
  actorId?: string;
  actorSearch?: string;
  action?: string;
}

export async function listAuditFilterOptions() {
  const [operators, actionRows] = await Promise.all([
    db.select({
      id: users.id,
      displayName: users.displayName,
      login: users.login,
      companyName: organizations.companyName,
    })
      .from(users)
      .leftJoin(organizations, eq(users.organizationId, organizations.id))
      .orderBy(asc(users.displayName)),
    db.selectDistinct({ action: auditLogs.action }).from(auditLogs).orderBy(asc(auditLogs.action)),
  ]);
  return { operators, actions: actionRows.map((row) => row.action) };
}

export async function listAuditLogs(filters: AuditLogFilters = {}) {
  const conditions = [];
  if (filters.from) conditions.push(gte(auditLogs.createdAt, new Date(`${filters.from}T00:00:00+08:00`)));
  if (filters.to) conditions.push(lte(auditLogs.createdAt, new Date(`${filters.to}T23:59:59.999+08:00`)));
  if (filters.actorId) conditions.push(eq(auditLogs.actorUserId, filters.actorId));
  if (filters.actorSearch) {
    const keyword = `%${filters.actorSearch}%`;
    conditions.push(or(ilike(users.displayName, keyword), ilike(users.login, keyword), ilike(organizations.companyName, keyword))!);
  }
  if (filters.action) conditions.push(eq(auditLogs.action, filters.action));
  return db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      actor: users.displayName,
      actorLogin: users.login,
      companyName: organizations.companyName,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .innerJoin(users, eq(auditLogs.actorUserId, users.id))
    .leftJoin(organizations, eq(auditLogs.organizationId, organizations.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(auditLogs.createdAt))
    .limit(500);
}
