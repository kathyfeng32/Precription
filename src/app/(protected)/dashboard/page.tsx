import Link from "next/link";
import { redirect } from "next/navigation";
import { dashboardSummary } from "@/data/queries";
import { getCurrentUser } from "@/infrastructure/auth/session";

export const metadata = { title: "工作總覽" };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/books");
  const summary = await dashboardSummary(user);
  return (
    <div className="page-stack">
      <header className="page-header hero-header">
        <div><p className="eyebrow">工作總覽</p><h1>{greeting()}，{user.displayName}</h1><p>掌握紀錄簿、庫存與最近更新，從這裡開始今天的登錄工作。</p></div>
        <Link className="button button-primary" href="/books/new">＋ 建立紀錄簿</Link>
      </header>
      <section className="metric-grid metric-grid-two" aria-label="紀錄簿摘要">
        <article className="metric-card accent"><span>紀錄簿總數</span><strong>{summary.bookCount}</strong><small>目前帳號可見範圍</small></article>
        <article className="metric-card"><span>有效紀錄簿</span><strong>{summary.activeBookCount}</strong><small>可繼續登錄進銷資料</small></article>
      </section>
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">最近更新</p><h2>紀錄簿</h2></div><Link className="text-link" href="/books">查看全部 →</Link></div>
        {summary.recentBooks.length ? <div className="data-table-wrap"><table className="data-table"><thead><tr><th>藥品</th><th>許可證字號</th><th>供應商</th><th className="numeric">可用庫存</th><th>狀態</th></tr></thead><tbody>{summary.recentBooks.map((book) => <tr key={book.id}><td><Link className="strong-link" href={`/books/${book.id}`}>{book.drugName}</Link></td><td>{book.licenseNo}</td><td>{book.supplierName}</td><td className="numeric">{Number(book.availableQuantity).toLocaleString("zh-TW", { maximumFractionDigits: 0 })}</td><td><span className="status active">有效</span></td></tr>)}</tbody></table></div> : <EmptyState />}
      </section>
    </div>
  );
}

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Taipei", hour: "numeric", hour12: false }).format(new Date()));
  return hour < 12 ? "早安" : hour < 18 ? "午安" : "晚安";
}

function EmptyState() {
  return <div className="empty-state"><span>簿</span><h3>尚未建立紀錄簿</h3><p>選擇藥品並登錄第一筆進貨後，紀錄簿會出現在這裡。</p><Link className="button button-primary" href="/books/new">建立第一本紀錄簿</Link></div>;
}
