import type { AddPurchaseInput, CreateBookInput, CreateSaleInput } from "@/domain/validation";
import type { AvailablePurchaseLot, LotAllocation } from "@/domain/fifo";
import type { Quantity } from "@/domain/quantity";

export interface Actor {
  userId: string;
  organizationId: string | null;
  role: "USER" | "ADMIN";
}

export interface DrugSnapshot {
  id: string;
  productCode: string;
  name: string;
  licenseNo: string;
  supplierName: string;
}

export interface InventoryTransaction {
  getActiveDrug(drugId: string): Promise<DrugSnapshot | null>;
  assertBookAccess(bookId: string, actor: Actor): Promise<{ id: string; organizationId: string; supplierName: string }>;
  findActiveBook(organizationId: string, drugId: string, licenseNo: string): Promise<{ id: string } | null>;
  createBookWithPurchase(actor: Actor, input: CreateBookInput, drug: DrugSnapshot, quantity: Quantity, requestId: string): Promise<string>;
  addPurchase(actor: Actor, bookId: string, input: AddPurchaseInput, quantity: Quantity, requestId: string): Promise<string>;
  lockAvailablePurchases(bookId: string): Promise<AvailablePurchaseLot[]>;
  findSaleByIdempotency(bookId: string, key: string): Promise<{ id: string } | null>;
  createSaleWithAllocations(
    actor: Actor,
    bookId: string,
    input: CreateSaleInput,
    quantity: Quantity,
    allocations: readonly LotAllocation[],
    requestId: string,
    idempotencyKey?: string,
  ): Promise<string>;
}

export interface InventoryRepository {
  transaction<T>(callback: (transaction: InventoryTransaction) => Promise<T>): Promise<T>;
}
