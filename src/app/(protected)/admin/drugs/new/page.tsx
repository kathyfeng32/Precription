import Link from "next/link";
import { AdminForms } from "@/ui/admin/admin-forms";
import { DrugImportPanel } from "@/ui/admin/drug-import-panel";

export const metadata = { title: "新增藥品" };

export default function NewDrugPage() {
  return <div className="page-stack narrow-page">
    <header className="page-header"><div><p className="eyebrow">管理後台</p><h1>新增藥品</h1><p>新增藥品主檔，供建立紀錄簿及進貨時選用。</p></div><Link className="button button-secondary" href="/admin/drugs">返回列表</Link></header>
    <AdminForms mode="drug" />
    <DrugImportPanel />
  </div>;
}
