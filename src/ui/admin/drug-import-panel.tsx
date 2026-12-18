"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

export function DrugImportPanel() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) return setMessage({ error: true, text: "請先選擇要匯入的 Excel 檔案" });
    setPending(true); setMessage(null);
    const formData = new FormData(); formData.set("file", file);
    const response = await fetch("/api/admin/drugs/import", { method: "POST", body: formData });
    const body = (await response.json()) as { data?: { importedCount: number }; error?: { message: string } };
    setPending(false);
    if (!response.ok) return setMessage({ error: true, text: body.error?.message ?? "匯入失敗" });
    if (fileInput.current) fileInput.current.value = "";
    setMessage({ error: false, text: `已成功匯入 ${body.data?.importedCount ?? 0} 筆藥品主檔` });
    router.refresh();
  }

  return <section className="panel form-panel">
    <div className="transaction-heading"><div><h2>批次匯入藥品</h2><p>請先匯出匯入表，依欄位填寫後上傳；單次最多 1,000 筆、檔案上限 5 MB。</p></div><a className="button button-secondary" href="/templates/drug-import-template.xlsx" download>匯出匯入表</a></div>
    <form className="import-form" onSubmit={submit}>
      <label><span>藥品匯入表（.xlsx）</span><input ref={fileInput} name="file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required /></label>
      <button className="button button-primary" disabled={pending} type="submit">{pending ? "匯入中…" : "開始匯入"}</button>
      {message ? <p className={message.error ? "form-error" : "form-success"} role="status">{message.text}</p> : null}
    </form>
  </section>;
}
