import { NextResponse } from "next/server";
import { authorizeProcessComposition } from "@/app/(paginas)/api/_shared/process-composition-authorization";
import { internalApiErrorResponse } from "@/app/(paginas)/api/_shared/responses";
import { isProcessCompositionUuid } from "@/components/participacao-processo";
import { getProcessTracking } from "@/services/ProcessTracking";
import type { ProcessTrackingRouteContext } from "@/types/ProcessTracking";

export const runtime = "nodejs";

export async function GET(_request: Request, context: ProcessTrackingRouteContext) {
  const { processId } = await context.params;
  if (!isProcessCompositionUuid(processId)) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Revise o identificador do processo." }, { status: 422 });
  }
  const authorization = await authorizeProcessComposition(processId, "read");
  if (!authorization.ok) return authorization.response;
  const permissions = authorization.session.access.global_permissions;
  const result = await getProcessTracking(
    authorization.accessToken,
    processId,
    permissions.includes("triage.review"),
    permissions.includes("process.participants.manage"),
  );
  if (!result.ok) {
    return internalApiErrorResponse(result.status, {
      cookieStore: authorization.cookieStore,
      backendCode: result.code,
      backendMessage: result.message,
      fallbackMessage: "Não foi possível carregar o acompanhamento do processo.",
    });
  }
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } });
}
