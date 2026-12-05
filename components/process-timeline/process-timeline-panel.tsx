"use client";

import { useCallback, useRef, useState } from "react";
import { CalendarDays, History, LoaderCircle, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ProcessTimelineEventDetails } from "./process-timeline-event-details";
import { resolveProcessTimelinePage } from "@/types/ProcessTimeline";
import type { ProcessTimelineItemProps, ProcessTimelinePanelProps, ProcessTimelinePanelState } from "@/types/ProcessTimeline";

const INITIAL_STATE: ProcessTimelinePanelState = { kind: "closed", events: [], pagination: null, sort: null };

export function ProcessTimelinePanel({ processId, processCode }: ProcessTimelinePanelProps) {
  const { i18n, t } = useTranslation();
  const [state, setState] = useState<ProcessTimelinePanelState>(INITIAL_STATE);
  const requestSequence = useRef(0);

  const loadPage = useCallback(async (page: number, mode: "replace" | "append") => {
    const requestId = ++requestSequence.current;
    setState((current) => ({ kind: "loading", events: current.events, pagination: current.pagination, sort: current.sort }));
    try {
      const response = await fetch(`/api/processes/${encodeURIComponent(processId)}/timeline?page=${page}&per_page=20`, { cache: "no-store" });
      const payload = await response.json().catch(() => null) as unknown;
      setState((current) => requestId === requestSequence.current ? resolveProcessTimelinePage(current, payload, processId, page, mode, response.status) : current);
    } catch {
      setState((current) => requestId === requestSequence.current ? resolveProcessTimelinePage(current, null, processId, page, mode) : current);
    }
  }, [processId]);

  const isOpen = state.kind !== "closed";
  const isLoading = state.kind === "loading";
  const hasEvents = state.events.length > 0;
  const showError = state.kind === "error";

  function toggle() {
    if (isOpen) {
      requestSequence.current += 1;
      setState({ ...state, kind: "closed" });
      return;
    }
    void loadPage(1, "replace");
  }

  const latestError = showError ? t(state.accessLost ? "processTimeline.accessLost" : state.page === 1 ? "processTimeline.initialError" : "processTimeline.pageError") : null;

  return <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
    <button aria-controls={`process-timeline-${processId}`} aria-expanded={isOpen} className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600" onClick={toggle} type="button">
      <span className="flex items-center gap-3"><History aria-hidden="true" className="size-5 shrink-0 text-teal-700" /><span><span className="block text-base font-bold text-slate-900">{t("processTimeline.title")}</span><span className="mt-0.5 block text-sm text-slate-600">{processCode ? t("processTimeline.subtitleWithCode", { code: processCode }) : t("processTimeline.subtitle")}</span></span></span>
      <span aria-hidden="true" className="text-sm font-bold text-teal-800">{isOpen ? "−" : "+"}</span>
    </button>
    {isOpen && <div className="border-t border-slate-200 px-5 py-5" id={`process-timeline-${processId}`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm leading-6 text-slate-600">{t("processTimeline.description")}</p><button aria-label={t("processTimeline.refresh")} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-teal-600" disabled={isLoading} onClick={() => void loadPage(1, "replace")} type="button"><RefreshCw aria-hidden="true" className={`size-4 ${isLoading ? "animate-spin" : ""}`} />{t("processTimeline.refresh")}</button></div>
      {isLoading && !hasEvents && <p aria-live="polite" className="mt-6 flex items-center gap-3 text-sm text-slate-600"><LoaderCircle aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none text-teal-700" />{t("processTimeline.loading")}</p>}
      {showError && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4" role="alert"><p className="text-sm font-semibold text-rose-900">{latestError}</p><button className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-800 px-4 text-sm font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500" onClick={() => void loadPage(state.page, state.page === 1 ? "replace" : "append")} type="button"><RefreshCw aria-hidden="true" className="size-4" />{t("common.retry")}</button></div>}
      {!isLoading && !showError && !hasEvents && <p className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">{t("processTimeline.empty")}</p>}
      {hasEvents && <ol aria-label={t("processTimeline.listLabel")} className="mt-6 divide-y divide-slate-200">
        {state.events.map((event, index) => <TimelineItem event={event} key={event.id} latest={index === 0} locale={i18n.resolvedLanguage} />)}
      </ol>}
      {isLoading && hasEvents && <p aria-live="polite" className="mt-4 flex items-center gap-2 text-sm text-slate-600"><LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none text-teal-700" />{t("processTimeline.loadingMore")}</p>}
      {state.kind === "ready" && state.pagination.has_next && <button className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-teal-700 px-4 text-sm font-bold text-teal-800 outline-none hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-60 sm:w-auto" disabled={isLoading} onClick={() => void loadPage(state.pagination.page + 1, "append")} type="button">{t("processTimeline.loadMore", { current: state.events.length, total: state.pagination.total_items })}</button>}
      {state.kind === "ready" && <p className="mt-3 text-xs text-slate-500">{t("processTimeline.count", { count: state.pagination.total_items })}</p>}
    </div>}
  </section>;
}

function TimelineItem({ event, latest, locale }: ProcessTimelineItemProps) {
  const { t } = useTranslation();
  const eventKey = event.event_type.trim().replace(/[\s-]+/g, "_").toLocaleUpperCase();
  const titleKey = `triage.timelineEvents.${eventKey}`;
  const translated = t(titleKey, { defaultValue: "" });
  const title = translated || t("processTimeline.unknownEvent");
  const date = new Date(event.occurred_at);
  const dateLabel = Number.isNaN(date.getTime()) ? t("processTimeline.unknownDate") : new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
  return <li className="relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1.5rem_minmax(0,1fr)] sm:gap-4">
    <span aria-hidden="true" className={`mt-1.5 size-3 rounded-full ${latest ? "bg-teal-700 ring-4 ring-teal-100" : "bg-slate-400"}`} />
    <article className={`min-w-0 rounded-xl border p-4 ${latest ? "border-teal-200 bg-teal-50/60" : "border-slate-200 bg-white"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3"><h3 className="text-base font-bold leading-6 text-slate-900">{title}</h3><time className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-slate-600" dateTime={event.occurred_at}><CalendarDays aria-hidden="true" className="size-4 shrink-0" />{dateLabel}</time></div>
      <ProcessTimelineEventDetails event={event} />
    </article>
  </li>;
}


