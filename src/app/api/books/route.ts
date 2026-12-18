import { inventoryService } from "@/application/service-container";
import { listBooks } from "@/data/queries";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin, requireSameOrigin, requireUser } from "@/infrastructure/http/auth-guard";

export async function GET(request: Request) {
  const id = requestId(request);
  try {
    const actor = await requireUser();
    const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
    return Response.json({ data: await listBooks(actor, q) });
  } catch (error) {
    return errorResponse(error, id);
  }
}

export async function POST(request: Request) {
  const id = requestId(request);
  try {
    requireSameOrigin(request);
    const actor = await requireAdmin();
    const bookId = await inventoryService.createBook(actor, await request.json(), id);
    return Response.json({ data: { id: bookId }, requestId: id }, { status: 201 });
  } catch (error) {
    return errorResponse(error, id);
  }
}
