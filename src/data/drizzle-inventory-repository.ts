import "server-only";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { db, type Database } from "./db";
import { auditLogs, books, drugs, purchases, saleAllocations, sales } from "./schema";
import type { Actor, DrugSnapshot, InventoryRepository, InventoryTransaction } from "@/application/ports";
import type { AddPurchaseInput, CreateBookInput, CreateSaleInput } from "@/domain/validation";
import type { AvailablePurchaseLot, LotAllocation } from "@/domain/fifo";
import { DomainError } from "@/domain/errors";
import { formatQuantity, quantityFromDatabase, type Quantity } from "@/domain/quantity";

type TransactionClient = Pick<Database, "select" | "insert" | "update" | "execute">;

class DrizzleInventoryTransaction implements InventoryTransaction {
  constructor(private readonly tx: TransactionClient) {}

  async getActiveDrug(drugId: string): Promise<DrugSnapshot | null> {
    const [row] = await this.tx
      .select({ id: drugs.id, productCode: drugs.productCode, name: drugs.name, licenseNo: drugs.drugLicenseNo, supplierName: drugs.supplierName })
      .from(drugs)
      .where(and(eq(drugs.id, drugId), eq(drugs.status, "ACTIVE")))
      .limit(1);
    return row ?? null;
  }

  async assertBookAccess(bookId: string, actor: Actor) {
    const filters = [eq(books.id, bookId)];
    if (actor.role !== "ADMIN" || actor.organizationId) {
      if (!actor.organizationId) throw new DomainError("FORBIDDEN", "無權限存取此紀錄簿");
      filters.push(eq(books.organizationId, actor.organizationId));
    }
    const [row] = await this.tx
      .select({ id: books.id, organizationId: books.organizationId, supplierName: books.supplierNameSnapshot })
      .from(books)
      .where(and(...filters))
      .limit(1);
    if (!row) throw new DomainError("NOT_FOUND", "找不到紀錄簿");
    return row;
  }

  async findActiveBook(organizationId: string, drugId: string, licenseNo: string) {
    const [row] = await this.tx
      .select({ id: books.id })
      .from(books)
      .where(and(
        eq(books.organizationId, organizationId),
        eq(books.drugId, drugId),
        eq(books.drugLicenseNoSnapshot, licenseNo),
        eq(books.status, "ACTIVE"),
      ))
      .limit(1);
    return row ?? null;
  }

  async createBookWithPurchase(
    actor: Actor,
    input: CreateBookInput,
    drug: DrugSnapshot,
    quantity: Quantity,
    requestId: string,
  ): Promise<string> {
    if (!actor.organizationId) throw new DomainError("VALIDATION_ERROR", "缺少營業主體");
    const [book] = await this.tx
      .insert(books)
      .values({
        organizationId: actor.organizationId,
        drugId: drug.id,
        drugNameSnapshot: drug.name,
        drugLicenseNoSnapshot: drug.licenseNo,
        supplierNameSnapshot: drug.supplierName,
        createdBy: actor.userId,
      })
      .returning({ id: books.id });
    const [purchase] = await this.tx
      .insert(purchases)
      .values({
        bookId: book.id,
        purchaseDate: input.purchaseDate,
        lotNo: input.lotNo,
        packageType: input.packageType,
        quantity: formatQuantity(quantity),
        remainingQuantity: formatQuantity(quantity),
        supplierNameSnapshot: drug.supplierName,
        createdBy: actor.userId,
      })
      .returning({ id: purchases.id });
    await this.audit(actor, "BOOK_CREATED", "book", book.id, requestId, { purchaseId: purchase.id });
    return book.id;
  }

  async addPurchase(
    actor: Actor,
    bookId: string,
    input: AddPurchaseInput,
    quantity: Quantity,
    requestId: string,
  ): Promise<string> {
    const book = await this.assertBookAccess(bookId, actor);
    const [purchase] = await this.tx
      .insert(purchases)
      .values({
        bookId,
        purchaseDate: input.purchaseDate,
        lotNo: input.lotNo,
        packageType: input.packageType,
        quantity: formatQuantity(quantity),
        remainingQuantity: formatQuantity(quantity),
        supplierNameSnapshot: book.supplierName,
        createdBy: actor.userId,
      })
      .returning({ id: purchases.id });
    await this.audit(actor, "PURCHASE_CREATED", "purchase", purchase.id, requestId, { bookId });
    return purchase.id;
  }

  async lockAvailablePurchases(bookId: string): Promise<AvailablePurchaseLot[]> {
    const rows = await this.tx
      .select({
        id: purchases.id,
        lotNo: purchases.lotNo,
        purchaseDate: purchases.purchaseDate,
        createdAt: purchases.createdAt,
        remainingQuantity: purchases.remainingQuantity,
      })
      .from(purchases)
      .where(and(eq(purchases.bookId, bookId), eq(purchases.status, "ACTIVE"), gt(purchases.remainingQuantity, "0")))
      .orderBy(asc(purchases.purchaseDate), asc(purchases.createdAt), asc(purchases.id))
      .for("update");
    return rows.map((row) => ({ ...row, remainingQuantity: quantityFromDatabase(row.remainingQuantity) }));
  }

  async findSaleByIdempotency(bookId: string, key: string) {
    const [row] = await this.tx
      .select({ id: sales.id })
      .from(sales)
      .where(and(eq(sales.bookId, bookId), eq(sales.idempotencyKey, key)))
      .limit(1);
    return row ?? null;
  }

  async createSaleWithAllocations(
    actor: Actor,
    bookId: string,
    input: CreateSaleInput,
    quantity: Quantity,
    allocations: readonly LotAllocation[],
    requestId: string,
    idempotencyKey?: string,
  ): Promise<string> {
    const [sale] = await this.tx
      .insert(sales)
      .values({
        bookId,
        saleDate: input.saleDate,
        targetType: input.targetType,
        targetName: input.targetName,
        quantity: formatQuantity(quantity),
        invoiceOrReceiptNo: input.invoiceOrReceiptNo,
        hasPrescription: input.hasPrescription,
        note: input.note,
        idempotencyKey,
        createdBy: actor.userId,
      })
      .returning({ id: sales.id });

    for (const allocation of allocations) {
      await this.tx.insert(saleAllocations).values({
        saleId: sale.id,
        purchaseId: allocation.purchaseId,
        lotNoSnapshot: allocation.lotNo,
        allocatedQuantity: formatQuantity(allocation.quantity),
      });
      const updated = await this.tx
        .update(purchases)
        .set({
          remainingQuantity: sql`${purchases.remainingQuantity} - ${formatQuantity(allocation.quantity)}::numeric`,
          updatedAt: new Date(),
        })
        .where(and(eq(purchases.id, allocation.purchaseId), sql`${purchases.remainingQuantity} >= ${formatQuantity(allocation.quantity)}::numeric`))
        .returning({ id: purchases.id });
      if (updated.length !== 1) throw new DomainError("CONFLICT", "庫存已被其他交易更新，請重新送出");
    }

    await this.audit(actor, "SALE_CREATED", "sale", sale.id, requestId, {
      bookId,
      hasPrescription: input.hasPrescription,
      allocations: allocations.map((item) => ({ ...item, quantity: formatQuantity(item.quantity) })),
    });
    return sale.id;
  }

  private async audit(
    actor: Actor,
    action: string,
    resourceType: string,
    resourceId: string,
    requestId: string,
    afterJson: Record<string, unknown>,
  ) {
    await this.tx.insert(auditLogs).values({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      action,
      resourceType,
      resourceId,
      requestId,
      afterJson,
    });
  }
}

export class DrizzleInventoryRepository implements InventoryRepository {
  async transaction<T>(callback: (transaction: InventoryTransaction) => Promise<T>): Promise<T> {
    return db.transaction((transaction) => callback(new DrizzleInventoryTransaction(transaction)));
  }
}
