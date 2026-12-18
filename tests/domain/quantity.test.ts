import { describe, expect, it } from "vitest";
import { formatQuantity, parseQuantity } from "@/domain/quantity";

describe("數量值物件", () => {
  it.each(["1", "25", "999"])("接受合法數量 %s", (value) => {
    expect(formatQuantity(parseQuantity(value))).toBe(value);
  });

  it.each(["0", "-1", "1.0", "1.2", "0.001", "abc", ""])("拒絕非法數量 %s", (value) => {
    expect(() => parseQuantity(value)).toThrow();
  });
});
