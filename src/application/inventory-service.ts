import { allocateFifo } from "@/domain/fifo";
import { DomainError } from "@/domain/errors";
import { parseQuantity } from "@/domain/quantity";
import { addPurchaseInput, createBookInput, createSaleInput } from "@/domain/validation";
import type { Actor, InventoryRepository } from "./ports";

export class InventoryService {
  constructor(private readonly repository: InventoryRepository) {}

  async createBook(actor: Actor, rawInput: unknown, requestId: string): Promise<string> {
    const input = createBookInput.parse(rawInput);
    const targetOrganizationId = actor.role === "ADMIN" ? input.organizationId ?? actor.organizationId : actor.organizationId;
    if (!targetOrganizationId) throw new DomainError("VALIDATION_ERROR", "請先指定目標營業主體");
    const scopedActor = { ...actor, organizationId: targetOrganizationId };
    const quantity = parseQuantity(input.quantity);
    return this.repository.transaction(async (transaction) => {
      const drug = await transaction.getActiveDrug(input.drugId);
      if (!drug) throw new DomainError("NOT_FOUND", "找不到可用藥品");
      const duplicate = await transaction.findActiveBook(targetOrganizationId, drug.id, drug.licenseNo);
      if (duplicate) throw new DomainError("CONFLICT", "此藥品已有有效紀錄簿", { bookId: duplicate.id });
      return transaction.createBookWithPurchase(scopedActor, input, drug, quantity, requestId);
    });
  }

  async addPurchase(actor: Actor, bookId: string, rawInput: unknown, requestId: string): Promise<string> {
    const input = addPurchaseInput.parse(rawInput);
    const quantity = parseQuantity(input.quantity);
    return this.repository.transaction(async (transaction) => {
      const book = await transaction.assertBookAccess(bookId, actor);
      const scopedActor = actor.role === "ADMIN" ? { ...actor, organizationId: book.organizationId } : actor;
      return transaction.addPurchase(scopedActor, bookId, input, quantity, requestId);
    });
  }

  async createSale(
    actor: Actor,
    bookId: string,
    rawInput: unknown,
    requestId: string,
    idempotencyKey?: string,
  ): Promise<string> {
    const input = createSaleInput.parse(rawInput);
    const quantity = parseQuantity(input.quantity);
    return this.repository.transaction(async (transaction) => {
      const book = await transaction.assertBookAccess(bookId, actor);
      const scopedActor = actor.role === "ADMIN" ? { ...actor, organizationId: book.organizationId } : actor;
      if (idempotencyKey) {
        const previous = await transaction.findSaleByIdempotency(bookId, idempotencyKey);
        if (previous) return previous.id;
      }
      const lots = await transaction.lockAvailablePurchases(bookId);
      const allocations = allocateFifo(lots, quantity);
      return transaction.createSaleWithAllocations(scopedActor, bookId, input, quantity, allocations, requestId, idempotencyKey);
    });
  }
}
