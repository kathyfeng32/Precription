import { listActiveDrugs } from "@/data/queries";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireAdmin } from "@/infrastructure/http/auth-guard";

export async function GET(request: Request) {
  const id = requestId(request);
  try {
    await requireAdmin();
    return Response.json({ data: await listActiveDrugs() });
  } catch (error) {
    return errorResponse(error, id);
  }
}
