import { inventoryService } from "@/application/service-container";
import { getBookDetail } from "@/data/queries";
import { syncSaleToGoogleSheets } from "@/infrastructure/google-sheets/sync-sale";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireSameOrigin, requireUser } from "@/infrastructure/http/auth-guard";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestIdentifier = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireUser();
    const bookId = (await params).id;
    const saleId = await inventoryService.createSale(
      actor,
      bookId,
      await request.json(),
      requestIdentifier,
      request.headers.get("idempotency-key")?.slice(0, 100),
    );
    const detail = await getBookDetail(actor, bookId);
    await syncSaleToGoogleSheets({ actorLogin: actor.login, saleId, detail });
    return Response.json({ data: { id: saleId }, requestId: requestIdentifier }, { status: 201 });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}
