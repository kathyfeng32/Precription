import { redirect } from "next/navigation";
import { listBooks } from "@/data/queries";
import { getCurrentUser } from "@/infrastructure/auth/session";
import { TransactionEntryWorkspace } from "@/ui/transactions/transaction-entry-workspace";

export const metadata = { title: "新增進貨" };

export default async function PurchaseEntryPage({ searchParams }: { searchParams: Promise<{ bookId?: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (actor.role !== "ADMIN") redirect("/books");
  const rows = await listBooks(actor, "", { status: "ACTIVE" });
  return <TransactionEntryWorkspace mode="purchase" initialBookId={(await searchParams).bookId} books={rows.map((book) => ({ id: book.id, drugName: book.drugName, licenseNo: book.licenseNo, companyName: book.companyName, availableQuantity: Number(book.availableQuantity) }))} />;
}
