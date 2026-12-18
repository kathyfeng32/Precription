import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/data/db";
import { auditLogs, sessions, users } from "@/data/schema";
import { DomainError } from "@/domain/errors";
import { hashPassword, verifyPassword } from "@/infrastructure/auth/password";
import { createSession, deleteCurrentSession } from "@/infrastructure/auth/session";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

const inputSchema = z.object({
  currentPassword: z.string().min(4).max(128),
  newPassword: z.string().min(4, "新密碼至少 4 個字元").max(128),
  confirmPassword: z.string().min(4).max(128),
}).refine((value) => value.newPassword === value.confirmPassword, { path: ["confirmPassword"], message: "兩次輸入的新密碼不一致" });

export async function PATCH(request: Request) {
  const id = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const input = inputSchema.parse(await request.json());
    const [user] = await db.select().from(users).where(eq(users.id, actor.userId)).limit(1);
    if (!user || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw new DomainError("FORBIDDEN", "目前密碼不正確");
    }
    const passwordHash = await hashPassword(input.newPassword);
    await db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash, passwordChangedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, actor.userId));
      await tx.delete(sessions).where(eq(sessions.userId, actor.userId));
      await tx.insert(auditLogs).values({ actorUserId: actor.userId, organizationId: actor.organizationId, action: "PASSWORD_CHANGED", resourceType: "user", resourceId: actor.userId, requestId: id });
    });
    await deleteCurrentSession();
    await createSession(actor.userId);
    return Response.json({ ok: true, requestId: id });
  } catch (error) {
    return errorResponse(error, id);
  }
}
