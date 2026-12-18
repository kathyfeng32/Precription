import Link from "next/link";
import { redirect } from "next/navigation";
import { listBooks } from "@/data/queries";
import { getCurrentUser } from "@/infrastructure/auth/session";

export const metadata = { title: "紀錄簿查詢" };

export default async function BooksPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; prescription?: string; from?: string; to?: string; sort?: string; page?: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const status = params.status === "ACTIVE" || params.status === "ARCHIVED" ? params.status : undefined;
  const prescription = params.prescription === "YES" || params.prescription === "NO" ? params.prescription : undefined;
  const allRows = await listBooks(actor, q, actor.role === "ADMIN"
    ? { status, prescription, from: params.from || undefined, to: params.to || undefined }
    : { status: "ACTIVE" });
  const sort = actor.role === "ADMIN" ? params.sort ?? "updated" : "name";
  const rows = [...allRows].sort((a, b) => sort === "name" ? a.drugName.localeCompare(b.drugName, "zh-Hant") : sort === "inventory" ? Number(b.availableQuantity) - Number(a.availableQuantity) : b.updatedAt.getTime() - a.updatedAt.getTime());
  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(Math.max(Number(params.page) || 1, 1), totalPages);
  const visibleRows = rows.slice((page - 1) * pageSize, page * pageSize);
  return <div className="page-stack">
    <header className="page-header"><div><p className="eyebrow">{actor.role === "ADMIN" ? "紀錄簿管理" : "門市作業"}</p><h1>{actor.role === "ADMIN" ? "查詢與追溯" : "藥品搜尋"}</h1><p>{actor.role === "ADMIN" ? "依營業主體、品號、藥品名稱或許可證字號尋找紀錄簿。" : "輸入品號、藥品名稱或許可證字號，找到藥品後前往銷售登錄。"}</p></div>{actor.role === "ADMIN" ? <div className="header-actions"><Link className="button button-secondary" href="/books/opening-import">期初庫存匯入</Link><Link className="button button-primary" href="/books/new">＋ 建立紀錄簿</Link></div> : null}</header>
    <section className="panel filter-panel">{actor.role === "ADMIN" ? <form className="search-form extended"><label><span>搜尋關鍵字</span><input name="q" defaultValue={q} placeholder="營業主體、品號、藥品名稱或許可證字號" /></label><label><span>狀態</span><select name="status" defaultValue={status ?? ""}><option value="">全部</option><option value="ACTIVE">有效</option><option value="ARCHIVED">封存</option></select></label><label><span>處方箋</span><select name="prescription" defaultValue={prescription ?? ""}><option value="">不限</option><option value="YES">是</option><option value="NO">否</option></select></label><label><span>起始日期</span><input name="from" type="date" defaultValue={params.from} /></label><label><span>結束日期</span><input name="to" type="date" defaultValue={params.to} /></label><label><span>排序</span><select name="sort" defaultValue={sort}><option value="updated">最近更新</option><option value="name">藥品名稱</option><option value="inventory">庫存由高到低</option></select></label><button className="button button-primary" type="submit">查詢</button><Link className="button button-secondary" href="/books">清除</Link></form> : <form className="search-form"><label><span>搜尋藥品</span><input name="q" defaultValue={q} placeholder="品號、藥品名稱或許可證字號" /></label><button className="button button-primary" type="submit">搜尋</button><Link className="button button-secondary" href="/books">清除</Link></form>}</section>
    <section className="panel"><div className="panel-heading"><div><h2>查詢結果</h2><p className="muted">共 {rows.length} 筆</p></div>{actor.role === "ADMIN" ? <a className="button button-secondary" href={exportHref(params)}>匯出 XLSX</a> : null}</div>
      {visibleRows.length ? <><div className="data-table-wrap"><table className="data-table"><thead><tr>{actor.role === "ADMIN" ? <th>營業主體</th> : null}<th>品號／藥品／許可證</th><th>供應商</th><th className="numeric">可用庫存</th><th>操作</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.id}>{actor.role === "ADMIN" ? <td>{row.companyName}</td> : null}<td><strong>{row.productCode}｜{row.drugName}</strong><small>{row.licenseNo}</small></td><td>{row.supplierName}</td><td className="numeric">{Number(row.availableQuantity).toLocaleString("zh-TW", { maximumFractionDigits: 0 })}</td><td><Link className="text-link" href={actor.role === "ADMIN" ? bookHref(row.id, prescription) : `/sales/new?bookId=${row.id}`}>{actor.role === "ADMIN" ? "查看紀錄簿" : "銷售登錄"} →</Link></td></tr>)}</tbody></table></div><nav className="pagination" aria-label="分頁"><span>第 {page}／{totalPages} 頁</span>{page > 1 ? <Link className="button button-secondary" href={pageHref(params, page - 1)}>上一頁</Link> : null}{page < totalPages ? <Link className="button button-secondary" href={pageHref(params, page + 1)}>下一頁</Link> : null}</nav></> : <div className="empty-state compact"><h3>找不到符合條件的藥品</h3><p>{actor.role === "ADMIN" ? "請調整關鍵字，或建立新的紀錄簿。" : "請調整品號、藥品名稱或許可證字號後再搜尋。"}</p></div>}
    </section>
  </div>;
}

function pageHref(params: Record<string, string | undefined>, page: number) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value && key !== "page") next.set(key, value);
  next.set("page", String(page));
  return `/books?${next.toString()}`;
}

function exportHref(params: Record<string, string | undefined>) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value && key !== "page") next.set(key, value);
  return `/api/exports/books.xlsx?${next.toString()}`;
}

function bookHref(id: string, prescription?: "YES" | "NO") {
  return prescription ? `/books/${id}?prescription=${prescription}` : `/books/${id}`;
}
