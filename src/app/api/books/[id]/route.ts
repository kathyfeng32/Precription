import { getBookDetail } from "@/data/queries";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin } from "@/infrastructure/http/auth-guard";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestIdentifier = requestId(request);
  try {
    const actor = await requireAdmin();
    return Response.json({ data: await getBookDetail(actor, (await params).id) });
  } catch (error) {
    return errorResponse(error, requestIdentifier);
  }
}
