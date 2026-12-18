import Link from "next/link";
import { listAllDrugs } from "@/data/queries";

export const metadata = { title: "藥品列表" };

export default async function DrugsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q?.trim() ?? "";
  const drugs = await listAllDrugs(q);
  return <div className="page-stack">
    <header className="page-header"><div><p className="eyebrow">管理後台</p><h1>藥品列表</h1><p>管理品號、藥品名稱、許可證字號與供應商資料。</p></div><Link className="button button-primary" href="/admin/drugs/new">＋ 新增藥品</Link></header>
    <section className="panel filter-panel"><form className="search-form"><label><span>品號／藥品名稱</span><input name="q" defaultValue={q} placeholder="輸入品號或藥品名稱" /></label><button className="button button-primary" type="submit">查詢</button><Link className="button button-secondary" href="/admin/drugs">清除</Link></form></section>
    <section className="panel"><div className="panel-heading"><div><h2>藥品主檔</h2></div><span className="count-pill">{drugs.length} 項</span></div>{drugs.length ? <div className="data-table-wrap"><table className="data-table"><thead><tr><th>品號</th><th>藥品名稱</th><th>許可證字號</th><th>供應商名稱</th><th>狀態</th><th>操作</th></tr></thead><tbody>{drugs.map((drug) => <tr key={drug.id}><td><strong>{drug.productCode}</strong></td><td>{drug.name}</td><td>{drug.drugLicenseNo}</td><td>{drug.supplierName}</td><td><span className={`status ${drug.status === "ACTIVE" ? "active" : "voided"}`}>{drug.status === "ACTIVE" ? "使用中" : "已封存"}</span></td><td><Link className="text-link" href={`/admin/drugs/${drug.id}`}>編輯</Link></td></tr>)}</tbody></table></div> : <div className="empty-state compact"><h3>找不到符合的藥品</h3><p>請調整品號或藥品名稱後再試一次。</p></div>}</section>
  </div>;
}
