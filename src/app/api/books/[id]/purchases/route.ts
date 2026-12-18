import { inventoryService } from "@/application/service-container";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin } from "@/infrastructure/http/auth-guard";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const purchaseId = await inventoryService.addPurchase(actor, (await params).id, await request.json(), requestIdentifier);
    return Response.json({ data: { id: purchaseId }, requestId: requestIdentifier }, { status: 201 });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}
