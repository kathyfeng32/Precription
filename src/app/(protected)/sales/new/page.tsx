import { redirect } from "next/navigation";
import { listBooks } from "@/data/queries";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { TransactionEntryWorkspace } from "@/ui/transactions/transaction-entry-workspace";

export const metadata = { title: "銷售登錄" };

export default async function SaleEntryPage({ searchParams }: { searchParams: Promise<{ bookId?: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  const rows = await listBooks(actor, "", { status: "ACTIVE" });
  return <TransactionEntryWorkspace mode="sale" initialBookId={(await searchParams).bookId} books={rows.map((book) => ({ id: book.id, drugName: book.drugName, licenseNo: book.licenseNo, companyName: book.companyName, availableQuantity: Number(book.availableQuantity) }))} />;
}
