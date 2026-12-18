import { DomainError } from "@/domain/errors";
import { getCurrentUser } from "@/infrastructure/auth/session";

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new DomainError("UNAUTHORIZED", "請先登入");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new DomainError("FORBIDDEN", "需要管理者權限");
  return user;
}

export function requireSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    throw new DomainError("FORBIDDEN", "來源驗證失敗");
  }
}
