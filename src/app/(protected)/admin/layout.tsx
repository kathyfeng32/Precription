import { redirect } from "next/navigation";
import { getCurrentUser } from "@/infrastructure/auth/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (actor.role !== "ADMIN") redirect("/dashboard");
  return children;
}
