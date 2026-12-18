import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getOrganizationAdmin } from "@/data/queries";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { OrganizationEditForm } from "@/ui/admin/organization-edit-form";

export const metadata = { title: "編輯營業主體" };

export default async function OrganizationEditPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser(); if (!actor) redirect("/login"); if (actor.role !== "ADMIN") redirect("/dashboard");
  const organization = await getOrganizationAdmin((await params).id); if (!organization) notFound();
  return <div className="page-stack narrow-page"><header className="page-header"><div><p className="eyebrow">管理後台</p><h1>編輯營業主體</h1><p>登入帳號 {organization.login} 建立後不可直接變更。</p></div><Link className="text-link" href="/admin/accounts">返回列表</Link></header><section className="panel form-panel"><OrganizationEditForm organization={organization} /></section></div>;
}
