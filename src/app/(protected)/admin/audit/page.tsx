import Link from "next/link";
import { listAuditFilterOptions, listAuditLogs, type AuditLogFilters } from "@/data/queries";

export const metadata = { title: "操作稽核" };

type AuditSearchParams = {
  searched?: string;
  from?: string;
  to?: string;
  actorId?: string;
  actorQ?: string;
  action?: string;
};

const actionLabels: Record<string, string> = {
  LOGIN: "登入系統",
  ORGANIZATION_CREATED: "建立帳號",
  ORGANIZATION_UPDATED: "更新帳號",
  PASSWORD_RESET: "管理員重設密碼",
  PASSWORD_CHANGED: "變更密碼",
  DRUG_CREATED: "新增藥品",
  DRUG_UPDATED: "更新藥品",
  DRUG_ARCHIVED: "封存藥品",
  BOOK_CREATED: "建立紀錄簿",
  PURCHASE_CREATED: "新增進貨",
  OPENING_INVENTORY_IMPORTED: "匯入期初庫存",
  SALE_CREATED: "銷售登錄",
  SALE_VOIDED: "作廢銷售",
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<AuditSearchParams> }) {
  const params = await searchParams;
  const searched = params.searched === "1";
  const filters: AuditLogFilters = {
    from: validDate(params.from),
    to: validDate(params.to),
    actorId: params.actorId?.trim() || undefined,
    actorSearch: params.actorQ?.trim() || undefined,
    action: params.action?.trim() || undefined,
  };
  const options = await listAuditFilterOptions();
  const logs = searched ? await listAuditLogs(filters) : [];

  return <div className="page-stack">
    <header className="page-header"><div><p className="eyebrow">管理後台</p><h1>操作稽核</h1><p>依時間、操作者與動作查詢不可修改的系統操作紀錄。</p></div></header>
    <section className="panel filter-panel">
      <form className="audit-filter-grid">
        <input type="hidden" name="searched" value="1" />
        <label><span>起始日期</span><input type="date" name="from" defaultValue={filters.from} /></label>
        <label><span>結束日期</span><input type="date" name="to" defaultValue={filters.to} /></label>
        <label><span>操作者</span><select name="actorId" defaultValue={filters.actorId ?? ""}><option value="">全部操作者</option>{options.operators.map((operator) => <option value={operator.id} key={operator.id}>{operator.displayName}（{operator.login}）</option>)}</select></label>
        <label><span>操作者模糊搜尋</span><input name="actorQ" defaultValue={filters.actorSearch} placeholder="名稱、帳號或營業主體" /></label>
        <label><span>動作</span><select name="action" defaultValue={filters.action ?? ""}><option value="">全部動作</option>{options.actions.map((action) => <option value={action} key={action}>{actionLabel(action)}</option>)}</select></label>
        <div className="audit-filter-actions"><button className="button button-primary" type="submit">查詢</button><Link className="button button-secondary" href="/admin/audit">清除</Link></div>
      </form>
    </section>
    {searched ? <section className="panel">
      <div className="panel-heading"><div><p className="eyebrow">查詢結果</p><h2>操作紀錄</h2></div><span className="count-pill">{logs.length} 筆</span></div>
      {logs.length ? <div className="data-table-wrap"><table className="data-table"><thead><tr><th>時間</th><th>操作者</th><th>動作</th></tr></thead><tbody>{logs.map((log) => <tr key={log.id}><td>{log.createdAt.toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}</td><td><strong>{log.actor}</strong><small>{log.actorLogin}{log.companyName ? `／${log.companyName}` : ""}</small></td><td><span className="audit-action">{actionLabel(log.action)}</span></td></tr>)}</tbody></table></div> : <div className="empty-state compact"><h3>找不到符合條件的操作紀錄</h3><p>請調整查詢時間、操作者或動作條件。</p></div>}
    </section> : null}
  </div>;
}

function validDate(value?: string) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

function actionLabel(action: string) {
  return actionLabels[action] ?? action;
}
