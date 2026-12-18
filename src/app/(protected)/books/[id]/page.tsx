import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getBookDetail } from "@/data/queries";
import { DomainError } from "@/domain/errors";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { VoidSaleButton } from "@/ui/books/void-sale-button";

export const metadata = { title: "紀錄簿明細" };

export default async function BookDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ prescription?: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (actor.role !== "ADMIN") redirect(`/sales/new?bookId=${(await params).id}`);
  const id = (await params).id;
  const prescriptionParam = (await searchParams).prescription;
  const prescription = prescriptionParam === "YES" || prescriptionParam === "NO" ? prescriptionParam : undefined;
  let detail;
  try { detail = await getBookDetail(actor, id, prescription); } catch (error) { if (error instanceof DomainError && error.code === "NOT_FOUND") notFound(); throw error; }
  const available = detail.purchases.filter((item) => item.status === "ACTIVE").reduce((sum, item) => sum + Number(item.remainingQuantity), 0);
  return <div className="page-stack">
    <header className="page-header"><div><p className="eyebrow">藥品紀錄簿</p><h1>{detail.book.drugName}</h1><p>{detail.book.drugLicenseNo} · {detail.book.companyName}</p></div><div className="header-actions"><Link className="button button-primary" href={`/sales/new?bookId=${id}`}>銷售登錄</Link><Link className="button button-secondary" href={`/purchases/new?bookId=${id}`}>新增進貨</Link><Link className="button button-secondary" href={prescription ? `/books/${id}/print?prescription=${prescription}` : `/books/${id}/print`} target="_blank">列印預覽</Link></div></header>
    <section className="book-summary"><div><span>可用庫存</span><strong>{available.toLocaleString("zh-TW", { maximumFractionDigits: 0 })}</strong></div><dl><div><dt>供應商</dt><dd>{detail.book.supplierName}</dd></div><div><dt>營業場所</dt><dd>{detail.book.businessAddress}</dd></div><div><dt>負責人</dt><dd>{detail.book.responsiblePerson}</dd></div><div><dt>販賣業許可證</dt><dd>{detail.book.sellerLicenseNo}</dd></div></dl></section>
    <section className="panel"><div className="panel-heading"><div><p className="eyebrow">購入資訊</p><h2>進貨批次</h2></div><span className="count-pill">{detail.purchases.length} 批</span></div><div className="data-table-wrap"><table className="data-table"><thead><tr><th>日期／類型</th><th>批號</th><th>有效期限</th><th>包裝</th><th>供應商</th><th className="numeric">數量</th><th className="numeric">剩餘數量</th></tr></thead><tbody>{detail.purchases.map((item) => <tr key={item.id}><td>{item.purchaseDate}<small>{item.entryType === "OPENING_BALANCE" ? "期初庫存" : item.entryType === "IT_IMPORT" ? "系統匯入" : "一般進貨"}</small></td><td><strong>{item.lotNo}</strong></td><td>{item.expiryDate ?? "—"}</td><td>{item.packageType}</td><td>{item.supplierNameSnapshot}</td><td className="numeric">{Number(item.quantity)}</td><td className="numeric"><strong>{Number(item.remainingQuantity)}</strong></td></tr>)}</tbody></table></div></section>
    <section className="panel"><div className="panel-heading"><div><p className="eyebrow">販賣情形</p><h2>銷售明細</h2>{prescription ? <p className="muted">目前只顯示處方箋：{prescription === "YES" ? "是" : "否"}</p> : null}</div><span className="count-pill">{detail.sales.length} 列</span></div>{detail.sales.length ? <div className="data-table-wrap"><table className="data-table"><thead><tr><th>日期</th><th>批號</th><th>銷售對象</th><th>處方箋</th><th className="numeric">銷售數量</th><th>發票／收據號碼</th><th>備註</th><th>狀態</th>{actor.role === "ADMIN" ? <th>操作</th> : null}</tr></thead><tbody>{detail.sales.map((item, index, rows) => <tr key={`${item.id}-${index}`}><td>{item.saleDate}</td><td>{item.lotNo}</td><td>{targetLabel(item.targetType)}{item.targetName ? ` · ${item.targetName}` : ""}</td><td><span className={`status ${item.hasPrescription ? "active" : "neutral"}`}>{item.hasPrescription ? "是" : "否"}</span></td><td className="numeric">{Number(item.allocatedQuantity)}</td><td>{item.invoiceOrReceiptNo}</td><td>{item.note || "—"}</td><td><span className={`status ${item.status === "ACTIVE" ? "active" : "voided"}`}>{item.status === "ACTIVE" ? "有效" : "已作廢"}</span></td>{actor.role === "ADMIN" ? <td>{item.status === "ACTIVE" && rows.findIndex((row) => row.id === item.id) === index ? <VoidSaleButton saleId={item.id} /> : null}</td> : null}</tr>)}</tbody></table></div> : <div className="empty-state compact"><h3>{prescription ? "沒有符合處方箋條件的銷售紀錄" : "尚無銷售紀錄"}</h3><p>{prescription ? "請返回紀錄簿查詢調整處方箋條件。" : "使用上方「登錄銷售」功能新增第一筆資料。"}</p></div>}</section>
  </div>;
}

function targetLabel(type: "OWNER" | "VET_CLINIC" | "DEALER") { return { OWNER: "飼主", VET_CLINIC: "獸醫診療機構", DEALER: "販賣業者" }[type]; }
