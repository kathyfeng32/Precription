import { redirect } from "next/navigation";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { LoginForm } from "@/ui/auth/login-form";

export const metadata = { title: "登入" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <main className="login-shell">
      <section className="login-panel" aria-labelledby="login-heading">
        <div className="login-stage">
          <header className="login-title">
            <div className="brand-mark" aria-hidden="true">藥</div>
            <h1>動物處方藥品販賣管理</h1>
          </header>
          <div className="login-card">
            <p className="eyebrow">安全登入</p>
            <h2 id="login-heading">系統登入</h2>
            <p className="muted">請使用管理者提供的帳號與密碼。</p>
            <LoginForm />
            <p className="security-note">工作階段受安全 Cookie 保護，閒置逾時後需重新登入。</p>
          </div>
        </div>
      </section>
    </main>
  );
}
