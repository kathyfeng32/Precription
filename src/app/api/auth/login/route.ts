import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { auditLogs, organizations, users } from "@/data/schema";
import { loginInput } from "@/domain/validation";
import { DomainError } from "@/domain/errors";
import { verifyPassword } from "@/infrastructure/auth/password";
import { createSession } from "@/infrastructure/auth/session";
import { checkLoginThrottle, clearLoginThrottle } from "@/infrastructure/auth/login-throttle";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireSameOrigin } from "@/infrastructure/http/auth-guard";

export async function POST(request: Request) {
  const id = requestId(request);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  try {
    requireSameOrigin(request);
    checkLoginThrottle(ip);
    const input = loginInput.parse(await request.json());
    const [user] = await db.select().from(users).where(eq(users.login, input.login)).limit(1);
    const [organization] = user?.organizationId
      ? await db.select({ status: organizations.status }).from(organizations).where(eq(organizations.id, user.organizationId)).limit(1)
      : [];
    if (!user || user.status !== "ACTIVE" || (user.role !== "ADMIN" && organization?.status !== "ACTIVE") || !(await verifyPassword(user.passwordHash, input.password))) {
      throw new DomainError("UNAUTHORIZED", "帳號或密碼錯誤");
    }
    await db.transaction(async (tx) => {
      await tx.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
      await tx.insert(auditLogs).values({
        actorUserId: user.id,
        organizationId: user.organizationId,
        action: "LOGIN",
        resourceType: "session",
        requestId: id,
        ip,
        userAgent: request.headers.get("user-agent")?.slice(0, 500),
      });
    });
    clearLoginThrottle(ip);
    await createSession(user.id);
    return Response.json({ ok: true, role: user.role });
  } catch (error) {
    return errorResponse(error, id);
  }
}
