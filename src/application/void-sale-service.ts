import "server-only";
import { and, eq, sql } from "drizzle-orm";
import type { Actor } from "./ports";
import { DomainError } from "@/domain/errors";
import { db } from "@/data/db";
import { auditLogs, books, purchases, saleAllocations, sales } from "@/data/schema";

export async function voidSale(actor: Actor, saleId: string, reason: string, requestId: string): Promise<void> {
  if (actor.role !== "ADMIN") throw new DomainError("FORBIDDEN", "只有管理者可作廢銷售");
  const normalized = reason.trim();
  if (!normalized) throw new DomainError("VALIDATION_ERROR", "作廢原因不可空白");

  await db.transaction(async (tx) => {
    const filters = [eq(sales.id, saleId)];
    if (actor.organizationId) filters.push(eq(books.organizationId, actor.organizationId));
    const [sale] = await tx
      .select({ sale: sales, organizationId: books.organizationId })
      .from(sales)
      .innerJoin(books, eq(sales.bookId, books.id))
      .where(and(...filters))
      .for("update")
      .limit(1);
    if (!sale) throw new DomainError("NOT_FOUND", "找不到銷售紀錄");
    if (sale.sale.status === "VOIDED") throw new DomainError("CONFLICT", "此銷售已作廢");
    const allocations = await tx.select().from(saleAllocations).where(eq(saleAllocations.saleId, saleId));
    for (const allocation of allocations) {
      await tx
        .update(purchases)
        .set({ remainingQuantity: sql`${purchases.remainingQuantity} + ${allocation.allocatedQuantity}::numeric`, updatedAt: new Date() })
        .where(eq(purchases.id, allocation.purchaseId));
    }
    await tx.update(sales).set({ status: "VOIDED", voidReason: normalized, voidedAt: new Date(), voidedBy: actor.userId }).where(eq(sales.id, saleId));
    await tx.insert(auditLogs).values({
      actorUserId: actor.userId,
      organizationId: sale.organizationId,
      action: "SALE_VOIDED",
      resourceType: "sale",
      resourceId: saleId,
      beforeJson: { status: sale.sale.status },
      afterJson: { status: "VOIDED", reason: normalized },
      requestId,
    });
  });
}
