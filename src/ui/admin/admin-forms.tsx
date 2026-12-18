"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Mode = "organization" | "drug";

export function AdminForms({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage(null);
    const formElement = event.currentTarget;
    const endpoint = mode === "organization" ? "organizations" : "drugs";
    const response = await fetch(`/api/admin/${endpoint}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(formElement))) });
    const body = (await response.json()) as { error?: { message: string } };
    setPending(false);
    if (!response.ok) return setMessage({ error: true, text: body.error?.message ?? "新增失敗" });
    formElement.reset(); setMessage({ error: false, text: mode === "organization" ? "帳號與營業主體已建立" : "藥品主檔已建立" }); router.refresh();
  }

  return <section className="panel form-panel">
    <div className="transaction-heading"><div><h2>{mode === "organization" ? "建立帳號與營業主體" : "新增藥品主檔"}</h2><p>{mode === "organization" ? "每一個登入帳號只對應一個營業主體。" : "供應商名稱會成為新進貨資料的預設快照。"}</p></div></div>
    <form className="form-grid" onSubmit={submit} key={mode}>
      {mode === "organization" ? <>
        <label><span>登入帳號</span><input name="login" minLength={3} maxLength={64} required /></label>
        <label><span>顯示名稱</span><input name="displayName" maxLength={100} required /></label>
        <label><span>初始密碼</span><input name="password" type="password" minLength={4} maxLength={128} required /><small className="field-help">至少 4 個字元。</small></label>
        <label><span>公司或商號名稱</span><input name="companyName" maxLength={200} required /></label>
        <label className="span-2"><span>營業場所地址</span><input name="businessAddress" maxLength={500} required /></label>
        <label><span>負責人姓名</span><input name="responsiblePerson" maxLength={100} required /></label>
        <label><span>動物用藥品販賣業許可證字號</span><input name="sellerLicenseNo" maxLength={100} required /></label>
      </> : <>
        <label><span>品號</span><input name="productCode" maxLength={100} required /></label>
        <label><span>藥品名稱</span><input name="name" maxLength={200} required /></label>
        <label><span>藥品許可證字號</span><input name="drugLicenseNo" maxLength={100} required /></label>
        <label><span>供應商名稱</span><input name="supplierName" maxLength={200} required /></label>
      </>}
      {message ? <p className={message.error ? "form-error span-2" : "form-success span-2"}>{message.text}</p> : null}
      <div className="form-actions span-2"><button className="button button-primary" disabled={pending}>{pending ? "儲存中…" : mode === "organization" ? "建立帳號" : "新增藥品"}</button></div>
    </form>
  </section>;
}
