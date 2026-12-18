import { deleteCurrentSession } from "@/infrastructure/auth/session";
import { errorResponse, requestId } from "@/infrastructure/http/api-response";
import { requireSameOrigin } from "@/infrastructure/http/auth-guard";

export async function POST(request: Request) {
  const id = requestId(request);
  try {
    requireSameOrigin(request);
    await deleteCurrentSession();
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error, id);
  }
}
