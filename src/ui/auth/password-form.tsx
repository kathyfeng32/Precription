"use client";

import { useState, type FormEvent } from "react";

export function PasswordForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage(null);
    const formElement = event.currentTarget;
    const response = await fetch("/api/me/password", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(formElement))) });
    const body = (await response.json()) as { error?: { message: string } };
    setPending(false);
    if (!response.ok) return setMessage({ error: true, text: body.error?.message ?? "密碼更新失敗" });
    formElement.reset(); setMessage({ error: false, text: "密碼已更新，其他工作階段已登出。" });
  }
  return <form className="form-stack" onSubmit={submit}>
    <label><span>目前密碼</span><input name="currentPassword" type="password" autoComplete="current-password" minLength={4} maxLength={128} required /></label>
    <label><span>新密碼</span><input name="newPassword" type="password" autoComplete="new-password" minLength={4} maxLength={128} required /><small className="field-help">至少 4 個字元，不限英文字母大小寫或數字組合。</small></label>
    <label><span>再次輸入新密碼</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength={4} maxLength={128} required /></label>
    {message ? <p className={message.error ? "form-error" : "form-success"}>{message.text}</p> : null}
    <div className="form-actions"><button className="button button-primary" disabled={pending}>{pending ? "更新中…" : "更新密碼"}</button></div>
  </form>;
}
