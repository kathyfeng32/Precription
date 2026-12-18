import { notFound, redirect } from "next/navigation";
import { getBookDetail } from "@/data/queries";
import { DomainError } from "@/domain/errors";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { PrintButton } from "@/ui/books/print-button";

export const metadata = { title: "紀錄簿列印" };

export default async function PrintBookPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ prescription?: string }> }) {
  const actor = await getCurrentUser(); if (!actor) redirect("/login");
  if (actor.role !== "ADMIN") redirect("/books");
  const prescriptionParam = (await searchParams).prescription;
  const prescription = prescriptionParam === "YES" || prescriptionParam === "NO" ? prescriptionParam : undefined;
  let detail; try { detail = await getBookDetail(actor, (await params).id, prescription); } catch (error) { if (error instanceof DomainError && error.code === "NOT_FOUND") notFound(); throw error; }
  return <div className="print-shell"><div className="print-toolbar"><PrintButton /></div><article className="legal-book">
    <header><h1>動物用藥品販賣業者販賣獸醫師（佐）處方藥品紀錄簿</h1><span className="print-page-number" aria-label="頁碼"></span></header>
    <table className="legal-table"><tbody>
      <tr><th>公司或商號名稱</th><td>{detail.book.companyName}</td><th>營業場所地址</th><td>{detail.book.businessAddress}</td></tr>
      <tr><th>負責人姓名</th><td>{detail.book.responsiblePerson}</td><th>動物用藥品販賣業許可證字號</th><td>{detail.book.sellerLicenseNo}</td></tr>
      <tr><th>藥品名稱</th><td>{detail.book.drugName}</td><th>許可證字號</th><td>{detail.book.drugLicenseNo}</td></tr>
      <tr><th>購入日期</th><td>{detail.purchases.map((item) => item.purchaseDate).join("、")}</td><th>供應商名稱</th><td>{detail.book.supplierName}</td></tr>
      <tr><th>購入數量、批號及包裝類別</th><td colSpan={3}>{detail.purchases.map((item) => `${Number(item.quantity)}／${item.lotNo}／${item.packageType}`).join("；")}</td></tr>
      <tr><th className="sale-band" colSpan={4}>販　賣　情　形</th></tr>
    </tbody></table>
    <table className="legal-table sale-table"><thead><tr><th>日期</th><th>批號</th><th>銷售對象</th><th>銷售數量</th><th>發票號碼或收據存根聯號碼</th><th>備註</th></tr></thead><tbody>{detail.sales.map((item, index) => <tr key={`${item.id}-${index}`}><td>{item.saleDate}</td><td>{item.lotNo}</td><td>{item.targetName || ({ OWNER: "飼主", VET_CLINIC: "獸醫診療機構", DEALER: "販賣業者" }[item.targetType])}</td><td>{Number(item.allocatedQuantity)}</td><td>{item.invoiceOrReceiptNo}</td><td>{item.status === "VOIDED" ? `已作廢：${item.note ?? ""}` : item.note}</td></tr>)}{Array.from({ length: Math.max(10 - detail.sales.length, 0) }).map((_, index) => <tr key={`blank-${index}`} className="blank-row"><td></td><td></td><td></td><td></td><td></td><td></td></tr>)}</tbody></table>
  </article></div>;
}
