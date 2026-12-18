import { appConfig } from "@/config/app";
import { z } from "zod";

const todayInTaipei = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: appConfig.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const nonFutureDate = z.iso.date().refine((value) => value <= todayInTaipei(), "日期不得晚於今日");
const quantity = z.string().trim().regex(/^\d+$/, "數量必須為整數").refine((v) => Number(v) >= 1, "數量必須至少為 1");

export const createBookInput = z.object({
  organizationId: z.uuid().optional(),
  drugId: z.uuid(),
  purchaseDate: nonFutureDate,
  lotNo: z.string().trim().min(1).max(100),
  packageType: z.enum(appConfig.packageTypes),
  quantity,
});

export const addPurchaseInput = createBookInput.omit({ drugId: true, organizationId: true });

export const createSaleInput = z.object({
  saleDate: nonFutureDate,
  targetType: z.enum(appConfig.targetTypes),
  targetName: z.string().trim().max(200).optional().transform((v) => v || undefined),
  quantity,
  invoiceOrReceiptNo: z.string().trim().min(1).max(100),
  hasPrescription: z.union([z.boolean(), z.literal("on"), z.literal("true")]).optional()
    .transform((value) => value === true || value === "on" || value === "true"),
  note: z.string().trim().max(500).optional().transform((v) => v || undefined),
});

export const loginInput = z.object({
  login: z.string().trim().min(3).max(64),
  password: z.string().min(4).max(128),
});

export const createOrganizationInput = z.object({
  login: z.string().trim().min(3).max(64),
  displayName: z.string().trim().min(1).max(100),
  password: z.string().min(4).max(128),
  companyName: z.string().trim().min(1).max(200),
  businessAddress: z.string().trim().min(1).max(500),
  responsiblePerson: z.string().trim().min(1).max(100),
  sellerLicenseNo: z.string().trim().min(1).max(100),
});

export const drugInput = z.object({
  productCode: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(200),
  drugLicenseNo: z.string().trim().min(1).max(100),
  supplierName: z.string().trim().min(1).max(200),
});

export const updateOrganizationInput = z.object({
  displayName: z.string().trim().min(1).max(100),
  companyName: z.string().trim().min(1).max(200),
  businessAddress: z.string().trim().min(1).max(500),
  responsiblePerson: z.string().trim().min(1).max(100),
  sellerLicenseNo: z.string().trim().min(1).max(100),
  status: z.enum(["ACTIVE", "DISABLED"]),
});

export type CreateBookInput = z.infer<typeof createBookInput>;
export type AddPurchaseInput = z.infer<typeof addPurchaseInput>;
export type CreateSaleInput = z.infer<typeof createSaleInput>;
