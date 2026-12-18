import Link from "next/link";
import { listActiveDrugs } from "@/data/queries";
import { listOrganizations } from "@/data/queries";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { redirect } from "next/navigation";
import { CreateBookForm } from "@/ui/books/create-book-form";

export const metadata = { title: "建立紀錄簿" };

export default async function NewBookPage() {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (actor.role !== "ADMIN") redirect("/books");
  const [drugOptions, organizationOptions] = await Promise.all([
    listActiveDrugs(),
    actor?.role === "ADMIN" ? listOrganizations() : Promise.resolve([]),
  ]);
  return <div className="page-stack narrow-page">
    <header className="page-header"><div><p className="eyebrow">建立流程</p><h1>建立藥品紀錄簿</h1><p>選擇藥品並登錄首批進貨，系統會在同一筆交易中建立紀錄簿與庫存。</p></div><Link className="text-link" href="/books">返回查詢</Link></header>
    <section className="panel form-panel"><div className="step-indicator"><span className="current">1</span><div><strong>紀錄簿與首批進貨</strong><small>所有欄位皆為必填</small></div></div><CreateBookForm drugs={drugOptions} organizations={organizationOptions.map(({ id, companyName }) => ({ id, companyName }))} /></section>
  </div>;
}
