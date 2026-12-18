import Link from "next/link";
import { listOrganizations } from "@/data/queries";

export const metadata = { title: "帳號列表" };

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q?.trim() ?? "";
  const organizations = await listOrganizations(q);
  return <div className="page-stack">
    <header className="page-header"><div><p className="eyebrow">管理後台</p><h1>帳號列表</h1><p>管理登入帳號及其對應的營業主體。</p></div><Link className="button button-primary" href="/admin/accounts/new">＋ 建立帳號</Link></header>
    <section className="panel filter-panel"><form className="search-form"><label><span>公司／商號</span><input name="q" defaultValue={q} placeholder="輸入公司或商號名稱" /></label><button className="button button-primary" type="submit">查詢</button><Link className="button button-secondary" href="/admin/accounts">清除</Link></form></section>
    <section className="panel"><div className="panel-heading"><div><h2>帳號與營業主體</h2></div><span className="count-pill">{organizations.length} 組</span></div>{organizations.length ? <div className="data-table-wrap"><table className="data-table"><thead><tr><th>公司／商號</th><th>登入帳號</th><th>顯示名稱</th><th>負責人</th><th>販賣業許可證</th><th>狀態</th><th>操作</th></tr></thead><tbody>{organizations.map((item) => <tr key={item.id}><td><strong>{item.companyName}</strong><small>{item.businessAddress}</small></td><td>{item.login}</td><td>{item.displayName}</td><td>{item.responsiblePerson}</td><td>{item.sellerLicenseNo}</td><td><span className={`status ${item.status === "ACTIVE" ? "active" : "voided"}`}>{item.status === "ACTIVE" ? "啟用" : "停用"}</span></td><td><Link className="text-link" href={`/admin/organizations/${item.id}`}>編輯</Link></td></tr>)}</tbody></table></div> : <div className="empty-state compact"><h3>找不到符合的帳號</h3><p>請調整公司／商號搜尋條件後再試一次。</p></div>}</section>
  </div>;
}
