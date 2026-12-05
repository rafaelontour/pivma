"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CalendarDays, LoaderCircle, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getLocalizedApiError } from "@/i18n/errors";
import type { ProcessTrackingIndexState } from "@/types/ProcessTracking";
import type { ProcessList } from "@/types/Processo";
import type { ApiRecord } from "@/types/Servico";

const PAGE_SIZE = 50;

export function ProcessTrackingIndex() {
  const { i18n, t } = useTranslation();
  const [state, setState] = useState<ProcessTrackingIndexState>({ kind: "loading" });

  const load = useCallback(async (page: number, append = false, signal?: AbortSignal) => {
    if (append) setState((current) => current.kind === "ready" ? { ...current, loadingMore: true, pageError: false } : current);
    else setState({ kind: "loading" });
    try {
      const response = await fetch(`/api/processes?page=${page}&size=${PAGE_SIZE}`, { cache: "no-store", signal });
      const payload = await response.json().catch(() => null) as unknown;
      if (!response.ok || !isProcessList(payload)) {
        throw new Error(getLocalizedApiError(payload, t("processTracking.index.loadError"), t));
      }
      if (signal?.aborted) return;
      setState((current) => ({
        kind: "ready",
        items: append && current.kind === "ready"
          ? Array.from(new Map([...current.items, ...payload.items].map((item) => [item.id, item])).values())
          : payload.items,
        total: payload.total,
        page: payload.page,
        size: payload.size,
        loadingMore: false,
        pageError: false,
      }));
    } catch (error) {
      if (signal?.aborted) return;
      const message = error instanceof Error ? error.message : t("processTracking.index.loadError");
      setState((current) => append && current.kind === "ready"
        ? { ...current, loadingMore: false, pageError: true }
        : { kind: "error", message });
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => void load(1, false, controller.signal), 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [load]);

  if (state.kind === "loading") return <p aria-live="polite" className="flex min-h-40 items-center justify-center gap-3 text-sm text-slate-600"><LoaderCircle aria-hidden="true" className="size-5 animate-spin" />{t("processTracking.index.loading")}</p>;
  if (state.kind === "error") return <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6" role="alert"><p className="text-sm font-semibold text-rose-900">{state.message}</p><button className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-800 px-4 text-sm font-bold text-white" onClick={() => void load(1)} type="button"><RefreshCw aria-hidden="true" className="size-4" />{t("common.retry")}</button></div>;

  return <section aria-labelledby="tracking-list-title" className="flex min-h-0 flex-1 flex-col gap-4 py-6">
    <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-xl font-bold text-slate-900" id="tracking-list-title">{t("processTracking.index.title")}</h2><p className="mt-1 text-sm text-slate-600">{t("processTracking.index.count", { count: state.total })}</p></div>
      <button className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void load(1)} type="button"><RefreshCw aria-hidden="true" className="size-4" />{t("processTracking.index.refresh")}</button>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
      {state.items.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">{t("processTracking.index.empty")}</p> : <ul className="grid gap-3 pb-4">{state.items.map((process) => <li key={process.id}><article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="min-w-0 flex-1"><p className="font-mono text-xs font-bold tracking-wide text-teal-700">{process.code}</p><h3 className="mt-1 break-words text-lg font-bold text-slate-900">{process.title}</h3><div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600"><span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">{t(`sponsorTracking.statuses.${process.status}`, { defaultValue: process.status })}</span>{process.started_at && !Number.isNaN(Date.parse(process.started_at)) && <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden="true" className="size-3.5" />{t("processTracking.index.startedAt", { date: new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" }).format(new Date(process.started_at)) })}</span>}</div></div><Link className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500" href={`/acompanhamento/${process.id}?from=processos-acompanhamento`}>{t("processTracking.index.open")}<ArrowRight aria-hidden="true" className="size-4" /></Link></article></li>)}</ul>}
      {state.pageError && <p className="mb-3 text-sm text-rose-800" role="alert">{t("processTracking.index.pageError")}</p>}
      {state.page * state.size < state.total && <button className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal-700 bg-white px-4 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-60" disabled={state.loadingMore} onClick={() => void load(state.page + 1, true)} type="button">{state.loadingMore && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{t("processTracking.index.loadMore", { current: state.items.length, total: state.total })}</button>}
    </div>
  </section>;
}

function isProcessList(value: unknown): value is ProcessList {
  return isRecord(value) && Array.isArray(value.items) && value.items.every((item) => isRecord(item) && typeof item.id === "string" && typeof item.code === "string" && typeof item.title === "string" && typeof item.status === "string") && Number.isInteger(value.total) && Number.isInteger(value.page) && Number.isInteger(value.size);
}
function isRecord(value: unknown): value is ApiRecord { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
