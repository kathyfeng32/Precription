import { DomainError } from "./errors";

export type Quantity = number & { readonly __brand: "QuantityUnits" };

export function parseQuantity(value: string | number): Quantity {
  const raw = typeof value === "number" ? String(value) : value.trim();
  if (!/^\d+$/.test(raw)) {
    throw new DomainError("VALIDATION_ERROR", "數量必須為 1 以上的整數");
  }
  const quantity = Number(raw);
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new DomainError("VALIDATION_ERROR", "數量必須為 1 以上的整數");
  }
  return quantity as Quantity;
}

export function quantityFromDatabase(value: string): Quantity {
  const quantity = Number(value);
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new DomainError("VALIDATION_ERROR", "資料庫中的數量必須為 1 以上的整數");
  }
  return quantity as Quantity;
}

export function formatQuantity(value: Quantity): string {
  return String(value);
}

export function addQuantities(values: readonly Quantity[]): Quantity {
  return values.reduce((sum, value) => sum + value, 0) as Quantity;
}
