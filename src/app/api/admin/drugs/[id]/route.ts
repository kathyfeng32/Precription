import { and, eq, ne } from "drizzle-orm";
import { db } from "@/data/db";
import { auditLogs, drugs } from "@/data/schema";
import { drugInput } from "@/domain/validation";
import { DomainError } from "@/domain/errors";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const drugId = (await params).id;
    const input = drugInput.parse(await request.json());
    const [before] = await db.select().from(drugs).where(eq(drugs.id, drugId)).limit(1);
    if (!before) throw new DomainError("NOT_FOUND", "找不到藥品");
    const [duplicate] = await db.select({ productCode: drugs.productCode }).from(drugs)
      .where(and(ne(drugs.id, drugId), eq(drugs.productCode, input.productCode))).limit(1);
    if (duplicate) throw new DomainError("CONFLICT", "品號已存在");
    await db.transaction(async (tx) => {
      await tx.update(drugs).set({ ...input, updatedAt: new Date() }).where(eq(drugs.id, drugId));
      await tx.insert(auditLogs).values({
        actorUserId: actor.userId,
        action: "DRUG_UPDATED",
        resourceType: "drug",
        resourceId: drugId,
        requestId: requestIdentifier,
        beforeJson: before,
        afterJson: input,
      });
    });
    return Response.json({ ok: true, requestId: requestIdentifier });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}
