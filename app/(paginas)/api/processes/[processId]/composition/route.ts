import { NextResponse } from "next/server";
import { authorizeProcessComposition } from "@/app/(paginas)/api/_shared/process-composition-authorization";
import { getRequestOrigin } from "@/app/(paginas)/api/_shared/request-origin";
import { internalApiErrorResponse } from "@/app/(paginas)/api/_shared/responses";
import { validateProcessCompositionInvite, isProcessCompositionUuid } from "@/components/participacao-processo";
import { canActOnAssignment, createProcessParticipantInvite, getProcessComposition, hasDuplicateProcessParticipantInvite, listActiveLaboratories, listProcessTasks } from "@/services/ParticipacaoProcesso";
import type { SessionCookieWriter } from "@/types/Api";
import { canMaintainCompletedProcessRole } from "@/types/ParticipacaoProcesso";
import type { ProcessCompositionRouteContext } from "@/types/ParticipacaoProcesso";

export const runtime = "nodejs";

export async function GET(_request: Request, context: ProcessCompositionRouteContext) {
  const { processId } = await context.params;
  if (!isProcessCompositionUuid(processId)) return validationError();

  const authorization = await authorizeProcessComposition(processId, "read");
  if (!authorization.ok) return authorization.response;
  const result = await getProcessComposition(authorization.accessToken, processId, authorization.session.access.scopes, authorization.session.access.global_permissions.includes("triage.review"), authorization.session.access.global_permissions.includes("process.participants.manage"));
  if (!result.ok) return compositionError(result.status, authorization.cookieStore, result.code, result.message);
  return NextResponse.json(result.data);
}

export async function POST(request: Request, context: ProcessCompositionRouteContext) {
  const { processId } = await context.params;
  if (!isProcessCompositionUuid(processId)) return validationError();

  const input = validateProcessCompositionInvite(await request.json().catch(() => null));
  if (!input.valid) return validationError(input.message);
  const authorization = await authorizeProcessComposition(processId, "triage");
  if (!authorization.ok) return authorization.response;

  const tasks = await listProcessTasks(authorization.accessToken, processId);
  if (!tasks.ok) return compositionError(tasks.status, authorization.cookieStore, tasks.code, tasks.message);
  const taskKey = `assign_${input.input.role_key}`;
  const canReview = authorization.session.access.global_permissions.includes("triage.review");
  const reviewRoleMaintenance = canReview &&
    tasks.data.some((task) => task.activity_key === taskKey && task.status !== "COMPLETED" && task.status !== "CANCELLED");
  const canManageCompletedGroup = authorization.session.access.global_permissions.includes("process.participants.manage");
  const completedRoleMaintenance = tasks.data.some((task) =>
    task.activity_key === taskKey && canMaintainCompletedProcessRole(input.input.role_key, task.status, canReview, canManageCompletedGroup),
  );
  if (!reviewRoleMaintenance && !completedRoleMaintenance && !canActOnAssignment(tasks.data, taskKey, authorization.roles, canReview)) {
    return NextResponse.json({ code: "CONFLICT", message: "Esta definição não está disponível para este processo no momento." }, { status: 409 });
  }
  if (input.input.role_key === "participating_laboratory" || input.input.role_key === "lead_laboratory") {
    const laboratories = await listActiveLaboratories(authorization.accessToken);
    if (!laboratories.ok) return compositionError(laboratories.status, authorization.cookieStore, laboratories.code, laboratories.message);
    if (!laboratories.data.some((laboratory) => laboratory.id === input.input.laboratory_id && laboratory.active)) {
      return NextResponse.json({ code: "VALIDATION_ERROR", message: "Selecione um laboratório ativo." }, { status: 422 });
    }
  }

  const duplicate = await hasDuplicateProcessParticipantInvite(authorization.accessToken, processId, input.input);
  if (!duplicate.ok) return compositionError(duplicate.status, authorization.cookieStore, duplicate.code, duplicate.message);
  if (duplicate.data) return NextResponse.json({ code: "CONFLICT", message: "Já existe um convite ou designação para esta pessoa, função e laboratório." }, { status: 409 });

  const origin = getRequestOrigin(request);
  if (!origin) return NextResponse.json({ code: "INVALID_ORIGIN", message: "A origem da solicitação não é válida." }, { status: 403 });
  const created = await createProcessParticipantInvite(authorization.accessToken, processId, input.input, origin);
  if (!created.ok) return compositionError(created.status, authorization.cookieStore, created.code, created.message);
  const { token, ...invite } = created.data;
  return NextResponse.json(input.input.channel === "link" ? { ...invite, token } : invite, { status: 201 });
}

function validationError(message = "Revise os dados informados.") {
  return NextResponse.json({ code: "VALIDATION_ERROR", message }, { status: 422 });
}

function compositionError(status: number | undefined, cookieStore: SessionCookieWriter, backendCode?: string, backendMessage?: string) {
  return internalApiErrorResponse(status, {
    cookieStore,
    backendCode,
    backendMessage,
    fallbackMessage: "Não foi possível consultar ou atualizar a composição do processo no momento.",
    messages: {
      403: "Você não tem permissão para consultar ou atualizar a composição deste processo.",
      404: "O processo ou recurso solicitado não foi encontrado.",
      409: "A composição mudou. Atualize os dados e tente novamente.",
      422: "Revise os dados da designação e tente novamente.",
      429: "Muitas solicitações foram realizadas. Aguarde antes de tentar novamente.",
    },
  });
}
