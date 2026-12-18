import { describe, expect, it, vi } from "vitest";
import { InventoryService } from "@/application/inventory-service";
import type { Actor, InventoryRepository, InventoryTransaction } from "@/application/ports";
import { parseQuantity } from "@/domain/quantity";

const actor: Actor = { userId: "user-1", organizationId: "org-1", role: "USER" };
const saleInput = { saleDate: "2026-01-10", targetType: "OWNER", quantity: "5", invoiceOrReceiptNo: "INV-1" };

function transactionWithStock(stock: string) {
  const createSaleWithAllocations = vi.fn().mockResolvedValue("sale-1");
  const transaction: InventoryTransaction = {
    getActiveDrug: vi.fn(),
    assertBookAccess: vi.fn().mockResolvedValue({ id: "book-1", organizationId: "org-1", supplierName: "供應商" }),
    findActiveBook: vi.fn(),
    createBookWithPurchase: vi.fn(),
    addPurchase: vi.fn(),
    lockAvailablePurchases: vi.fn().mockResolvedValue([{ id: "purchase-1", lotNo: "LOT-A", purchaseDate: "2026-01-01", createdAt: new Date("2026-01-01"), remainingQuantity: parseQuantity(stock) }]),
    findSaleByIdempotency: vi.fn().mockResolvedValue(null),
    createSaleWithAllocations,
  };
  const repository: InventoryRepository = { transaction: (callback) => callback(transaction) };
  return { service: new InventoryService(repository), transaction, createSaleWithAllocations };
}

describe("InventoryService 銷售流程", () => {
  it("在一個 repository 交易中完成 FIFO 並傳入配置", async () => {
    const { service, createSaleWithAllocations } = transactionWithStock("8");
    await expect(service.createSale(actor, "book-1", saleInput, "req-1", "key-1")).resolves.toBe("sale-1");
    expect(createSaleWithAllocations).toHaveBeenCalledOnce();
    expect(createSaleWithAllocations.mock.calls[0][2]).toMatchObject({ hasPrescription: false });
    expect(createSaleWithAllocations.mock.calls[0][4]).toMatchObject([{ purchaseId: "purchase-1", lotNo: "LOT-A" }]);
  });

  it("保留銷售登錄的處方箋勾選狀態", async () => {
    const { service, createSaleWithAllocations } = transactionWithStock("8");
    await service.createSale(actor, "book-1", { ...saleInput, hasPrescription: "on" }, "req-prescription");
    expect(createSaleWithAllocations.mock.calls[0][2]).toMatchObject({ hasPrescription: true });
  });

  it("庫存不足時不建立銷售", async () => {
    const { service, createSaleWithAllocations } = transactionWithStock("4");
    await expect(service.createSale(actor, "book-1", saleInput, "req-1")).rejects.toMatchObject({ code: "INSUFFICIENT_STOCK" });
    expect(createSaleWithAllocations).not.toHaveBeenCalled();
  });

  it("相同冪等鍵直接回傳既有銷售", async () => {
    const { service, transaction, createSaleWithAllocations } = transactionWithStock("8");
    vi.mocked(transaction.findSaleByIdempotency).mockResolvedValue({ id: "sale-existing" });
    await expect(service.createSale(actor, "book-1", saleInput, "req-1", "same-key")).resolves.toBe("sale-existing");
    expect(createSaleWithAllocations).not.toHaveBeenCalled();
  });
});
