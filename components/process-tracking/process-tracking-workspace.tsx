"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Circle, Clock3, History, LoaderCircle, Pencil, RefreshCw, Sparkles, X, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getLocalizedApiError } from "@/i18n/errors";
import { useAccessibleDialog } from "@/components/accessible-dialog";
import { CompositionWorkspace } from "@/app/(paginas)/processos/composition-workspace";
import { ProcessSamplesWorkspace } from "@/app/(paginas)/processos/[processId]/amostras/samples-workspace";
import { TriageWorkspace } from "@/app/(paginas)/triagem/triage-workspace";
import { SubmissionCatalog } from "@/app/(paginas)/submissoes/submission-catalog";
import { ProcessActivityFormWorkspace } from "@/components/process-tracking/process-activity-form-workspace";
import { ProcessTimelineEventDetails } from "@/components/process-timeline/process-timeline-event-details";
import { ProcessAssignmentHistory } from "@/components/process-tracking/process-assignment-history";
import type { ProcessTrackingResponse, ProcessTrackingWorkspaceProps, ProcessTrackingWorkspaceState, ProcessTrackingHistoryDialogProps, ProcessTrackingPhaseCardProps } from "@/types/ProcessTracking";
import type { ProcessTask } from "@/types/Tarefa";
import type { ApiRecord } from "@/types/Servico";
import { PROCESS_ASSIGNMENT_ROLE_BY_ACTIVITY } from "@/types/ParticipacaoProcesso";

export function ProcessTrackingWorkspace({ processId, backHref }: ProcessTrackingWorkspaceProps) {
  const { i18n, t } = useTranslation();
  const [state, setState] = useState<ProcessTrackingWorkspaceState>({ kind: "loading" });
  const [selectedTask, setSelectedTask] = useState<ProcessTask | null>(null);
  const [editingActivityKey, setEditingActivityKey] = useState<string | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [timelinePageState, setTimelinePageState] = useState<"idle" | "loading" | "error">("idle");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const topMarkerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setState({ kind: "loading" });
    try {
      const response = await fetch(`/api/processes/${encodeURIComponent(processId)}/tracking`, { cache: "no-store" });
      const payload = await response.json().catch(() => null) as unknown;
      if (!response.ok || !isTrackingResponse(payload)) {
        setState({ kind: "error", message: getLocalizedApiError(payload, t("processTracking.errors.load"), t) });
        return;
      }
      setState({ kind: "ready", tracking: payload });
    } catch { setState({ kind: "error", message: t("processTracking.errors.connection") }); }
  }, [processId, t]);
  useEffect(() => {
    let active = true;
    fetch(`/api/processes/${encodeURIComponent(processId)}/tracking`, { cache: "no-store" })
      .then(async (response) => ({ response, payload: await response.json().catch(() => null) as unknown }))
      .then(({ response, payload }) => {
        if (!active) return;
        if (!response.ok || !isTrackingResponse(payload)) {
          setState({ kind: "error", message: getLocalizedApiError(payload, t("processTracking.errors.load"), t) });
          return;
        }
        setState({ kind: "ready", tracking: payload });
      })
      .catch(() => { if (active) setState({ kind: "error", message: t("processTracking.errors.connection") }); });
    return () => { active = false; };
  }, [processId, t]);
  useEffect(() => {
    if (state.kind !== "ready" || !topMarkerRef.current) return;
    const observer = new IntersectionObserver(([entry]) => setIsScrolled(!entry.isIntersecting));
    observer.observe(topMarkerRef.current);
    return () => observer.disconnect();
  }, [state.kind]);
  if (state.kind === "loading") return <div aria-live="polite" className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-600"><LoaderCircle aria-hidden="true" className="size-5 animate-spin text-teal-700" />{t("processTracking.loading")}</div>;
  if (state.kind === "error") return <div className="my-8 rounded-2xl border border-rose-200 bg-rose-50 p-6" role="alert"><p className="font-semibold text-rose-900">{state.message}</p><button className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-800 px-4 text-sm font-bold text-white" onClick={() => void load()} type="button"><RefreshCw aria-hidden="true" className="size-4" />{t("common.retry")}</button></div>;

  const { tracking } = state;
  const active = tracking.actionable[0] ?? null;
  const closeAction = () => { setSelectedTask(null); setEditingActivityKey(null); setHistoryRevision((revision) => revision + 1); void load(false); window.setTimeout(() => triggerRef.current?.focus(), 0); };
  const loadTimelinePage = async (page: number) => {
    if (timelinePageState === "loading") return;
    setTimelinePageState("loading");
    try {
      const response = await fetch(`/api/processes/${encodeURIComponent(processId)}/timeline?page=${page}&per_page=${tracking.timelinePagination.per_page}`, { cache: "no-store" });
      const payload = await response.json().catch(() => null) as ApiRecord | null;
      if (!response.ok || !payload || !Array.isArray(payload.events) || !isTimelinePagination(payload.pagination)) { setTimelinePageState("error"); return; }
      const nextEvents = payload.events.filter(isEvent);
      setState((current) => current.kind !== "ready" ? current : { kind: "ready", tracking: { ...current.tracking, timelineEvents: [...current.tracking.timelineEvents, ...nextEvents.filter((event) => !current.tracking.timelineEvents.some((existing) => existing.id === event.id))], timelinePagination: payload.pagination as unknown as ProcessTrackingResponse["timelinePagination"], timelineLoadError: false } });
      setTimelinePageState("idle");
    } catch { setTimelinePageState("error"); }
  };
  const loadNextTimelinePage = () => loadTimelinePage(tracking.timelinePagination.page + 1);
  const retryTimeline = () => loadTimelinePage(1);
  const currentPhase = tracking.progress.current_phase;
  const currentOrder = currentPhase?.order ?? tracking.progress.phases.find((phase) => phase.status === "IN_PROGRESS")?.order;
  const phases = tracking.progress.phases;
  return <main className="relative mx-auto flex min-h-[calc(100dvh-5.5rem)] w-full max-w-[1500px] flex-col gap-4 pb-4">
    <div aria-hidden="true" className="pointer-events-none absolute top-0 size-px" ref={topMarkerRef} />
    <header className={`sticky top-0 z-20 grid grid-cols-1 items-center gap-2 bg-transparent px-2 text-center transition-[padding] duration-200 motion-reduce:transition-none sm:min-h-12 sm:grid-cols-[minmax(8rem,1fr)_minmax(0,auto)_minmax(8rem,1fr)] ${isScrolled ? "py-2" : "py-3"}`}>
      {backHref ? <Link className={`inline-flex w-fit items-center gap-2 text-sm font-semibold text-teal-800 transition-[padding,background-color,box-shadow] duration-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 motion-reduce:transition-none ${isScrolled ? "rounded-xl bg-white px-3 py-2 shadow-sm" : "px-0 py-0"}`} href={backHref}><ArrowLeft aria-hidden="true" className="size-4" />{t("processTracking.back")}</Link> : <span aria-hidden="true" />}
      <div className={`group flex min-w-0 flex-wrap items-baseline justify-center gap-x-3 gap-y-0.5 transition-[padding,background-color,box-shadow] duration-200 motion-reduce:transition-none ${isScrolled ? "rounded-xl bg-white px-4 py-2 shadow-sm" : "px-0 py-0"}`}>
        <span className="font-mono text-[10px] font-bold uppercase tracking-[.16em] text-teal-700 transition-colors group-hover:text-teal-900 motion-reduce:transition-none">{tracking.process.code}</span>
        <h1 className={`min-w-0 font-bold leading-snug tracking-tight text-slate-800 transition-[font-size,color] duration-200 group-hover:text-slate-950 motion-reduce:transition-none ${isScrolled ? "text-base sm:text-lg" : "text-xl sm:text-2xl"}`}>{tracking.process.title}</h1>
      </div>
      <button aria-haspopup="dialog" className="inline-flex min-h-10 w-fit items-center justify-center gap-2 justify-self-center rounded-xl border border-teal-200 bg-white px-4 text-sm font-semibold text-teal-900 shadow-sm transition-colors hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 motion-reduce:transition-none sm:justify-self-end" onClick={() => setHistoryOpen(true)} type="button"><History aria-hidden="true" className="size-4" />{t("processTracking.history.open")}</button>
    </header>

    <section aria-labelledby="tracking-your-turn" className={`relative overflow-hidden rounded-[1.5rem] border p-5 shadow-sm sm:p-7 ${active ? "border-teal-300 bg-gradient-to-br from-teal-950 via-teal-900 to-emerald-950 text-white shadow-[0_22px_54px_-32px_rgba(13,148,136,.8)]" : "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white text-slate-900"}`}>
      {active && <div aria-hidden="true" className="absolute -right-10 -top-20 size-64 rounded-full bg-teal-400/20 blur-3xl" />}
      <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div className="max-w-3xl"><p className={`text-xs font-extrabold uppercase tracking-[.18em] ${active ? "text-teal-200" : "text-emerald-800"}`}>{t("processTracking.yourTurn.eyebrow")}</p><h2 className="mt-2 text-xl font-bold sm:text-2xl" id="tracking-your-turn">{active ? t("processTracking.yourTurn.actionTitle") : t("processTracking.yourTurn.clearTitle")}</h2><p className={`mt-2 text-sm leading-6 ${active ? "text-teal-50/85" : "text-slate-600"}`}>{active ? active.title : tracking.pending[0] ? t("processTracking.yourTurn.waitingFor", { activity: tracking.pending[0].title, role: roleLabel(tracking.pending[0].assigned_role, t) }) : t("processTracking.yourTurn.clearDescription")}</p></div>
        {active && <button className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-lime-300 px-5 font-bold text-slate-950 shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-lime-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime-200/60 motion-reduce:transform-none" onClick={(event) => { triggerRef.current = event.currentTarget; setSelectedTask(active); }} ref={triggerRef} type="button"><Sparkles aria-hidden="true" className="size-4" />{t("processTracking.openAction")}<ArrowRight aria-hidden="true" className="size-4" /></button>}
      </div>
    </section>

    <section aria-labelledby="tracking-phases-title" className="flex flex-1 flex-col gap-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-teal-800">{t("processTracking.progress.kicker")}</p><h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950" id="tracking-phases-title">{t("processTracking.progress.title")}</h2></div><p className="text-sm text-slate-600">{t("processTracking.progress.description")}</p></div>
      {phases.map((phase) => <PhaseCard key={`${phase.order}-${phase.key}`} phase={phase} current={phase.order === currentOrder} actionableActivityKey={active?.activity_key ?? null} editableActivityKeys={tracking.editableActivityKeys} roles={tracking.progress.roles} onEditActivity={(activityKey, trigger) => { triggerRef.current = trigger; setEditingActivityKey(activityKey); }} locale={i18n.resolvedLanguage} t={t} />)}
      {phases.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">{t("processTracking.progress.empty")}</p>}
    </section>

    {historyOpen && <HistoryDialog onClose={() => setHistoryOpen(false)}>
      <ProcessAssignmentHistory key={processId} processId={processId} refreshKey={historyRevision} />
      <section aria-labelledby="tracking-events-title">
        <h3 className="border-b border-slate-100 px-5 py-4 text-sm font-bold text-slate-900 sm:px-6" id="tracking-events-title">{t("processTracking.history.eventsTitle")}</h3>
        {tracking.timelineEvents.length ? <ol className="divide-y divide-slate-100">{tracking.timelineEvents.map((event) => <li className="flex gap-3 px-5 py-4 sm:px-6" key={event.id}><span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500"><Clock3 aria-hidden="true" className="size-4" /></span><div><p className="text-sm font-semibold text-slate-800">{eventLabel(event.event_type, t)}</p><time className="mt-1 block text-xs text-slate-500" dateTime={event.occurred_at}>{new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.occurred_at))}</time><ProcessTimelineEventDetails event={event} /></div></li>)}</ol> : tracking.timelineLoadError ? <div className="grid justify-items-start gap-3 px-5 py-6 sm:px-6"><p className="text-sm text-rose-800" role="alert">{t("processTimeline.initialError")}</p><button className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50" onClick={() => void retryTimeline()} type="button">{t("processTimeline.refresh")}</button></div> : <p className="px-5 py-6 text-sm text-slate-600 sm:px-6">{t("processTracking.history.empty")}</p>}
        {tracking.timelinePagination.has_next && <div className="grid justify-items-center gap-2 border-t border-slate-100 p-4"><button aria-busy={timelinePageState === "loading"} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60" disabled={timelinePageState === "loading"} onClick={() => void loadNextTimelinePage()} type="button">{timelinePageState === "loading" && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{timelinePageState === "loading" ? t("processTimeline.loadingMore") : timelinePageState === "error" ? t("processTimeline.retryPage") : t("processTimeline.loadMore", { current: tracking.timelineEvents.length, total: tracking.timelinePagination.total_items })}</button>{timelinePageState === "error" && <p className="text-sm text-rose-800" role="alert">{t("processTimeline.pageError")}</p>}</div>}
      </section>
    </HistoryDialog>}
    {selectedTask && (ACTION_WORKSPACES[selectedTask.activity_key] === "composition"
      ? <CompositionWorkspace initialActivityKey={selectedTask.activity_key} onStageClose={closeAction} processId={tracking.process.id} />
      : <ActionDialog task={selectedTask} process={tracking.process} onClose={closeAction} t={t} />)}
    {editingActivityKey && <CompositionWorkspace initialActivityKey={editingActivityKey} onStageClose={closeAction} processId={tracking.process.id} />}
  </main>;
}

function HistoryDialog({ children, onClose }: ProcessTrackingHistoryDialogProps) {
  const { t } = useTranslation();
  const modalRef = useAccessibleDialog(true, false, onClose);
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-0 backdrop-blur-sm sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div aria-describedby="tracking-history-description" aria-labelledby="tracking-history-title" aria-modal="true" className="flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-white shadow-2xl sm:h-[90dvh] sm:rounded-3xl" ref={modalRef} role="dialog" tabIndex={-1}>
      <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-teal-50 to-white px-5 py-4 sm:px-6 sm:py-5"><div className="min-w-0"><h2 className="text-lg font-bold text-slate-950 sm:text-xl" id="tracking-history-title">{t("processTracking.history.title")}</h2><p className="mt-1 text-sm text-slate-600" id="tracking-history-description">{t("processTracking.history.description")}</p></div><button aria-label={t("common.close")} className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-600 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600" onClick={onClose} type="button"><X aria-hidden="true" className="size-5" /></button></header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
    </div>
  </div>;
}

function PhaseCard({ phase, current, actionableActivityKey, editableActivityKeys, roles, onEditActivity, locale, t }: ProcessTrackingPhaseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const completed = phase.status === "COMPLETED";
  const cancelled = phase.status === "CANCELLED";
  const icon = completed ? <Check aria-hidden="true" className="size-4" /> : cancelled ? <XCircle aria-hidden="true" className="size-4" /> : current ? <Clock3 aria-hidden="true" className="size-4" /> : <Circle aria-hidden="true" className="size-3" />;
  const applicableActivities = phase.activities.filter((activity) => activity.status !== "CANCELLED");
  const activitiesDone = applicableActivities.filter((activity) => activity.status === "COMPLETED").length;
  return <article className={`flex min-h-28 flex-col overflow-hidden rounded-[1.35rem] border transition-shadow ${expanded ? "flex-none" : "flex-1"} ${current ? "border-teal-300 bg-white shadow-[0_18px_45px_-30px_rgba(13,148,136,.55)] ring-1 ring-teal-100" : completed ? "border-emerald-200 bg-emerald-50/40" : cancelled ? "border-slate-300 bg-slate-100/80" : "border-slate-200 bg-slate-50/70"}`}>
    <button aria-expanded={expanded} className={`flex w-full items-center gap-4 p-4 text-left sm:p-5 ${expanded ? "" : "flex-1"}`} onClick={() => setExpanded(!expanded)} type="button"><span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${current ? "bg-teal-700 text-white shadow-md shadow-teal-900/20" : completed ? "bg-emerald-100 text-emerald-800" : "bg-white text-slate-500 ring-1 ring-slate-200"}`}>{icon}</span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-500">{t("processTracking.progress.phase", { number: phase.order })}</span>{current && <span className="rounded-full bg-blue-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">{t("processTracking.progress.current")}</span>}</span><span className={`mt-1 block text-base font-bold ${current ? "text-slate-950" : "text-slate-800"}`}>{localizedPhase(phase.order, phase.name, t)}</span><span className="mt-1 block text-xs text-slate-600">{t(`processTracking.progress.statuses.${phase.status}`, { defaultValue: phase.status })} · {t("processTracking.progress.count", { completed: activitiesDone, total: applicableActivities.length })}</span></span><span className="hidden text-xs font-semibold text-slate-500 sm:block">{expanded ? t("processTracking.progress.collapse") : t("processTracking.progress.expand")}</span><ArrowRight aria-hidden="true" className={`size-4 text-slate-500 transition-transform ${expanded ? "rotate-90" : ""}`} /></button>
    <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
      <div aria-hidden={!expanded} inert={!expanded} className="min-h-0 overflow-hidden">
        <div className="grid gap-3 border-t border-slate-100 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">{phase.activities.map((activity) => {
      const assignmentRole = PROCESS_ASSIGNMENT_ROLE_BY_ACTIVITY[activity.key as keyof typeof PROCESS_ASSIGNMENT_ROLE_BY_ACTIVITY];
      const assignmentPending = Boolean(assignmentRole && activity.status === "COMPLETED" && roles.some((role) => role.role_key === assignmentRole && !role.occupied));
      const done = activity.status === "COMPLETED" && !assignmentPending; const underway = activity.status === "IN_PROGRESS"; const blocked = activity.status === "BLOCKED";
      const tone = assignmentPending ? "border-amber-200 bg-amber-50/70" : done ? "border-emerald-200 bg-emerald-50/70" : underway ? "border-blue-200 bg-blue-50/80" : blocked ? "border-amber-200 bg-amber-50/70" : "border-slate-200 bg-white/80";
      const isActionable = activity.key === actionableActivityKey;
      const canEdit = activity.status === "COMPLETED" && editableActivityKeys.includes(activity.key);
      const completedAt = activity.completed_at ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(activity.completed_at)) : null;
      return <div className={`rounded-xl border p-4 ${tone}`} key={activity.key}>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-bold leading-5 text-slate-900">{localizedActivity(activity.key, activity.name, t)}</h3>
          <div className="flex shrink-0 items-center gap-2">
            {isActionable && <span className="rounded-full bg-lime-200 px-2 py-1 text-[10px] font-extrabold text-lime-950">{t("processTracking.yourTurn.activityBadge")}</span>}
            {canEdit && <button
              aria-label={t("processTracking.progress.editActivity", { activity: localizedActivity(activity.key, activity.name, t) })}
              className={`group/edit inline-flex min-h-9 items-center gap-1.5 rounded-xl border bg-white px-2 py-1 text-xs font-bold shadow-sm transition-[background-color,border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${assignmentPending ? "border-amber-200 text-amber-950 hover:border-amber-300 hover:bg-amber-50" : "border-emerald-200 text-emerald-950 hover:border-emerald-300 hover:bg-emerald-50"}`}
              onClick={(event) => onEditActivity(activity.key, event.currentTarget)}
              type="button"
            ><span className={`grid size-6 place-items-center rounded-lg transition-colors ${assignmentPending ? "bg-amber-100 text-amber-800 group-hover/edit:bg-amber-200" : "bg-emerald-100 text-emerald-800 group-hover/edit:bg-emerald-200"}`}><Pencil aria-hidden="true" className="size-3.5" /></span>{t("common.edit")}</button>}
            <span aria-label={assignmentPending ? t("processTracking.progress.assignmentPending") : t(`processTracking.activityStatuses.${activity.status}`, { defaultValue: activity.status })}>{done ? <Check aria-hidden="true" className="size-4 text-emerald-700" /> : cancelled ? <X aria-hidden="true" className="size-4 text-slate-600" /> : underway ? <Clock3 aria-hidden="true" className="size-4 text-blue-700" /> : <Circle aria-hidden="true" className={`size-4 ${assignmentPending || blocked ? "text-amber-800" : "text-slate-500"}`} />}</span>
          </div>
        </div>
        <p className="mt-3 text-xs font-semibold text-slate-600">{assignmentPending ? t("processTracking.progress.assignmentPending") : done ? <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden="true" className="size-3.5 text-emerald-700" />{t("processTracking.progress.completedOn")}{completedAt && activity.completed_at ? <time dateTime={activity.completed_at}>{completedAt}</time> : <><span aria-hidden="true" className="inline-block h-2.5 w-20 rounded-full bg-emerald-200/70" /><span className="sr-only">{t("processTracking.progress.completionDateUnavailableAccessible")}</span></>}</span> : t(`processTracking.activityStatuses.${activity.status}`, { defaultValue: activity.status })}{activity.conditional && <span className="ml-2 rounded-full border border-amber-300 px-2 py-0.5 text-[10px] text-amber-900">{t("processTracking.conditional")}</span>}</p>
        {activity.open_runs.length > 0 && <ul className="mt-3 grid gap-2">{activity.open_runs.map((run, index) => <li className="rounded-lg bg-white/70 px-3 py-2 text-xs text-slate-700" key={`${run.started_at}-${index}`}>{run.laboratory?.name ?? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(run.started_at))}</li>)}</ul>}
      </div>;
        })}{phase.activities.length === 0 && <p className="text-sm text-slate-600">{t("processTracking.progress.noActivities")}</p>}</div>
      </div>
    </div>
  </article>;
}

function ActionDialog({ task, process, onClose, t }: { task: ProcessTask; process: ProcessTrackingResponse["process"]; onClose: () => void; t: ReturnType<typeof useTranslation>["t"] }) {
  const key = task.activity_key;
  const workspace = ACTION_WORKSPACES[key] ?? "activity_form";
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const dirtyRef = useRef(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const cancelDiscardRef = useRef<HTMLButtonElement>(null);
  const requestClose = useCallback(() => {
    if (dirtyRef.current) { setConfirmDiscard(true); return; }
    onClose();
  }, [onClose]);
  const modalRef = useAccessibleDialog(true, confirmDiscard, requestClose);
  useEffect(() => {
    if (!confirmDiscard) return;
    cancelDiscardRef.current?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setConfirmDiscard(false); closeButtonRef.current?.focus(); }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [confirmDiscard]);
  const cancelDiscard = () => { setConfirmDiscard(false); window.setTimeout(() => closeButtonRef.current?.focus(), 0); };
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-0 backdrop-blur-sm sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}><div aria-labelledby="tracking-action-title" aria-modal="true" className="relative flex h-[100dvh] w-full flex-col sm:w-[95vw] sm:max-w-none overflow-hidden border border-white/30 bg-slate-50 shadow-2xl sm:h-[92dvh] sm:rounded-3xl" ref={modalRef} role="dialog" tabIndex={-1}><header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-teal-50 to-white p-4 sm:p-6"><div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-teal-800">{t("processTracking.yourTurn.eyebrow")}</p><h2 className="mt-1 text-lg font-bold text-slate-950 sm:text-xl" id="tracking-action-title">{task.title}</h2><p className="mt-1 text-xs text-slate-600">{t("processTracking.responsible", { role: roleLabel(task.assigned_role, t) })}</p></div><button aria-label={t("common.close")} className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600" onClick={requestClose} ref={closeButtonRef} type="button"><X aria-hidden="true" className="size-5" /></button></header><div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5" onChange={() => { dirtyRef.current = true; }} onInput={() => { dirtyRef.current = true; }}>{workspace === "submission" ? <SubmissionCatalog initialActivityKey={task.activity_key} initialProcessId={process.id} /> : workspace === "triage" ? <TriageWorkspace embedded initialProcess={process} onCompleted={onClose} /> : workspace === "composition" ? <CompositionWorkspace initialActivityKey={task.activity_key} onStageClose={onClose} processId={process.id} /> : workspace === "samples" ? <ProcessSamplesWorkspace processId={process.id} /> : <ProcessActivityFormWorkspace activityKey={task.activity_key} onCompleted={onClose} processId={process.id} runNumber={task.activity_run_number} title={task.title} />}</div>{confirmDiscard && <div aria-labelledby="tracking-discard-title" aria-modal="true" className="absolute inset-0 z-10 grid place-items-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) cancelDiscard(); }} role="alertdialog"><div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"><h3 className="text-lg font-bold text-slate-950" id="tracking-discard-title">{t("processTracking.modal.discardTitle")}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{t("processTracking.modal.discardDescription")}</p><div className="mt-5 flex flex-wrap justify-end gap-3"><button className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600" onClick={cancelDiscard} ref={cancelDiscardRef} type="button">{t("processTracking.modal.keepEditing")}</button><button className="min-h-11 rounded-xl bg-rose-700 px-4 text-sm font-bold text-white hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500" onClick={onClose} type="button">{t("processTracking.modal.discardChanges")}</button></div></div></div>}</div></div>;
}
const ACTION_WORKSPACES: Record<string, "submission" | "triage" | "composition" | "samples" | "activity_form"> = {
  proposal_submission: "submission",
  submission_return_review: "submission",
  triage_evaluation: "triage",
  assign_group_manager: "composition",
  assign_sponsor: "composition",
  assign_sample_selection_group: "composition",
  assign_lead_laboratory: "composition",
  assign_participating_laboratory: "composition",
  assign_statistician: "composition",
  assign_collaborator: "composition",
  assign_adhoc_evaluator: "composition",
  sample_definition: "samples",
  statistical_plan: "activity_form",
  sample_receipt_confirmation: "samples",
  sample_receipt_resolution: "samples",
  structure_approval: "samples",
};
function roleLabel(role: string | null, t: ReturnType<typeof useTranslation>["t"]) { return role ? t(`participantComposition.roleLabels.${role}`, { defaultValue: role }) : t("processTracking.roleNotIdentified"); }
function localizedActivity(key: string, fallback: string, t: ReturnType<typeof useTranslation>["t"]) { return t(`processTracking.activities.${key}`, { defaultValue: fallback }); }
function localizedPhase(order: number, fallback: string, t: ReturnType<typeof useTranslation>["t"]) { return t(`processTracking.phases.${order}`, { defaultValue: fallback }); }
function eventLabel(event: string, t: ReturnType<typeof useTranslation>["t"]) { const key = event.trim().replace(/[\s-]+/g, "_").toLocaleUpperCase(); return t(`triage.timelineEvents.${key}`, { defaultValue: t("processTimeline.unknownEvent") }); }
function isTrackingResponse(value: unknown): value is ProcessTrackingResponse { if (!isRecord(value) || !isRecord(value.process) || !isRecord(value.progress) || !Array.isArray(value.actionable) || !Array.isArray(value.pending) || !Array.isArray(value.editableActivityKeys) || !Array.isArray(value.timelineEvents)) return false; return typeof value.process.id === "string" && isRecord(value.progress) && Array.isArray(value.progress.phases) && Array.isArray(value.progress.roles) && value.actionable.every(isTask) && value.pending.every(isTask) && value.editableActivityKeys.every((key) => typeof key === "string") && value.timelineEvents.every(isEvent) && isTimelinePagination(value.timelinePagination) && typeof value.timelineLoadError === "boolean"; }
function isTask(value: unknown): value is ProcessTask { return isRecord(value) && typeof value.id === "string" && typeof value.title === "string" && typeof value.activity_key === "string" && isRecord(value.process) && typeof value.process.id === "string" && typeof value.can_act === "boolean"; }
function isEvent(value: unknown): value is ProcessTrackingResponse["timelineEvents"][number] { return isRecord(value) && typeof value.id === "string" && typeof value.event_type === "string" && typeof value.occurred_at === "string"; }
function isTimelinePagination(value: unknown): value is Record<string, unknown> { return isRecord(value) && Number.isInteger(value.page) && Number.isInteger(value.per_page) && Number.isInteger(value.total_items) && Number.isInteger(value.total_pages) && typeof value.has_next === "boolean" && typeof value.has_prev === "boolean"; }
function isRecord(value: unknown): value is ApiRecord { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
