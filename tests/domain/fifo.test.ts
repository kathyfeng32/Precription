import { describe, expect, it } from "vitest";
import { allocateFifo } from "@/domain/fifo";
import { DomainError } from "@/domain/errors";
import { formatQuantity, parseQuantity } from "@/domain/quantity";

const lot = (id: string, quantity: string, date = "2026-01-01", created = "2026-01-01T00:00:00Z") => ({
  id,
  lotNo: `LOT-${id}`,
  purchaseDate: date,
  createdAt: new Date(created),
  remainingQuantity: parseQuantity(quantity),
});

describe("FIFO 批號分配", () => {
  it("從最早批次扣除", () => {
    const result = allocateFifo([lot("B", "10", "2026-02-01"), lot("A", "10")], parseQuantity("4"));
    expect(result.map((item) => [item.lotNo, formatQuantity(item.quantity)])).toEqual([["LOT-A", "4"]]);
  });

  it("跨批拆分", () => {
    const result = allocateFifo([lot("A", "3"), lot("B", "10", "2026-02-01")], parseQuantity("5"));
    expect(result.map((item) => formatQuantity(item.quantity))).toEqual(["3", "2"]);
  });

  it("庫存不足時整筆拒絕", () => {
    expect(() => allocateFifo([lot("A", "8")], parseQuantity("9"))).toThrowError(DomainError);
  });

  it("相同購入日依建立時間與 ID 排序", () => {
    const result = allocateFifo(
      [lot("C", "1", "2026-01-01", "2026-01-02T00:00:00Z"), lot("B", "1"), lot("A", "1")],
      parseQuantity("2"),
    );
    expect(result.map((item) => item.purchaseId)).toEqual(["A", "B"]);
  });
});
