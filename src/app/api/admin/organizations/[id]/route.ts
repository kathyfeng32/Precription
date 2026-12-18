import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { auditLogs, organizations, users } from "@/data/schema";
import { getOrganizationAdmin } from "@/data/queries";
import { updateOrganizationInput } from "@/domain/validation";
import { DomainError } from "@/domain/errors";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const organizationId = (await params).id;
    const input = updateOrganizationInput.parse(await request.json());
    const before = await getOrganizationAdmin(organizationId);
    if (!before) throw new DomainError("NOT_FOUND", "找不到營業主體帳號");
    await db.transaction(async (tx) => {
      await tx.update(organizations).set({
        companyName: input.companyName,
        businessAddress: input.businessAddress,
        responsiblePerson: input.responsiblePerson,
        sellerLicenseNo: input.sellerLicenseNo,
        status: input.status,
        updatedAt: new Date(),
      }).where(eq(organizations.id, organizationId));
      await tx.update(users).set({ displayName: input.displayName, status: input.status, updatedAt: new Date() }).where(eq(users.organizationId, organizationId));
      await tx.insert(auditLogs).values({
        actorUserId: actor.userId,
        organizationId,
        action: "ORGANIZATION_UPDATED",
        resourceType: "organization",
        resourceId: organizationId,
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
