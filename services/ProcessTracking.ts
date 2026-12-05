import "server-only";

import { isAxiosError } from "axios";
import { tryit } from "radash";
import { http } from "./Http";
import { getProcess } from "./Processo";
import { listProcessTasks } from "./ParticipacaoProcesso";
import { getProcessTimeline } from "./ProcessTimeline";
import { PROCESS_ASSIGNMENT_ROLE_BY_ACTIVITY, canMaintainCompletedProcessRole } from "@/types/ParticipacaoProcesso";
import type { ProcessProgress, ProcessProgressActivity, ProcessProgressPhaseStatus, ProcessProgressRole, ProcessTrackingResponse } from "@/types/ProcessTracking";
import type { ServiceResult } from "@/types/Servico";

export async function getProcessTracking(accessToken: string, processId: string, canReview: boolean, canManageCompletedGroup: boolean): Promise<ServiceResult<ProcessTrackingResponse>> {
  const [processResult, progressResult, tasksResult] = await Promise.all([
    getProcess(accessToken, processId),
    getProgress(accessToken, processId),
    listProcessTasks(accessToken, processId),
  ]);
  if (!processResult.ok) return processResult;
  if (!progressResult.ok) return progressResult;
  if (!tasksResult.ok) return tasksResult;

  const actionable = tasksResult.data.filter((task) => task.status === "READY" && task.can_act);
  const pending = tasksResult.data.filter((task) => task.status === "READY");
  const editableActivityKeys = tasksResult.data.flatMap((task) => {
    const role = PROCESS_ASSIGNMENT_ROLE_BY_ACTIVITY[task.activity_key as keyof typeof PROCESS_ASSIGNMENT_ROLE_BY_ACTIVITY];
    return role && canMaintainCompletedProcessRole(role, task.status, canReview, canManageCompletedGroup) ? [task.activity_key] : [];
  });
  const timeline = await getProcessTimeline(accessToken, processId, 1, 20);
  return {
    ok: true,
    data: {
      process: processResult.data,
      progress: progressResult.data,
      actionable,
      pending,
      editableActivityKeys: [...new Set(editableActivityKeys)],
      timelineEvents: timeline.ok ? timeline.data.data : [],
      timelinePagination: timeline.ok ? timeline.data.pagination : { page: 1, per_page: 20, total_items: 0, total_pages: 0, has_next: false, has_prev: false },
      timelineLoadError: !timeline.ok,
    },
  };
}

async function getProgress(accessToken: string, processId: string): Promise<ServiceResult<ProcessProgress>> {
  const [error, response] = await tryit(() => http.get<unknown>(`/processes/${encodeURIComponent(processId)}/progress`, {
    headers: { Cookie: `access_token=${accessToken}` },
  }))();
  if (error) return { ok: false, status: getStatus(error), code: getErrorCode(error) };
  const data = normalizeProgress(response.data, processId);
  return data ? { ok: true, data } : { ok: false };
}

function normalizeProgress(value: unknown, processId: string): ProcessProgress | null {
  if (!isRecord(value) || value.process_id !== processId || !Array.isArray(value.my_roles) || !Array.isArray(value.phases) || !Array.isArray(value.roles)) return null;
  const phases = value.phases.map(normalizePhase);
  const roles = value.roles.map(normalizeRole);
  const current = value.current_phase === null ? null : normalizePhaseRef(value.current_phase);
  if (phases.some((phase) => !phase) || roles.some((role) => !role) || value.my_roles.some((role) => !isRecord(role) || typeof role.role_key !== "string") || (value.current_phase !== null && !current)) return null;
  return { process_id: processId, my_roles: value.my_roles as { role_key: string }[], current_phase: current, phases: phases as ProcessProgressPhaseStatus[], roles: roles as ProcessProgressRole[] };
}

function normalizePhase(value: unknown): ProcessProgressPhaseStatus | null {
  if (!isRecord(value) || !isPhaseRef(value) || !["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].includes(String(value.status)) || !Array.isArray(value.activities)) return null;
  const activities = value.activities.map(normalizeActivity);
  if (activities.some((activity) => !activity)) return null;
  return { key: value.key, name: value.name, order: value.order, status: value.status as ProcessProgressPhaseStatus["status"], activities: activities as ProcessProgressActivity[] };
}
function normalizeActivity(value: unknown): ProcessProgressActivity | null {
  if (!isRecord(value) || typeof value.key !== "string" || typeof value.name !== "string" || !["BLOCKED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].includes(String(value.status)) || typeof value.conditional !== "boolean" || !Array.isArray(value.open_runs)) return null;
  if (value.completed_at !== undefined && value.completed_at !== null && (typeof value.completed_at !== "string" || Number.isNaN(Date.parse(value.completed_at)))) return null;
  const runs = value.open_runs.map((run) => isRecord(run) && typeof run.started_at === "string" && !Number.isNaN(Date.parse(run.started_at)) && (run.laboratory === null || (isRecord(run.laboratory) && typeof run.laboratory.id === "string" && typeof run.laboratory.name === "string")) ? { started_at: run.started_at, laboratory: run.laboratory as { id: string; name: string } | null } : null);
  if (runs.some((run) => !run)) return null;
  return { key: value.key, name: value.name, status: value.status as ProcessProgressActivity["status"], completed_at: value.completed_at as string | null | undefined, conditional: value.conditional, open_runs: runs as ProcessProgressActivity["open_runs"] };
}
function normalizeRole(value: unknown): ProcessProgressRole | null {
  if (!isRecord(value) || typeof value.role_key !== "string" || typeof value.occupied !== "boolean" || !Array.isArray(value.people)) return null;
  const people = value.people.map((person) => isRecord(person) && isRecord(person.user) && typeof person.user.id === "string" && typeof person.user.full_name === "string" && (person.laboratory === null || (isRecord(person.laboratory) && typeof person.laboratory.id === "string" && typeof person.laboratory.name === "string")) ? { user: { id: person.user.id, full_name: person.user.full_name, ...(typeof person.user.username === "string" ? { username: person.user.username } : {}) }, laboratory: person.laboratory as { id: string; name: string } | null } : null);
  return people.some((person) => !person) ? null : { role_key: value.role_key, occupied: value.occupied, people: people as ProcessProgressRole["people"] };
}
function normalizePhaseRef(value: unknown) { return isRecord(value) && isPhaseRef(value) ? { key: value.key, name: value.name, order: value.order } : null; }
function isPhaseRef(value: Record<string, unknown>): value is Record<string, unknown> & { key: string; name: string; order: number } { return typeof value.key === "string" && typeof value.name === "string" && Number.isInteger(value.order); }
function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
function getStatus(error: Error) { return isAxiosError(error) ? error.response?.status : undefined; }
function getErrorCode(error: Error) { const data = isAxiosError(error) ? error.response?.data : null; return isRecord(data) && typeof data.code === "string" ? data.code : undefined; }
