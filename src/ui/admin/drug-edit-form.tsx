"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface Drug { id: string; productCode: string; name: string; drugLicenseNo: string; supplierName: string; status: "ACTIVE" | "ARCHIVED" }

export function DrugEditForm({ drug }: { drug: Drug }) {
  const router = useRouter(); const [pending, setPending] = useState(false); const [confirmArchive, setConfirmArchive] = useState(false); const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  async function update(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setPending(true); setMessage(null); const response = await fetch(`/api/admin/drugs/${drug.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); const body = (await response.json()) as { error?: { message: string } }; setPending(false); setMessage({ error: !response.ok, text: response.ok ? "藥品主檔已更新" : body.error?.message ?? "更新失敗" }); router.refresh(); }
  async function archive() { if (!confirmArchive) { setConfirmArchive(true); setMessage({ error: false, text: "封存後前台不再顯示此藥品，歷史紀錄仍會保留。請再次按下「確認封存」。" }); return; } setPending(true); const response = await fetch(`/api/admin/drugs/${drug.id}/archive`, { method: "POST" }); const body = (await response.json()) as { error?: { message: string } }; setPending(false); setMessage({ error: !response.ok, text: response.ok ? "藥品已封存" : body.error?.message ?? "封存失敗" }); setConfirmArchive(false); router.refresh(); }
  return <form className="form-grid" onSubmit={update}><label><span>品號</span><input name="productCode" defaultValue={drug.productCode} maxLength={100} required /></label><label><span>藥品名稱</span><input name="name" defaultValue={drug.name} maxLength={200} required /></label><label><span>藥品許可證字號</span><input name="drugLicenseNo" defaultValue={drug.drugLicenseNo} maxLength={100} required /></label><label><span>供應商名稱</span><input name="supplierName" defaultValue={drug.supplierName} maxLength={200} required /></label>{message ? <p className={message.error ? "form-error span-2" : "form-success span-2"}>{message.text}</p> : null}<div className="form-actions span-2 dual-actions">{drug.status === "ACTIVE" ? <button className="button button-danger" disabled={pending} onClick={archive} type="button">{confirmArchive ? "確認封存" : "封存藥品"}</button> : <span className="status voided">已封存</span>}<button className="button button-primary" disabled={pending}>儲存變更</button></div></form>;
}
