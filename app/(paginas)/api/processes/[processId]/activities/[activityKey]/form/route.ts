import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { internalApiErrorResponse } from "@/app/(paginas)/api/_shared/responses";
import { getCurrentUser } from "@/services/Autenticacao";
import { getProcessActivityForm, saveProcessActivityForm, submitProcessActivityForm } from "@/services/Submissao";
import { listProcessTasks } from "@/services/ParticipacaoProcesso";
import { isProcessActivityTask } from "@/types/ProcessActivity";
import type { ProcessActivityFormRouteContext } from "@/types/ProcessActivity";
import type { DynamicFormValue } from "@/types/Submissao";

export const runtime = "nodejs";

export async function GET(request: Request, context: ProcessActivityFormRouteContext) {
  const { processId, activityKey } = await context.params;
  const runNumber = Number(new URL(request.url).searchParams.get("run_number"));
  if (!isValidPath(processId, activityKey) || !Number.isInteger(runNumber) || runNumber < 1) return validationError();
  const session = await getSession();
  if (!session.accessToken) return authRequired();
  const authorization = await authorizeActivity(session.accessToken, processId, activityKey, runNumber, session.cookieStore);
  if (authorization) return authorization;
  const result = await getProcessActivityForm(session.accessToken, processId, activityKey, runNumber);
  if (!result.ok) return operationError(result.status, session.cookieStore, "consultar");
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request, context: ProcessActivityFormRouteContext) {
  const { processId, activityKey } = await context.params;
  const payload = await readPayload(request);
  if (!isValidPath(processId, activityKey) || !isValues(payload?.values)) return validationError();
  const session = await getSession();
  if (!session.accessToken) return authRequired();
  const authorization = await authorizeActivity(session.accessToken, processId, activityKey, payload.run_number, session.cookieStore);
  if (authorization) return authorization;
  const result = await saveProcessActivityForm(session.accessToken, processId, activityKey, payload.values);
  if (!result.ok) return operationError(result.status, session.cookieStore, "salvar");
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, context: ProcessActivityFormRouteContext) {
  const { processId, activityKey } = await context.params;
  const payload = await readPayload(request);
  if (!isValidPath(processId, activityKey) || !isValues(payload?.values)) return validationError();
  const session = await getSession();
  if (!session.accessToken) return authRequired();
  const authorization = await authorizeActivity(session.accessToken, processId, activityKey, payload.run_number, session.cookieStore);
  if (authorization) return authorization;
  const result = await submitProcessActivityForm(session.accessToken, processId, activityKey, payload.values);
  if (!result.ok) return operationError(result.status, session.cookieStore, "enviar");
  return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } });
}

async function authorizeActivity(accessToken: string, processId: string, activityKey: string, runNumber: number, cookieStore: Awaited<ReturnType<typeof cookies>>) {
  if (!Number.isInteger(runNumber) || runNumber < 1) return validationError();
  const session = await getCurrentUser(accessToken);
  if (!session.ok) return internalApiErrorResponse(session.status, { cookieStore, fallbackMessage: "Não foi possível validar a sessão." });
  const tasks = await listProcessTasks(accessToken, processId);
  if (!tasks.ok) return internalApiErrorResponse(tasks.status, { cookieStore, fallbackMessage: "Não foi possível validar a tarefa." });
  if (!isProcessActivityTask(tasks.data, activityKey, runNumber, true)) return NextResponse.json({ code: "FORBIDDEN", message: "Você não pode alterar esta atividade." }, { status: 403 });
  return null;
}

async function readPayload(request: Request): Promise<{ values: Record<string, DynamicFormValue>; run_number: number } | null> {
  const value = await request.json().catch(() => null) as unknown;
  return isRecord(value) && isValues(value.values) && Number.isInteger(value.run_number) && Number(value.run_number) > 0
    ? { values: value.values, run_number: Number(value.run_number) }
    : null;
}
async function getSession() { const cookieStore = await cookies(); return { cookieStore, accessToken: cookieStore.get("access_token")?.value }; }
function authRequired() { return NextResponse.json({ code: "AUTH_REQUIRED", message: "Sessão não encontrada." }, { status: 401 }); }
function validationError() { return NextResponse.json({ code: "VALIDATION_ERROR", message: "Revise o processo, a atividade e os valores informados." }, { status: 400 }); }
function operationError(status: number | undefined, cookieStore: Awaited<ReturnType<typeof cookies>>, action: string) { return internalApiErrorResponse(status, { cookieStore, fallbackMessage: `Não foi possível ${action} o formulário da atividade.`, messages: { 403: "Você não pode alterar este formulário.", 404: "O formulário desta atividade não foi encontrado.", 409: "Esta atividade não aceita mais alterações.", 422: "Revise os campos obrigatórios e os valores informados." } }); }
function isValidPath(processId: string, activityKey: string) { return isUuid(processId) && /^[A-Za-z0-9._-]{1,128}$/.test(activityKey); }
function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function isValues(value: unknown): value is Record<string, DynamicFormValue> { return isRecord(value) && Object.values(value).every((item) => item === null || typeof item === "string" || typeof item === "boolean" || (typeof item === "number" && Number.isFinite(item))); }
function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
