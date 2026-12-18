import { z } from "zod";

export const OPENING_INVENTORY_HEADERS = [
  "門市登入帳號",
  "品號",
  "藥證字號",
  "批號",
  "期初數量",
  "包裝類別",
  "盤點基準日",
] as const;

const integerQuantity = z.string().trim().regex(/^\d+$/, "期初數量必須為整數").refine((value) => Number(value) >= 1, "期初數量必須至少為 1");

export const openingInventoryRowInput = z.object({
  storeLogin: z.string().trim().min(3).max(64),
  productCode: z.string().trim().min(1).max(100),
  drugLicenseNo: z.string().trim().min(1).max(100),
  lotNo: z.string().trim().min(1).max(100),
  quantity: integerQuantity,
  packageType: z.enum(["盒", "瓶"]),
  snapshotDate: z.iso.date(),
}).superRefine((row, context) => {
  if (row.snapshotDate > todayInTaipei()) {
    context.addIssue({ code: "custom", path: ["snapshotDate"], message: "盤點基準日不得晚於今日" });
  }
});

export type OpeningInventoryRowInput = z.infer<typeof openingInventoryRowInput>;

export function openingInventoryRowKey(row: OpeningInventoryRowInput): string {
  return [row.storeLogin, row.productCode, row.drugLicenseNo, row.lotNo, row.snapshotDate]
    .map((value) => value.trim().toLocaleUpperCase("zh-Hant"))
    .join("|");
}

export function todayInTaipei(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
