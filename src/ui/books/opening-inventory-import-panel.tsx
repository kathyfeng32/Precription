"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface ImportSummary {
  validRowCount: number;
  importableRowCount: number;
  duplicateSkippedCount: number;
  newBookCount: number;
  existingBookCount: number;
  licenseMismatchCount: number;
  warnings: string[];
  importedCount?: number;
  createdBookCount?: number;
  skippedCount?: number;
}

export function OpeningInventoryImportPanel() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<"validate" | "commit" | null>(null);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  function fileChanged() {
    setSummary(null);
    setMessage(null);
  }

  async function submit(mode: "validate" | "commit") {
    const file = fileInput.current?.files?.[0];
    if (!file) return setMessage({ error: true, text: "請先選擇要匯入的 Excel 檔案" });
    setPending(mode); setMessage(null);
    const formData = new FormData(); formData.set("file", file);
    const response = await fetch(`/api/admin/opening-inventory?mode=${mode}`, { method: "POST", body: formData });
    const body = (await response.json()) as { data?: ImportSummary; error?: { message: string } };
    setPending(null);
    if (!response.ok || !body.data) {
      setSummary(null);
      return setMessage({ error: true, text: body.error?.message ?? "資料處理失敗" });
    }
    setSummary(body.data);
    if (mode === "validate") {
      setMessage({ error: false, text: "資料檢查完成，請確認下方判定結果後再執行匯入。" });
      return;
    }
    setMessage({ error: false, text: `匯入完成：新增 ${body.data.importedCount ?? 0} 筆期初庫存，建立 ${body.data.createdBookCount ?? 0} 本紀錄簿，略過 ${body.data.skippedCount ?? 0} 筆重複資料。` });
    if (fileInput.current) fileInput.current.value = "";
    router.refresh();
  }

  return <section className="panel form-panel">
    <div className="transaction-heading"><div><h2>匯入期初庫存</h2><p>先檢查門市、品號、藥證、批號及數量；確認後才會建立紀錄簿與期初庫存。</p></div><a className="button button-secondary" href="/api/admin/opening-inventory/template">下載匯入表</a></div>
    <form className="import-form" onSubmit={(event) => { event.preventDefault(); void submit("validate"); }}>
      <label><span>期初庫存匯入表（.xlsx）</span><input ref={fileInput} onChange={fileChanged} name="file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required /></label>
      <button className="button button-primary" disabled={pending !== null} type="submit">{pending === "validate" ? "檢查中…" : "檢查資料"}</button>
      {message ? <p className={message.error ? "form-error" : "form-success"} role="status">{message.text}</p> : null}
    </form>
    {summary ? <div className="import-review">
      <div className="import-summary-grid">
        <div><span>有效資料</span><strong>{summary.validRowCount}</strong></div>
        <div><span>可匯入</span><strong>{summary.importableRowCount}</strong></div>
        <div><span>將建立紀錄簿</span><strong>{summary.newBookCount}</strong></div>
        <div><span>沿用既有紀錄簿</span><strong>{summary.existingBookCount}</strong></div>
        <div><span>重複略過</span><strong>{summary.duplicateSkippedCount}</strong></div>
        <div><span>舊／不同藥證</span><strong>{summary.licenseMismatchCount}</strong></div>
      </div>
      {summary.warnings.length ? <div className="import-warnings"><strong>需注意的藥證判定</strong><ul>{summary.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>{summary.licenseMismatchCount > summary.warnings.length ? <p>另有 {summary.licenseMismatchCount - summary.warnings.length} 筆相同類型提醒。</p> : null}</div> : null}
      {summary.importedCount === undefined ? <div className="form-actions"><button className="button button-primary" disabled={pending !== null || summary.importableRowCount === 0} onClick={() => void submit("commit")} type="button">{pending === "commit" ? "匯入中…" : "確認匯入"}</button></div> : null}
    </div> : null}
  </section>;
}
