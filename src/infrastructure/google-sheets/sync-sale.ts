import "server-only";
import type { getBookDetail } from "@/data/queries";
import { DomainError } from "@/domain/errors";

const trialStoreLogins = new Set(["BA002", "BC003", "BC001"]);
const targetLabels = {
  OWNER: "飼主",
  VET_CLINIC: "獸醫診療機構",
  DEALER: "販賣業者",
} as const;

type BookDetail = Awaited<ReturnType<typeof getBookDetail>>;

export async function syncSaleToGoogleSheets({
  actorLogin,
  saleId,
  detail,
}: {
  actorLogin: string;
  saleId: string;
  detail: BookDetail;
}): Promise<void> {
  if (!trialStoreLogins.has(detail.book.storeLogin)) return;

  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  const webhookSecret = process.env.GOOGLE_SHEETS_WEBHOOK_SECRET;
  if (!webhookUrl || !webhookSecret) return;

  const allocations = detail.sales.filter((sale) => sale.id === saleId);
  if (!allocations.length) {
    throw new DomainError("EXTERNAL_SERVICE_ERROR", "銷售已完成，但找不到可同步的批號配置，請聯絡管理員", { saleId });
  }

  const payload = {
    secret: webhookSecret,
    storeLogin: detail.book.storeLogin,
    productCode: detail.book.productCode,
    saleId,
    actorLogin,
    allocations: allocations.map((sale) => ({
      saleDate: sale.saleDate,
      createdAt: sale.createdAt.toISOString(),
      lotNo: sale.lotNo,
      targetType: targetLabels[sale.targetType],
      targetName: sale.targetName ?? "",
      quantity: Number(sale.allocatedQuantity),
      packageType: sale.packageType,
      hasPrescription: sale.hasPrescription ? "是" : "否",
      invoiceOrReceiptNo: sale.invoiceOrReceiptNo,
      note: sale.note ?? "",
    })),
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json() as { ok?: boolean; error?: string };
    if (!response.ok || !body.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
  } catch (error) {
    console.error("Google Sheets sale sync failed", { saleId, error });
    throw new DomainError(
      "EXTERNAL_SERVICE_ERROR",
      "銷售已完成，但Google試算表同步暫時失敗；請在原頁面重新按一次確認銷售",
      { saleId },
    );
  }
}
