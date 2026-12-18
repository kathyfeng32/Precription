import { DomainError } from "./errors";
import { addQuantities, type Quantity } from "./quantity";

export interface AvailablePurchaseLot {
  id: string;
  lotNo: string;
  purchaseDate: string;
  createdAt: Date;
  remainingQuantity: Quantity;
}

export interface LotAllocation {
  purchaseId: string;
  lotNo: string;
  quantity: Quantity;
}

function compareLots(left: AvailablePurchaseLot, right: AvailablePurchaseLot): number {
  return (
    left.purchaseDate.localeCompare(right.purchaseDate) ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

export function allocateFifo(
  purchases: readonly AvailablePurchaseLot[],
  requestedQuantity: Quantity,
): LotAllocation[] {
  const available = addQuantities(purchases.map((item) => item.remainingQuantity));
  if (available < requestedQuantity) {
    throw new DomainError("INSUFFICIENT_STOCK", "可用庫存不足", {
      availableQuantity: available,
      requestedQuantity,
    });
  }

  let remaining = requestedQuantity as number;
  const allocations: LotAllocation[] = [];
  for (const purchase of [...purchases].sort(compareLots)) {
    if (remaining === 0) break;
    if (purchase.remainingQuantity <= 0) continue;
    const quantity = Math.min(remaining, purchase.remainingQuantity) as Quantity;
    allocations.push({ purchaseId: purchase.id, lotNo: purchase.lotNo, quantity });
    remaining -= quantity;
  }
  return allocations;
}
