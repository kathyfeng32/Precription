import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/infrastructure/auth/session";

export const metadata = { title: "帳號總覽" };

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/books");
  return (
    <div className="page-stack narrow-page">
      <header className="page-header">
        <div><p className="eyebrow">使用者資訊</p><h1>帳號總覽</h1><p>查看目前登入帳號與所屬營業主體。</p></div>
        <Link className="button button-secondary" href="/account/password">變更密碼</Link>
      </header>
      <section className="panel account-overview">
        <div><span>登入帳號</span><strong>{user.login}</strong></div>
        <div><span>顯示名稱</span><strong>{user.displayName}</strong></div>
        <div><span>營業主體</span><strong>{user.companyName ?? "系統管理者"}</strong></div>
        <div><span>帳號權限</span><strong>{user.role === "ADMIN" ? "系統管理員" : "門市帳號"}</strong></div>
      </section>
    </div>
  );
}
