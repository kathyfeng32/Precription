import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { OpeningInventoryImportPanel } from "@/ui/books/opening-inventory-import-panel";

export const metadata = { title: "期初庫存匯入" };

export default async function OpeningInventoryImportPage() {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (actor.role !== "ADMIN") redirect("/books");
  return <div className="page-stack">
    <header className="page-header"><div><p className="eyebrow">上線建置</p><h1>期初庫存匯入</h1><p>依門市、品號及藥證字號自動判斷紀錄簿，並以批號建立期初庫存。</p></div><Link className="button button-secondary" href="/books">返回紀錄簿</Link></header>
    <section className="panel form-panel"><div className="step-indicator"><span>1</span><div><strong>準備盤點資料</strong><small>同一門市、品號、藥證及批號請先合併數量</small></div></div><div className="rule-list"><p><strong>建立新簿：</strong>找不到相同門市、品號及藥證字號的有效紀錄簿。</p><p><strong>沿用舊簿：</strong>三項資料完全相同時，新增期初庫存至既有紀錄簿。</p><p><strong>舊藥證：</strong>與目前藥品主檔不同時會提出提醒，但仍依實際藥證另建紀錄簿。</p><p><strong>防止重複：</strong>相同門市、品號、藥證、批號及盤點日再次匯入時自動略過。</p></div></section>
    <OpeningInventoryImportPanel />
  </div>;
}
