import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { AccountMenu } from "@/ui/auth/account-menu";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="app-brand" href={user.role === "ADMIN" ? "/dashboard" : "/books"}><span>藥</span><strong>處方藥品<br />紀錄簿</strong></Link>
        <nav className="nav-list" aria-label="主要導覽">
          {user.role === "ADMIN" ? <Link href="/dashboard"><span className="nav-icon">總</span>總覽</Link> : null}
          <Link href="/books"><span className="nav-icon">{user.role === "ADMIN" ? "簿" : "搜"}</span>{user.role === "ADMIN" ? "紀錄簿查詢" : "藥品搜尋"}</Link>
          <Link href="/sales/new"><span className="nav-icon">售</span>銷售登錄</Link>
          {user.role === "ADMIN" ? <>
            <Link href="/purchases/new"><span className="nav-icon">進</span>新增進貨</Link>
            <Link href="/books/new"><span className="nav-icon">＋</span>建立紀錄簿</Link>
            <details className="admin-nav-group">
            <summary><span className="nav-icon">管</span><span className="nav-label">管理後台</span><span className="nav-chevron" aria-hidden="true">⌄</span></summary>
            <div className="admin-nav-submenu">
              <Link href="/admin/accounts">帳號列表</Link>
              <Link href="/admin/drugs">藥品列表</Link>
              <Link href="/books/opening-import">期初庫存匯入</Link>
              <Link href="/admin/audit">操作稽核</Link>
            </div>
            </details>
          </> : null}
        </nav>
        <AccountMenu user={user} />
      </aside>
      <main className="workspace">{children}</main>
    </div>
  );
}
