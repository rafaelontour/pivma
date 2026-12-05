"use client";

import { useEffect, useState } from "react";
import { CalendarDays, LoaderCircle, UsersRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ProcessAssignmentHistoryProps, ProcessTrackingAssignmentHistoryState } from "@/types/ProcessTracking";
import type { ProcessParticipantHistoryItem } from "@/types/ParticipacaoProcesso";
import type { ApiRecord } from "@/types/Servico";

export function ProcessAssignmentHistory({ processId, refreshKey }: ProcessAssignmentHistoryProps) {
  const { i18n, t } = useTranslation();
  const [state, setState] = useState<ProcessTrackingAssignmentHistoryState>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/processes/${encodeURIComponent(processId)}/participants`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => response.ok ? response.json() as Promise<unknown> : null)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setState(isAssignmentHistory(payload)
          ? { kind: "ready", items: [...payload].sort((first, second) => Date.parse(second.assignment.assigned_at) - Date.parse(first.assignment.assigned_at)) }
          : { kind: "error" });
      })
      .catch(() => { if (!controller.signal.aborted) setState({ kind: "error" }); });
    return () => controller.abort();
  }, [processId, refreshKey]);

  if (state.kind === "loading") return <p aria-live="polite" className="flex items-center gap-2 border-b border-slate-100 px-5 py-3 text-xs text-slate-500 sm:px-6"><LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />{t("processTracking.assignmentHistory.loading")}</p>;
  if (state.kind === "error") return <p className="border-b border-slate-100 px-5 py-3 text-xs text-slate-500 sm:px-6">{t("processTracking.assignmentHistory.unavailable")}</p>;
  if (!state.items.length) return null;

  return <section aria-labelledby="tracking-assignments-title" className="border-b border-slate-200 bg-teal-50/40 px-5 py-5 sm:px-6">
    <div className="flex items-center gap-2"><UsersRound aria-hidden="true" className="size-4 text-teal-700" /><h3 className="text-sm font-bold text-slate-900" id="tracking-assignments-title">{t("processTracking.assignmentHistory.title")}</h3></div>
    <p className="mt-1 text-xs text-slate-600">{t("processTracking.assignmentHistory.description")}</p>
    <ul className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{state.items.map(({ assignment }) => {
      const person = assignment.user.full_name || assignment.user.username;
      const role = t(`participantComposition.roleLabels.${assignment.role_key}`, { defaultValue: assignment.role_key });
      const assignedAt = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeStyle: "short" }).format(new Date(assignment.assigned_at));
      const revokedAt = assignment.revoked_at ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeStyle: "short" }).format(new Date(assignment.revoked_at)) : null;
      return <li className="min-w-0 rounded-xl border border-teal-100 bg-white p-4" key={assignment.id}>
        <p className="break-words text-sm font-bold text-slate-900">{person}</p>
        <p className="mt-1 text-sm text-slate-700">{role}{assignment.laboratory && <span> · {assignment.laboratory.name}</span>}</p>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays aria-hidden="true" className="size-3.5" />{t("processTracking.assignmentHistory.assignedAt", { date: assignedAt })}</p>
        {revokedAt && <p className="mt-1 text-xs text-slate-600">{t("processTracking.assignmentHistory.revokedAt", { date: revokedAt })}</p>}
      </li>;
    })}</ul>
  </section>;
}

function isAssignmentHistory(value: unknown): value is ProcessParticipantHistoryItem[] {
  return Array.isArray(value) && value.every((item) => isRecord(item) && isRecord(item.assignment) && typeof item.assignment.id === "string" && typeof item.assignment.role_key === "string" && typeof item.assignment.assigned_at === "string" && !Number.isNaN(Date.parse(item.assignment.assigned_at)) && (item.assignment.revoked_at === null || typeof item.assignment.revoked_at === "string" && !Number.isNaN(Date.parse(item.assignment.revoked_at))) && isRecord(item.assignment.user) && typeof item.assignment.user.username === "string" && (item.assignment.user.full_name === null || typeof item.assignment.user.full_name === "string") && (item.assignment.laboratory === null || isRecord(item.assignment.laboratory) && typeof item.assignment.laboratory.name === "string") && Array.isArray(item.declarations));
}
function isRecord(value: unknown): value is ApiRecord { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
