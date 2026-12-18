import { PasswordForm } from "@/ui/auth/password-form";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/infrastructure/auth/session";

export const metadata = { title: "變更密碼" };

export default async function PasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/books");
  return (
    <div className="page-stack narrow-page">
      <header className="page-header"><div><p className="eyebrow">帳號安全</p><h1>變更密碼</h1><p>更新後，其他裝置上的工作階段將立即失效。</p></div></header>
      <section className="panel form-panel"><PasswordForm /></section>
    </div>
  );
}
