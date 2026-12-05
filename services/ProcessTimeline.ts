import "server-only";

import { isAxiosError } from "axios";
import { tryit } from "radash";
import { http } from "./Http";
import { normalizeProcessTimeline } from "@/types/ProcessTimeline";
import type { ProcessTimelineResponse } from "@/types/ProcessTimeline";
import type { ServiceResult } from "@/types/Servico";

export async function getProcessTimeline(accessToken: string, processId: string, page: number, perPage: number): Promise<ServiceResult<ProcessTimelineResponse>> {
  const [error, response] = await tryit(() => http.get<unknown>(`/processes/${processId}/timeline`, {
    headers: { Cookie: `access_token=${accessToken}` },
    params: { page, per_page: perPage },
  }))();
  if (error) return { ok: false, status: getStatus(error), code: getErrorCode(error) };
  const data = normalizeProcessTimeline(response.data, processId);
  return data ? { ok: true, data } : { ok: false };
}

function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
function getStatus(error: Error) { return isAxiosError(error) ? error.response?.status : undefined; }
function getErrorCode(error: Error) {
  if (!isAxiosError(error) || !isRecord(error.response?.data)) return undefined;
  const response = error.response.data;
  if (typeof response.code === "string") return response.code;
  return isRecord(response.detail) && typeof response.detail.code === "string" ? response.detail.code : undefined;
}
