import { describe, expect, it } from "vitest";
import { openingInventoryRowInput, openingInventoryRowKey } from "@/domain/opening-inventory";

const validRow = {
  storeLogin: "demo",
  productCode: "ITEM-001",
  drugLicenseNo: "動物藥製字第001號",
  lotNo: "LOT-A",
  quantity: "5",
  packageType: "盒" as const,
  snapshotDate: "2026-08-28",
};

describe("期初庫存資料判定", () => {
  it("接受完整且數量為正整數的資料", () => {
    expect(openingInventoryRowInput.parse(validRow)).toEqual(validRow);
  });

  it("拒絕小數、零及負數數量", () => {
    for (const quantity of ["1.5", "0", "-1"]) {
      expect(openingInventoryRowInput.safeParse({ ...validRow, quantity }).success).toBe(false);
    }
  });

  it("以門市、品號、藥證、批號及盤點日建立穩定的重複判定鍵", () => {
    expect(openingInventoryRowKey(validRow)).toBe("DEMO|ITEM-001|動物藥製字第001號|LOT-A|2026-08-28");
    expect(openingInventoryRowKey({ ...validRow, quantity: "99" })).toBe(openingInventoryRowKey(validRow));
  });
});
