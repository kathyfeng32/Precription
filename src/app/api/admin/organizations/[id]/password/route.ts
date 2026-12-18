import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/data/db";
import { auditLogs, sessions, users } from "@/data/schema";
import { DomainError } from "@/domain/errors";
import { hashPassword } from "@/infrastructure/auth/password";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

const schema = z.object({ password: z.string().min(4, "新密碼至少 4 個字元").max(128) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const organizationId = (await params).id;
    const { password } = schema.parse(await request.json());
    const [target] = await db.select({ id: users.id }).from(users).where(eq(users.organizationId, organizationId)).limit(1);
    if (!target) throw new DomainError("NOT_FOUND", "找不到帳號");
    const passwordHash = await hashPassword(password);
    await db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash, passwordChangedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, target.id));
      await tx.delete(sessions).where(eq(sessions.userId, target.id));
      await tx.insert(auditLogs).values({ actorUserId: actor.userId, organizationId, action: "PASSWORD_RESET", resourceType: "user", resourceId: target.id, requestId: requestIdentifier });
    });
    return Response.json({ ok: true, requestId: requestIdentifier });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}
