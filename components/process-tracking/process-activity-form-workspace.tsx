"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { DynamicFormFieldControl } from "@/components/dynamic-form-field";
import { buildDynamicFormInputs, buildDynamicFormValues, validateDynamicFormValues } from "@/components/formulario";
import { getLocalizedApiError } from "@/i18n/errors";
import { isProcessActivityForm } from "@/types/ProcessActivity";
import type { ProcessActivityFormState, ProcessActivityFormWorkspaceProps } from "@/types/ProcessActivity";
import type { ApiRecord } from "@/types/Servico";

export function ProcessActivityFormWorkspace({ processId, activityKey, runNumber, title, onCompleted }: ProcessActivityFormWorkspaceProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<ProcessActivityFormState>({ kind: "loading" });
  const url = `/api/processes/${encodeURIComponent(processId)}/activities/${encodeURIComponent(activityKey)}/form`;
  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const response = await fetch(`${url}?run_number=${runNumber}`, { cache: "no-store" });
      const payload = await response.json().catch(() => null) as unknown;
      if (!response.ok || !isProcessActivityForm(payload)) {
        setState({ kind: "error", message: getLocalizedApiError(payload, t("processTracking.activityForm.loadError"), t) });
        return;
      }
      setState({ kind: "ready", form: payload, inputs: buildDynamicFormInputs(payload), busy: "idle" });
    } catch { setState({ kind: "error", message: t("processTracking.activityForm.connectionError") }); }
  }, [runNumber, t, url]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);

  async function save() {
    if (state.kind !== "ready" || state.busy !== "idle") return;
    setState({ ...state, busy: "saving" });
    try {
      const response = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ run_number: runNumber, values: buildDynamicFormValues(state.form.fields, state.inputs, true) }) });
      const payload = await response.json().catch(() => null) as unknown;
      if (!response.ok || !isRecord(payload) || payload.saved !== true) { toast.error(getLocalizedApiError(payload, t("processTracking.activityForm.saveError"), t)); setState({ ...state, busy: "idle" }); return; }
      toast.success(t("processTracking.activityForm.saved"));
      setState({ ...state, busy: "idle" });
    } catch { toast.error(t("processTracking.activityForm.connectionError")); setState({ ...state, busy: "idle" }); }
  }

  async function submit() {
    if (state.kind !== "ready" || state.busy !== "idle") return;
    const validation = validateDynamicFormValues(state.form.fields, state.inputs, t);
    if (!validation.valid) { toast.error(validation.message); document.getElementById(`dynamic-form-field-${validation.fieldKey}`)?.focus(); return; }
    setState({ ...state, busy: "submitting" });
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ run_number: runNumber, values: buildDynamicFormValues(state.form.fields, state.inputs, true) }) });
      const payload = await response.json().catch(() => null) as ApiRecord | null;
      if (!response.ok || !isRecord(payload) || payload.activity_key !== activityKey || payload.run_number !== runNumber || typeof payload.status !== "string") { toast.error(getLocalizedApiError(payload, t("processTracking.activityForm.submitError"), t)); setState({ ...state, busy: "idle" }); return; }
      toast.success(t("processTracking.activityForm.submitted"));
      onCompleted();
    } catch { toast.error(t("processTracking.activityForm.connectionError")); setState({ ...state, busy: "idle" }); }
  }

  if (state.kind === "loading") return <p aria-live="polite" className="flex min-h-40 items-center justify-center gap-3 text-sm text-slate-600"><LoaderCircle aria-hidden="true" className="size-5 animate-spin text-teal-700" />{t("processTracking.activityForm.loading")}</p>;
  if (state.kind === "error") return <div className="grid gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5" role="alert"><p className="text-sm font-semibold text-rose-900">{state.message}</p><button className="min-h-10 w-fit rounded-lg bg-rose-800 px-4 text-sm font-bold text-white" onClick={() => void load()} type="button">{t("common.retry")}</button></div>;

  const orderedFields = [...state.form.fields].sort((first, second) => first.order_index - second.order_index);
  const isBusy = state.busy !== "idle";
  return <section aria-labelledby="activity-form-title" className="mx-auto grid w-full max-w-4xl gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
    <header><p className="text-xs font-bold uppercase tracking-[.14em] text-teal-800">{t("processTracking.activityForm.eyebrow")}</p><h3 className="mt-1 text-xl font-bold text-slate-950" id="activity-form-title">{title}</h3><p className="mt-2 text-sm text-slate-600">{t("processTracking.activityForm.description")}</p></header>
    {state.form.is_submitted ? <p className="rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">{t("processTracking.activityForm.alreadySubmitted")}</p> : <div className="grid gap-5">{orderedFields.length ? orderedFields.map((field) => <DynamicFormFieldControl key={field.field_key} attachmentEndpoint={`${url}/fields/${encodeURIComponent(field.field_key)}/attachment?run_number=${runNumber}`} disabled={isBusy} field={field} onChange={(value) => setState((current) => current.kind === "ready" ? { ...current, inputs: { ...current.inputs, [field.field_key]: value } } : current)} processId={processId} value={state.inputs[field.field_key]} />) : <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">{t("processTracking.activityForm.empty")}</p>}</div>}
    {!state.form.is_submitted && <footer className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4"><button className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal-700 px-4 text-sm font-bold text-teal-900 hover:bg-teal-50 disabled:opacity-60" disabled={isBusy} onClick={() => void save()} type="button">{state.busy === "saving" ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}{state.busy === "saving" ? t("processTracking.activityForm.saving") : t("processTracking.activityForm.save")}</button><button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-bold text-white hover:bg-teal-900 disabled:opacity-60" disabled={isBusy} onClick={() => void submit()} type="button">{state.busy === "submitting" ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Send aria-hidden="true" className="size-4" />}{state.busy === "submitting" ? t("processTracking.activityForm.submitting") : t("processTracking.activityForm.submit")}</button></footer>}
  </section>;
}

function isRecord(value: unknown): value is ApiRecord { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
