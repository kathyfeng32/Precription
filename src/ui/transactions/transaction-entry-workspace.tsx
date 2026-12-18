"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Mode = "sale" | "purchase";
interface BookOption { id: string; drugName: string; licenseNo: string; companyName: string; availableQuantity: number }

export function TransactionEntryWorkspace({ mode, books, initialBookId }: { mode: Mode; books: BookOption[]; initialBookId?: string }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(initialBookId && books.some((book) => book.id === initialBookId) ? initialBookId : books[0]?.id ?? "");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const saleIdempotencyKey = useRef<string | null>(null);
  const filteredBooks = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("zh-Hant");
    if (!term) return books;
    return books.filter((book) => `${book.drugName} ${book.licenseNo} ${book.companyName}`.toLocaleLowerCase("zh-Hant").includes(term));
  }, [books, search]);
  const selected = books.find((book) => book.id === selectedId);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(new Date());

  function searchBooks(value: string) {
    setSearch(value);
    const term = value.trim().toLocaleLowerCase("zh-Hant");
    if (!term) return;
    const firstMatch = books.find((book) => `${book.drugName} ${book.licenseNo} ${book.companyName}`.toLocaleLowerCase("zh-Hant").includes(term));
    if (firstMatch) setSelectedId(firstMatch.id);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return setMessage({ error: true, text: "請先選擇紀錄簿" });
    setPending(true); setMessage(null);
    const formElement = event.currentTarget;
    const endpoint = mode === "sale" ? "sales" : "purchases";
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (mode === "sale") {
      saleIdempotencyKey.current ??= crypto.randomUUID();
      headers["idempotency-key"] = saleIdempotencyKey.current;
    }
    const response = await fetch(`/api/books/${selected.id}/${endpoint}`, { method: "POST", headers, body: JSON.stringify(Object.fromEntries(new FormData(formElement))) });
    const body = (await response.json()) as { error?: { message: string } };
    setPending(false);
    if (!response.ok) return setMessage({ error: true, text: body.error?.message ?? "儲存失敗" });
    if (mode === "sale") saleIdempotencyKey.current = null;
    formElement.reset();
    setMessage({ error: false, text: mode === "sale" ? "銷售已登錄，FIFO 批號分配完成" : "進貨批次已新增" });
    router.refresh();
  }

  return <div className="page-stack narrow-page transaction-entry-page">
    <header className="page-header"><div><p className="eyebrow">獨立作業</p><h1>{mode === "sale" ? "銷售登錄" : "新增進貨"}</h1><p>{mode === "sale" ? "選擇紀錄簿後登錄銷售，系統會自動依 FIFO 配置批號。" : "選擇紀錄簿後新增進貨批次，庫存會立即更新。"}</p></div></header>
    <section className="panel record-selector-panel">
      <div className="record-selector-grid">
        <label><span>選擇紀錄簿</span><select value={selectedId} onChange={(event) => { setSelectedId(event.target.value); setMessage(null); }} disabled={!books.length}>{filteredBooks.length ? filteredBooks.map((book) => <option key={book.id} value={book.id}>{book.drugName}｜{book.licenseNo}｜{book.companyName}</option>) : <option value="">無符合結果</option>}</select></label>
        <label><span>模糊搜尋</span><input type="search" value={search} onChange={(event) => searchBooks(event.target.value)} placeholder="輸入藥品、許可證字號或營業主體" /></label>
      </div>
      {selected ? <div className="selected-record-summary"><div><span>目前紀錄簿</span><strong>{selected.drugName}</strong><small>{selected.licenseNo} · {selected.companyName}</small></div><div><span>可用庫存</span><strong>{selected.availableQuantity.toLocaleString("zh-TW", { maximumFractionDigits: 0 })}</strong></div></div> : <div className="empty-state compact"><h3>尚無可用紀錄簿</h3><p>請先建立紀錄簿與首批進貨。</p></div>}
    </section>
    {selected ? <section className="panel transaction-panel"><div className="transaction-heading"><div><p className="eyebrow">作業內容</p><h2>{mode === "sale" ? "銷售資料" : "進貨資料"}</h2></div></div><form className="form-grid" onSubmit={submit} key={`${mode}-${selected.id}`}>
      {mode === "sale" ? <><label><span>銷售日期</span><input name="saleDate" type="date" defaultValue={today} max={today} required /></label><label><span>銷售對象類別</span><select name="targetType" defaultValue="OWNER"><option value="OWNER">飼主</option><option value="VET_CLINIC">獸醫診療機構</option><option value="DEALER">販賣業者</option></select></label><label><span>銷售數量</span><input name="quantity" type="number" min="1" step="1" max={selected.availableQuantity} required /></label><label><span>發票號碼／收據存根聯號碼</span><input name="invoiceOrReceiptNo" maxLength={100} required /></label><label><span>銷售對象名稱（選填）</span><input name="targetName" maxLength={200} /></label><label><span>備註（選填）</span><input name="note" maxLength={500} /></label><label className="confirm-check span-2"><input name="hasPrescription" type="checkbox" /><span>處方箋</span></label></> : <><label><span>購入日期</span><input name="purchaseDate" type="date" defaultValue={today} max={today} required /></label><label><span>包裝類別</span><select name="packageType" defaultValue="盒"><option value="盒">盒</option><option value="瓶">瓶</option></select></label><label><span>批號</span><input name="lotNo" maxLength={100} required /></label><label><span>購入數量</span><input name="quantity" type="number" min="1" step="1" required /></label></>}
      {message ? <p className={message.error ? "form-error span-2" : "form-success span-2"} role="status">{message.text}</p> : null}<div className="form-actions span-2"><button className="button button-primary" disabled={pending}>{pending ? "儲存中…" : mode === "sale" ? "確認銷售" : "新增進貨"}</button></div>
    </form></section> : null}
  </div>;
}
