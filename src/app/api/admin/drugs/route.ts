import { db } from "@/data/db";
import { auditLogs, drugs } from "@/data/schema";
import { listAllDrugs } from "@/data/queries";
import { DomainError } from "@/domain/errors";
import { drugInput } from "@/domain/validation";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";
import { eq } from "drizzle-orm";

export async function GET(request: Request) {
  const id = requestId(request);
  try {
    await requireAdmin();
    return Response.json({ data: await listAllDrugs() });
  } catch (error) {
    return errorResponse(error, id);
  }
}

export async function POST(request: Request) {
  const id = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const input = drugInput.parse(await request.json());
    const [duplicate] = await db.select({ productCode: drugs.productCode }).from(drugs)
      .where(eq(drugs.productCode, input.productCode)).limit(1);
    if (duplicate) throw new DomainError("CONFLICT", "品號已存在");
    const [drug] = await db.insert(drugs).values({ ...input, createdBy: actor.userId }).returning({ id: drugs.id });
    await db.insert(auditLogs).values({
      actorUserId: actor.userId,
      action: "DRUG_CREATED",
      resourceType: "drug",
      resourceId: drug.id,
      requestId: id,
      afterJson: input,
    });
    return Response.json({ data: drug, requestId: id }, { status: 201 });
  } catch (error) {
    return errorResponse(error, id);
  }
}
