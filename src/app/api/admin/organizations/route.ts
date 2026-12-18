import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { auditLogs, organizations, users } from "@/data/schema";
import { listOrganizations } from "@/data/queries";
import { createOrganizationInput } from "@/domain/validation";
import { DomainError } from "@/domain/errors";
import { hashPassword } from "@/infrastructure/auth/password";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

export async function GET(request: Request) {
  const id = requestId(request);
  try {
    await requireAdmin();
    return Response.json({ data: await listOrganizations() });
  } catch (error) {
    return errorResponse(error, id);
  }
}

export async function POST(request: Request) {
  const id = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const input = createOrganizationInput.parse(await request.json());
    const duplicate = await db.select({ id: users.id }).from(users).where(eq(users.login, input.login)).limit(1);
    if (duplicate.length) throw new DomainError("CONFLICT", "登入帳號已存在");
    const passwordHash = await hashPassword(input.password);
    const result = await db.transaction(async (tx) => {
      const [organization] = await tx.insert(organizations).values({
        companyName: input.companyName,
        businessAddress: input.businessAddress,
        responsiblePerson: input.responsiblePerson,
        sellerLicenseNo: input.sellerLicenseNo,
      }).returning({ id: organizations.id });
      const [user] = await tx.insert(users).values({
        organizationId: organization.id,
        login: input.login,
        displayName: input.displayName,
        passwordHash,
        role: "USER",
      }).returning({ id: users.id });
      await tx.insert(auditLogs).values({
        actorUserId: actor.userId,
        organizationId: organization.id,
        action: "ORGANIZATION_CREATED",
        resourceType: "organization",
        resourceId: organization.id,
        requestId: id,
        afterJson: { companyName: input.companyName, login: input.login },
      });
      return { organizationId: organization.id, userId: user.id };
    });
    return Response.json({ data: result, requestId: id }, { status: 201 });
  } catch (error) {
    return errorResponse(error, id);
  }
}
