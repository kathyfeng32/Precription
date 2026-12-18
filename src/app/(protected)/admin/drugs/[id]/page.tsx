import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getDrugAdmin } from "@/data/queries";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { DrugEditForm } from "@/ui/admin/drug-edit-form";

export const metadata = { title: "編輯藥品" };

export default async function DrugEditPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser(); if (!actor) redirect("/login"); if (actor.role !== "ADMIN") redirect("/dashboard");
  const drug = await getDrugAdmin((await params).id); if (!drug) notFound();
  return <div className="page-stack narrow-page"><header className="page-header"><div><p className="eyebrow">藥品主檔</p><h1>編輯藥品</h1><p>主檔變更只影響新交易；既有紀錄簿與交易快照不會回寫。</p></div><Link className="text-link" href="/admin/drugs">返回列表</Link></header><section className="panel form-panel"><DrugEditForm drug={drug} /></section></div>;
}
