"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Mode = "purchase" | "sale";

export function BookTransactionForms({ bookId, availableQuantity }: { bookId: string; availableQuantity: number }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("sale");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(new Date());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage(null);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const endpoint = mode === "sale" ? "sales" : "purchases";
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (mode === "sale") headers["idempotency-key"] = crypto.randomUUID();
    const response = await fetch(`/api/books/${bookId}/${endpoint}`, { method: "POST", headers, body: JSON.stringify(Object.fromEntries(form)) });
    const body = (await response.json()) as { error?: { message: string }; data?: { id: string } };
    setPending(false);
    if (!response.ok) return setMessage({ type: "error", text: body.error?.message ?? "儲存失敗" });
    setMessage({ type: "success", text: mode === "sale" ? "銷售已登錄並完成 FIFO 批號分配" : "進貨批次已新增" });
    formElement.reset(); router.refresh();
  }

  return <section className="panel transaction-panel">
    <div className="segmented" role="tablist" aria-label="交易類型"><button className={mode === "sale" ? "active" : ""} onClick={() => { setMode("sale"); setMessage(null); }} type="button">登錄銷售</button><button className={mode === "purchase" ? "active" : ""} onClick={() => { setMode("purchase"); setMessage(null); }} type="button">新增進貨</button></div>
    <div className="transaction-heading"><div><h2>{mode === "sale" ? "登錄銷售" : "新增進貨批次"}</h2><p>{mode === "sale" ? "系統將依購入日期自動從最早批次扣除。" : "供應商名稱將沿用此紀錄簿的藥品主檔快照。"}</p></div><div className="stock-badge"><span>目前可用</span><strong>{availableQuantity.toLocaleString("zh-TW", { maximumFractionDigits: 0 })}</strong></div></div>
    <form className="form-grid" onSubmit={submit} key={mode}>
      {mode === "sale" ? <>
        <label><span>銷售日期</span><input name="saleDate" type="date" defaultValue={today} max={today} required /></label>
        <label><span>銷售對象類別</span><select name="targetType" defaultValue="OWNER"><option value="OWNER">飼主</option><option value="VET_CLINIC">獸醫診療機構</option><option value="DEALER">販賣業者</option></select></label>
        <label><span>銷售數量</span><input name="quantity" type="number" min="1" step="1" max={availableQuantity} required /></label>
        <label><span>發票號碼／收據存根聯號碼</span><input name="invoiceOrReceiptNo" maxLength={100} required /></label>
        <label><span>銷售對象名稱（選填）</span><input name="targetName" maxLength={200} /></label>
        <label><span>備註（選填）</span><input name="note" maxLength={500} /></label>
        <label className="confirm-check span-2"><input name="hasPrescription" type="checkbox" /><span>處方箋</span></label>
      </> : <>
        <label><span>購入日期</span><input name="purchaseDate" type="date" defaultValue={today} max={today} required /></label>
        <label><span>包裝類別</span><select name="packageType" defaultValue="盒"><option value="盒">盒</option><option value="瓶">瓶</option></select></label>
        <label><span>批號</span><input name="lotNo" maxLength={100} required /></label>
        <label><span>購入數量</span><input name="quantity" type="number" min="1" step="1" required /></label>
      </>}
      {message ? <p className={message.type === "error" ? "form-error span-2" : "form-success span-2"} role="status">{message.text}</p> : null}
      <div className="form-actions span-2"><button className="button button-primary" disabled={pending} type="submit">{pending ? "儲存中…" : mode === "sale" ? "確認銷售" : "新增進貨"}</button></div>
    </form>
  </section>;
}
