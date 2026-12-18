import Link from "next/link";
import type { CurrentUser } from "@/infrastructure/auth/session";
import { LogoutButton } from "@/ui/auth/logout-button";

export function AccountMenu({ user }: { user: CurrentUser }) {
  return (
    <div className="sidebar-user">
      <details className="account-menu">
        <summary aria-label={`開啟 ${user.displayName} 的使用者選單`}>
          <span className="avatar">{user.displayName.slice(0, 1)}</span>
          <span className="account-menu-identity">
            <strong>{user.displayName}</strong>
            <span>{user.companyName ?? "系統管理者"}</span>
          </span>
          <span className="account-menu-chevron" aria-hidden="true">⌃</span>
        </summary>
        <div className="account-popover">
          <div className="account-popover-header">
            <strong>{user.displayName}</strong>
            <span>@{user.login}</span>
          </div>
          {user.role === "ADMIN" ? <>
            <Link href="/account"><span aria-hidden="true">帳</span>帳號總覽</Link>
            <Link href="/account/password"><span aria-hidden="true">密</span>變更密碼</Link>
          </> : null}
          <div className="account-popover-footer"><LogoutButton /></div>
        </div>
      </details>
    </div>
  );
}
