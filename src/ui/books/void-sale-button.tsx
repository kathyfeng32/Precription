"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function VoidSaleButton({ saleId }: { saleId: string }) {
  const router = useRouter(); const [pending, setPending] = useState(false); const [open, setOpen] = useState(false); const [error, setError] = useState("");
  async function voidSale(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!reason) return setError("請填寫作廢原因");
    setPending(true);
    const response = await fetch(`/api/sales/${saleId}/void`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason }) });
    const body = (await response.json()) as { error?: { message: string } };
    setPending(false);
    if (!response.ok) { setError(body.error?.message ?? "作廢失敗"); return; }
    setOpen(false); router.refresh();
  }
  return <><button className="inline-danger" disabled={pending} onClick={() => setOpen(true)} type="button">作廢</button>{open ? <div className="modal-backdrop" role="presentation"><form className="modal-card" onSubmit={voidSale} role="dialog" aria-modal="true" aria-labelledby={`void-${saleId}`}><h3 id={`void-${saleId}`}>作廢銷售</h3><p>系統會依原批號配置精確回補庫存，並永久保留作廢原因與稽核紀錄。</p><label><span>作廢原因</span><textarea name="reason" maxLength={500} required autoFocus /></label>{error ? <p className="form-error">{error}</p> : null}<div className="modal-actions"><button className="button button-secondary" onClick={() => setOpen(false)} type="button">取消</button><button className="button button-danger" disabled={pending}>{pending ? "處理中…" : "確認作廢"}</button></div></form></div> : null}</>;
}
