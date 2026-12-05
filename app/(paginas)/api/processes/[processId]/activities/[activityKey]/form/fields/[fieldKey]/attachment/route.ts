import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { internalApiErrorResponse } from "@/app/(paginas)/api/_shared/responses";
import { getCurrentUser } from "@/services/Autenticacao";
import { downloadSubmissionAttachment, removeSubmissionAttachment, uploadSubmissionAttachment } from "@/services/Submissao";
import { listProcessTasks } from "@/services/ParticipacaoProcesso";
import { isProcessActivityTask } from "@/types/ProcessActivity";
import type { ProcessActivityAttachmentRouteContext } from "@/types/ProcessActivity";

export const runtime = "nodejs";

export async function POST(request: Request, context: ProcessActivityAttachmentRouteContext) {
  const params = await getParameters(context, request);
  if (!params) return invalidResponse();
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size < 1) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Selecione um arquivo válido." }, { status: 400 });
  const session = await getSession();
  if (!session.accessToken) return authRequired();
  const denied = await authorizeActivity(session.accessToken, params, session.cookieStore);
  if (denied) return denied;
  const result = await uploadSubmissionAttachment(session.accessToken, params.processId, params.fieldKey, file, params.activityKey);
  if (!result.ok) return attachmentError(result.status, session.cookieStore, "enviar");
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request, context: ProcessActivityAttachmentRouteContext) {
  const params = await getParameters(context, request);
  if (!params) return invalidResponse();
  const session = await getSession();
  if (!session.accessToken) return authRequired();
  const denied = await authorizeActivity(session.accessToken, params, session.cookieStore);
  if (denied) return denied;
  const result = await removeSubmissionAttachment(session.accessToken, params.processId, params.fieldKey, params.activityKey);
  if (!result.ok) return attachmentError(result.status, session.cookieStore, "remover");
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request, context: ProcessActivityAttachmentRouteContext) {
  const params = await getParameters(context, request);
  if (!params) return invalidResponse();
  const session = await getSession();
  if (!session.accessToken) return authRequired();
  const denied = await authorizeActivity(session.accessToken, params, session.cookieStore);
  if (denied) return denied;
  const result = await downloadSubmissionAttachment(session.accessToken, params.processId, params.fieldKey, params.activityKey);
  if (!result.ok) return attachmentError(result.status, session.cookieStore, "baixar");
  return new Response(result.data.data, { headers: { "Content-Type": result.data.contentType, ...(result.data.contentDisposition ? { "Content-Disposition": result.data.contentDisposition } : {}), "Cache-Control": "private, no-store" } });
}

async function authorizeActivity(accessToken: string, params: NonNullable<Awaited<ReturnType<typeof getParameters>>>, cookieStore: Awaited<ReturnType<typeof cookies>>) {
  const session = await getCurrentUser(accessToken);
  if (!session.ok) return internalApiErrorResponse(session.status, { cookieStore, fallbackMessage: "Não foi possível validar a sessão." });
  const tasks = await listProcessTasks(accessToken, params.processId);
  if (!tasks.ok) return internalApiErrorResponse(tasks.status, { cookieStore, fallbackMessage: "Não foi possível validar a tarefa." });
  if (!isProcessActivityTask(tasks.data, params.activityKey, params.runNumber, true)) return NextResponse.json({ code: "FORBIDDEN", message: "Você não pode alterar esta atividade." }, { status: 403 });
  return null;
}
async function getSession() { const cookieStore = await cookies(); return { cookieStore, accessToken: cookieStore.get("access_token")?.value }; }
async function getParameters(context: ProcessActivityAttachmentRouteContext, request: Request) { const { processId, activityKey, fieldKey } = await context.params; const runNumber = Number(new URL(request.url).searchParams.get("run_number")); return isUuid(processId) && /^[A-Za-z0-9._-]{1,128}$/.test(activityKey) && /^[A-Za-z0-9._-]{1,128}$/.test(fieldKey) && Number.isInteger(runNumber) && runNumber > 0 ? { processId, activityKey, fieldKey, runNumber } : null; }
function authRequired() { return NextResponse.json({ code: "AUTH_REQUIRED", message: "Sessão não encontrada." }, { status: 401 }); }
function invalidResponse() { return NextResponse.json({ code: "VALIDATION_ERROR", message: "Revise os identificadores informados." }, { status: 400 }); }
function attachmentError(status: number | undefined, cookieStore: Awaited<ReturnType<typeof cookies>>, operation: string) { return internalApiErrorResponse(status, { cookieStore, fallbackMessage: `Não foi possível ${operation} o anexo.`, messages: { 403: "Você não pode alterar este anexo.", 404: "Anexo ou formulário não encontrado.", 409: "Este formulário não aceita mais alterações.", 422: "O arquivo foi rejeitado pelas regras do campo." } }); }
function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
