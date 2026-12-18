import Link from "next/link";
import { AdminForms } from "@/ui/admin/admin-forms";

export const metadata = { title: "建立帳號" };

export default function NewAccountPage() {
  return <div className="page-stack narrow-page">
    <header className="page-header"><div><p className="eyebrow">管理後台</p><h1>建立帳號</h1><p>建立一組登入帳號及其專屬營業主體資料。</p></div><Link className="button button-secondary" href="/admin/accounts">返回列表</Link></header>
    <AdminForms mode="organization" />
  </div>;
}
