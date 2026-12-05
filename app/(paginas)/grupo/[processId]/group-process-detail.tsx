"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ProcessTimelinePanel } from "@/components/process-timeline/process-timeline-panel";
import { getLocalizedApiError } from "@/i18n/errors";
import type { GroupProcessDetailProps, GroupProcessDetailState, ProcessCompositionIndexItem } from "@/types/ParticipacaoProcesso";
import type { ApiRecord } from "@/types/Servico";

export function GroupProcessDetail({ processId }: GroupProcessDetailProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<GroupProcessDetailState>({ kind: "loading", processId });

  useEffect(() => {
    let active = true;
    void fetch("/api/composition", { cache: "no-store" })
      .then(async (response) => ({ response, body: await response.json().catch(() => null) as unknown }))
      .then(({ response, body }) => {
        if (!active) return;
        if (!response.ok || !isCompositionIndex(body)) {
          setState({ kind: "error", processId, message: getLocalizedApiError(body, t("participantComposition.errors.load"), t) });
          return;
        }
        const selectedProcess = body.find((item) => item.process.id === processId);
        if (selectedProcess) setState({ kind: "ready", processId, item: selectedProcess });
        else setState({ kind: "error", processId, message: t("participantComposition.errors.load") });
      })
      .catch(() => { if (active) setState({ kind: "error", processId, message: t("participantComposition.errors.connection") }); });
    return () => { active = false; };
  }, [processId, t]);

  const currentState = state.processId === processId ? state : { kind: "loading" as const, processId };
  if (currentState.kind === "error") return <p className="my-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900" role="alert">{currentState.message}</p>;
  if (currentState.kind === "loading") return <div className="flex min-h-40 items-center justify-center gap-3 text-sm text-slate-600" aria-live="polite"><LoaderCircle aria-hidden="true" className="size-5 animate-spin text-teal-700" />{t("participantComposition.loading")}</div>;

  const { process: processInfo, proponent, groupMembers, actionableTasks } = currentState.item;
  const currentTask = actionableTasks[0];

  return <section className="grid gap-5 py-6">
    <Link className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-teal-800 underline-offset-4 hover:underline" href="/grupo"><ArrowLeft aria-hidden="true" className="size-4" />{t("participantComposition.actions.backToList")}</Link>
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="font-mono text-xs font-bold uppercase tracking-wide text-teal-700">{processInfo.code}</p>
      <h2 className="mt-1 text-2xl font-bold text-slate-900">{processInfo.title}</h2>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-4"><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("participantComposition.index.proponent")}</dt><dd className="mt-1 font-semibold text-slate-900">{proponent?.full_name || proponent?.username || t("participantComposition.index.proponentNotIdentified")}</dd></div>
        <div className="rounded-xl bg-slate-50 p-4"><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("participantComposition.processDetail.status")}</dt><dd className="mt-1 font-semibold text-slate-900">{processInfo.status}</dd></div>
        <div className="rounded-xl bg-slate-50 p-4"><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("participantComposition.processDetail.currentActivity")}</dt><dd className="mt-1 font-semibold text-slate-900">{currentTask?.title ?? t("participantComposition.processDetail.noCurrentActivity")}</dd></div>
        <div className="rounded-xl bg-slate-50 p-4"><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("participantComposition.index.groupMembers", { count: groupMembers.length })}</dt><dd className="mt-1 font-semibold text-slate-900">{groupMembers.map((member) => member.user.full_name || member.user.username).join(", ") || t("participantComposition.index.noGroupMembers")}</dd></div>
      </dl>
    </article>
    <ProcessTimelinePanel processId={processId} processCode={processInfo.code} />
  </section>;
}

function isCompositionIndex(value: unknown): value is ProcessCompositionIndexItem[] {
  return Array.isArray(value) && value.every((item) => {
    if (!isRecord(item) || !isRecord(item.process)) return false;
    return typeof item.process.id === "string" && typeof item.process.code === "string" && typeof item.process.title === "string" && typeof item.process.status === "string" &&
      (item.proponent === null || isGroupManagerUser(item.proponent)) &&
      Array.isArray(item.groupMembers) && item.groupMembers.every((member) => isRecord(member) && isGroupManagerUser(member.user)) &&
      Array.isArray(item.actionableTasks) && item.actionableTasks.every((task) => isRecord(task) && typeof task.title === "string");
  });
}

function isGroupManagerUser(value: unknown): value is NonNullable<ProcessCompositionIndexItem["proponent"]> {
  return isRecord(value) && typeof value.username === "string" && (typeof value.full_name === "string" || value.full_name === null);
}

function isRecord(value: unknown): value is ApiRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
