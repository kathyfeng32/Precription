import { voidSale } from "@/application/void-sale-service";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const body = (await request.json()) as { reason?: string };
    await voidSale(actor, (await params).id, body.reason ?? "", requestIdentifier);
    return Response.json({ ok: true, requestId: requestIdentifier });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}
