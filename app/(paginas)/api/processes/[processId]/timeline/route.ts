import { NextResponse } from "next/server";
import { authorizeProcessComposition } from "@/app/(paginas)/api/_shared/process-composition-authorization";
import { internalApiErrorResponse } from "@/app/(paginas)/api/_shared/responses";
import { isProcessCompositionUuid } from "@/components/participacao-processo";
import { getProcessTimeline } from "@/services/ProcessTimeline";

export const runtime = "nodejs";

export async function GET(request: Request, context: RouteContext<"/api/processes/[processId]/timeline">) {
  const { processId } = await context.params;
  if (!isProcessCompositionUuid(processId)) {
    return NextResponse.json({ code: "VALIDATION_ERROR" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const authorization = await authorizeProcessComposition(processId, "read");
  if (!authorization.ok) return authorization.response;

  const searchParams = new URL(request.url).searchParams;
  const page = parsePositiveInteger(searchParams.get("page"), 1);
  const perPage = parsePositiveInteger(searchParams.get("per_page"), 20);
  if (!page || !perPage || perPage > 100) {
    return NextResponse.json({ code: "VALIDATION_ERROR" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const result = await getProcessTimeline(authorization.accessToken, processId, page, perPage);
  if (!result.ok) {
    return internalApiErrorResponse(result.status, {
      backendCode: result.code,
      backendMessage: result.message,
      cookieStore: authorization.cookieStore,
      fallbackMessage: "Não foi possível carregar o histórico da submissão.",
    });
  }

  return NextResponse.json({ ...result.data, code: "", events: result.data.data }, { headers: { "Cache-Control": "no-store" } });
}

function parsePositiveInteger(value: string | null, fallback: number): number | null {
  if (value === null) return fallback;
  if (!/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
