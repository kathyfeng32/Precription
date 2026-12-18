import { DomainError } from "@/domain/errors";
import { ZodError } from "zod";

export function requestId(request: Request): string {
  return request.headers.get("x-request-id") ?? crypto.randomUUID();
}

export function errorResponse(error: unknown, id: string): Response {
  if (error instanceof ZodError) {
    return Response.json(
      { error: { code: "VALIDATION_ERROR", message: "欄位驗證失敗", fieldErrors: error.flatten().fieldErrors, requestId: id } },
      { status: 422 },
    );
  }
  if (error instanceof DomainError) {
    const status = { VALIDATION_ERROR: 422, UNAUTHORIZED: 401, RATE_LIMITED: 429, INSUFFICIENT_STOCK: 409, CONFLICT: 409, EXTERNAL_SERVICE_ERROR: 502, FORBIDDEN: 403, NOT_FOUND: 404 }[error.code];
    return Response.json(
      { error: { code: error.code, message: error.message, fieldErrors: {}, details: error.details, requestId: id } },
      { status },
    );
  }
  console.error(`[${id}]`, error);
  return Response.json(
    { error: { code: "INTERNAL_ERROR", message: "系統發生未預期錯誤", fieldErrors: {}, requestId: id } },
    { status: 500 },
  );
}
