import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { auditLogs, drugs } from "@/data/schema";
import { DomainError } from "@/domain/errors";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const drugId = (await params).id;
    const updated = await db.update(drugs).set({ status: "ARCHIVED", updatedAt: new Date() }).where(eq(drugs.id, drugId)).returning({ id: drugs.id });
    if (!updated.length) throw new DomainError("NOT_FOUND", "找不到藥品");
    await db.insert(auditLogs).values({
      actorUserId: actor.userId,
      action: "DRUG_ARCHIVED",
      resourceType: "drug",
      resourceId: drugId,
      requestId: requestIdentifier,
    });
    return Response.json({ ok: true, requestId: requestIdentifier });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}
