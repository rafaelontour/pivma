"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { ProcessTimelinePanel } from "@/components/process-timeline/process-timeline-panel";
import type { TFunction } from "i18next";
import {
  AlertCircle,
  Check,
  FileCheck2,
  FileClock,
  FilePenLine,
  FilePlus2,
  LockKeyhole,
  LoaderCircle,
  RefreshCw,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getLocalizedApiError } from "@/i18n/errors";
import { DynamicFormFieldControl } from "@/components/dynamic-form-field";
import {
  buildDynamicFormInputs,
  buildDynamicFormValues,
  getPendingSubmissionCorrectionField,
  isActionableSubmissionCorrection,
  isSubmissionCorrectionFieldChanged,
  validateDynamicFormValues,
} from "@/components/formulario";
import type { ProcessInstance } from "@/types/Processo";
import type { ApiMessage, ApiRecord } from "@/types/Servico";
import type {
  DynamicFormField,
  SaveSubmissionDraftResult,
  SubmissionCatalogMessageProps,
  SubmissionCatalogProps,
  SubmissionCatalogState,
  SubmissionCorrectionReviewSnapshot,
  SubmissionDialogContentProps,
  SubmissionDialogIntent,
  SubmissionDialogState,
  SubmissionDraftCardProps,
  SubmissionDraftDeletionDialogProps,
  SubmissionDraftDeletionState,
  SubmissionDraftsState,
  SubmissionFieldInputs,
  SubmissionForm,
  SubmissionFormDialogProps,
  SubmissionFormOperation,
  SubmissionTab,
  SubmissionTemplate,
  SubmissionTemplateCardProps,
  SubmissionReturnReview,
  SubmissionReturnReviewChoice,
  SubmissionReturnReviewResult,
  SubmittedSubmissionsState,
  SubmitSubmissionResult,
} from "@/types/Submissao";
import {
  DirectReviewDialog,
  requestPreEvaluation,
  SubmissionPreEvaluationPanel,
  SubmissionTrackingCard,
} from "./submission-pre-evaluation";

export function SubmissionCatalog({ initialProcessId, initialActivityKey }: SubmissionCatalogProps) {
  const searchParams = useSearchParams();
  const targetProcessId = searchParams.get("processId");
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SubmissionTab>("templates");
  const [submittedFilter, setSubmittedFilter] = useState<"sent" | "returned">("sent");
  const [state, setState] = useState<SubmissionCatalogState>({
    kind: "loading",
  });
  const [creatingTemplateKey, setCreatingTemplateKey] = useState<string | null>(
    null,
  );
  const [dialog, setDialog] = useState<SubmissionDialogState>({ kind: "closed" });
  const [draftsState, setDraftsState] = useState<SubmissionDraftsState>({
    kind: "loading",
  });
  const [submittedState, setSubmittedState] =
    useState<SubmittedSubmissionsState>({ kind: "loading" });
  const [openingDraftId, setOpeningDraftId] = useState<string | null>(null);
  const [draftDeletion, setDraftDeletion] =
    useState<SubmissionDraftDeletionState>({ kind: "closed" });
  const isCreatingRef = useRef(false);
  const isOpeningRef = useRef(false);
  const isDeletingRef = useRef(false);
  const focusedProcessRef = useRef<string | null>(null);
  const focusedActionProcessRef = useRef<string | null>(null);
  const actionHandlersRef = useRef({ openDraft, openReturnReview });

  useEffect(() => {
    actionHandlersRef.current = { openDraft, openReturnReview };
  });

  useEffect(() => {
    let active = true;

    void requestTemplates(t).then((nextState) => {
      if (active) {
        setState(nextState);
      }
    });

    void requestDrafts(t).then((nextState) => {
      if (active) {
        setDraftsState(nextState);
      }
    });

    void requestSubmittedSubmissions(t).then((nextState) => {
      if (active) {
        setSubmittedState(nextState);
      }
    });

    return () => {
      active = false;
    };
  }, [t]);

  useEffect(() => {
    if (!targetProcessId || submittedState.kind !== "ready" || focusedProcessRef.current === targetProcessId) return;
    const submission = submittedState.submissions.find((item) => item.id === targetProcessId);
    if (!submission) return;
    focusedProcessRef.current = targetProcessId;
    // The query parameter selects the destination tab after the authorized submission list loads.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActiveTab("submitted");
    setSubmittedFilter(isReturnedSubmission(submission) ? "returned" : "sent");
    window.requestAnimationFrame(() => document.getElementById(`submission-alert-${targetProcessId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }, [submittedState, targetProcessId]);

  useEffect(() => {
    if (!initialProcessId || focusedActionProcessRef.current === initialProcessId) return;

    if (initialActivityKey === "submission_return_review" && submittedState.kind === "ready") {
      const submission = submittedState.submissions.find((item) => item.id === initialProcessId);
      if (!submission) return;
      focusedActionProcessRef.current = initialProcessId;
      window.requestAnimationFrame(() => {
        setActiveTab("submitted");
        setSubmittedFilter("returned");
        void actionHandlersRef.current.openReturnReview(submission);
      });
      return;
    }

    if (initialActivityKey === "proposal_submission" && draftsState.kind === "ready") {
      const draft = draftsState.drafts.find((item) => item.id === initialProcessId);
      if (!draft) return;
      focusedActionProcessRef.current = initialProcessId;
      window.requestAnimationFrame(() => {
        setActiveTab("drafts");
        void actionHandlersRef.current.openDraft(draft);
      });
    }
  }, [draftsState, initialActivityKey, initialProcessId, submittedState]);

  useEffect(() => {
    if (dialog.kind === "closed") {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDialog({ kind: "closed" });
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [dialog.kind]);

  async function selectTemplate(template: SubmissionTemplate) {
    if (isCreatingRef.current || isOpeningRef.current) return;
    setActiveTab("drafts");

    isCreatingRef.current = true;
    setCreatingTemplateKey(template.key);

    try {
      const createResponse = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateKey: template.key, title: template.name }),
      });
      const createPayload = (await createResponse.json().catch(() => null)) as unknown;

      if (!createResponse.ok || !isProcessInstance(createPayload)) {
        toast.error(
          getApiMessage(createPayload, t("submissions.createFailed"), t),
        );
        return;
      }

      toast.success(t("submissions.created", { code: createPayload.code }));
      setActiveTab("drafts");
      refreshDrafts();
      await loadForm(template, createPayload, "initial-draft");
    } catch {
      toast.error(t("submissions.connectionFailed"));
    } finally {
      isCreatingRef.current = false;
      setCreatingTemplateKey(null);
    }
  }

  async function openDraft(draft: ProcessInstance) {
    if (isCreatingRef.current || isOpeningRef.current) {
      return;
    }

    isOpeningRef.current = true;
    setOpeningDraftId(draft.id);

    const availableTemplates = state.kind === "ready" ? state.templates : [];
    const template = availableTemplates.find(
      (candidate) => candidate.key === draft.template_key,
    ) ?? buildFallbackTemplate(draft);

    try {
      await loadForm(
        template,
        draft,
        draft.has_been_submitted ? "return-review" : "edit",
      );
    } finally {
      isOpeningRef.current = false;
      setOpeningDraftId(null);
    }
  }

  function refreshDrafts() {
    setDraftsState({ kind: "loading" });
    void requestDrafts(t).then(setDraftsState);
  }

  async function deleteDraft() {
    if (draftDeletion.kind === "closed" || isDeletingRef.current) {
      return;
    }

    const draft = draftDeletion.draft;
    isDeletingRef.current = true;
    setDraftDeletion({ kind: "deleting", draft });

    try {
      const response = await fetch(`/api/submissions/${draft.id}`, {
        method: "DELETE",
      });
      const payload = response.status === 204
        ? null
        : await response.json().catch(() => null) as unknown;

      if (!response.ok) {
        setDraftDeletion({
          kind: "error",
          draft,
          message: getApiMessage(payload, t("submissions.deleteFailed"), t),
        });
        return;
      }

      setDraftsState((current) =>
        current.kind === "ready"
          ? {
              kind: "ready",
              drafts: current.drafts.filter(
                (candidate) => candidate.id !== draft.id,
              ),
            }
          : current,
      );
      setDraftDeletion({ kind: "closed" });
      toast.success(t("submissions.deleted", { code: draft.code }));
    } catch {
      setDraftDeletion({
        kind: "error",
        draft,
        message: t("submissions.deleteFailed"),
      });
    } finally {
      isDeletingRef.current = false;
    }
  }

  function refreshTemplates() {
    setState({ kind: "loading" });
    void requestTemplates(t).then(setState);
  }

  function refreshSubmittedSubmissions() {
    setSubmittedState({ kind: "loading" });
    void requestSubmittedSubmissions(t).then(setSubmittedState);
  }

  async function loadForm(
    template: SubmissionTemplate,
    process: ProcessInstance,
    intent: SubmissionDialogIntent = "edit",
  ) {
    try {
      const [response, returnReviewResponse] = await Promise.all([
        fetch(`/api/submissions/${process.id}/form`, { cache: "no-store" }),
        intent === "return-review"
          ? fetch(`/api/submissions/${process.id}/return-review`, { cache: "no-store" })
          : Promise.resolve(null),
      ]);
      const payload = (await response.json().catch(() => null)) as unknown;

      if (!response.ok || !isSubmissionForm(payload)) {
        setDialog({
          kind: "error",
          template,
          process,
          intent,
          message: getApiMessage(
            payload,
            t("submissions.formLoadFailed"),
            t,
          ),
        });
        return;
      }

      let returnReview: SubmissionReturnReview | null = null;
      if (returnReviewResponse) {
        const returnPayload = await returnReviewResponse.json().catch(() => null) as unknown;
        const completedReturnReview =
          !payload.is_submitted &&
          (returnReviewResponse.status === 404 || returnReviewResponse.status === 409);
        if (!completedReturnReview && (!returnReviewResponse.ok || !isReturnReview(returnPayload))) {
          setDialog({
            kind: "error",
            template,
            process,
            intent,
            message: getApiMessage(returnPayload, t("submissions.returnReviewLoadFailed"), t),
          });
          return;
        }
        if (!completedReturnReview && isReturnReview(returnPayload)) {
          returnReview = returnPayload;
        }
      }

      const formWithProcessTitle = applyProcessTitleToSubmissionForm(
        payload,
        process.title,
      );
      const correctionSnapshot =
        !payload.is_submitted && process.awaiting_correction
          ? readCorrectionReviewSnapshot(process.id)
          : null;
      const restoredForm = correctionSnapshot
        ? {
            ...formWithProcessTitle,
            reviews: correctionSnapshot.reviews,
            correction_baseline_values: correctionSnapshot.baseline_values,
            correction_completed_field_keys:
              correctionSnapshot.completed_field_keys,
          }
        : formWithProcessTitle;

      setDialog({
        kind: "ready",
        template,
        process,
        intent,
        form: restoredForm,
        returnReview: returnReview ?? correctionSnapshot?.return_review ?? null,
      });
    } catch {
      setDialog({
        kind: "error",
        template,
        process,
        intent,
        message: t("submissions.formLoadFailed"),
      });
    }
  }

  async function openReturnReview(process: ProcessInstance) {
    const template = state.kind === "ready"
      ? state.templates.find((candidate) => candidate.key === process.template_key) ?? buildFallbackTemplate(process)
      : buildFallbackTemplate(process);
    await loadForm(template, process, "return-review");
  }

  return (
    <div className="flex flex-1 flex-col py-7">
      <div
        aria-label={t("submissions.tabsLabel")}
        className="mb-6 grid w-full grid-cols-3 rounded-xl border border-slate-200 bg-slate-100 p-1"
        role="tablist"
      >
        <button
          aria-controls="submission-panel-templates"
          aria-selected={activeTab === "templates"}
          className={`min-h-11 rounded-lg px-4 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-teal-500 ${
            activeTab === "templates"
              ? "bg-white text-teal-800 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
          id="submission-tab-templates"
          onClick={() => setActiveTab("templates")}
          role="tab"
          type="button"
        >
          {t("submissions.tabs.new")}
        </button>
        <button
          aria-controls="submission-panel-submitted"
          data-tour="submission-tab-submitted"
          aria-selected={activeTab === "submitted"}
          className={`min-h-11 rounded-lg px-4 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-teal-500 ${
            activeTab === "submitted"
              ? "bg-white text-teal-800 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
          id="submission-tab-submitted"
          onClick={() => setActiveTab("submitted")}
          role="tab"
          type="button"
        >
          {t("submissions.tabs.submitted")}
        </button>
          <button
          aria-controls="submission-panel-drafts"
          data-tour="submission-tab-drafts"
          aria-selected={activeTab === "drafts"}
          className={`min-h-11 rounded-lg px-4 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-teal-500 ${
            activeTab === "drafts"
              ? "bg-white text-teal-800 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
          id="submission-tab-drafts"
          onClick={() => setActiveTab("drafts")}
          role="tab"
          type="button"
        >
          {t("submissions.tabs.drafts")}
        </button>
      </div>

      {activeTab === "drafts" && (
      <section
        aria-labelledby="submission-tab-drafts"
        id="submission-panel-drafts"
        role="tabpanel"
        tabIndex={0}
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-700">
              {t("submissions.draftsEyebrow")}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900" id="drafts-title">
              {t("submissions.draftsTitle")}
            </h2>
          </div>
          {draftsState.kind === "ready" && draftsState.drafts.length > 0 && (
            <button
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-teal-800 outline-none transition hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-500"
              onClick={refreshDrafts}
              type="button"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              {t("submissions.refresh")}
            </button>
          )}
        </div>

        {creatingTemplateKey && (
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50 to-white px-4 py-3 text-sm text-teal-900 shadow-sm motion-safe:animate-[panel-enter_220ms_ease-out]" role="status">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-800">
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            </span>
            <span>{t("submissions.creatingDraft")}</span>
          </div>
        )}

        {draftsState.kind === "loading" ? (
          <div className="flex min-h-32 items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white text-sm text-slate-600">
            <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-teal-700" />
            {t("submissions.loadingDrafts")}
          </div>
        ) : draftsState.kind === "error" ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
            <div className="flex items-start gap-3">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-rose-700" />
              <div>
                <p className="font-semibold text-rose-900">{t("submissions.draftsLoadTitle")}</p>
                <p className="mt-1 text-sm leading-6 text-rose-800">{draftsState.message}</p>
              </div>
            </div>
            <button
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-800 px-4 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
              onClick={refreshDrafts}
              type="button"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              {t("common.retry")}
            </button>
          </div>
        ) : draftsState.drafts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
            <FileClock aria-hidden="true" className="mx-auto size-8 text-slate-400" />
            <p className="mt-3 font-semibold text-slate-800">{t("submissions.emptyDraftsTitle")}</p>
            <p className="mt-1 text-sm text-slate-500">
              {t("submissions.emptyDraftsDescription")}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {draftsState.drafts.map((draft) => {
              const templateName = state.kind === "ready"
                ? state.templates.find((template) => template.key === draft.template_key)?.name
                : undefined;

              return (
                <SubmissionDraftCard
                  draft={draft}
                  isOpening={openingDraftId === draft.id}
                  isOpeningLocked={
                    openingDraftId !== null ||
                    creatingTemplateKey !== null ||
                    draftDeletion.kind !== "closed"
                  }
                  key={draft.id}
                  onDelete={(selectedDraft) =>
                    setDraftDeletion({
                      kind: "confirming",
                      draft: selectedDraft,
                    })
                  }
                  onOpen={(selectedDraft) => void openDraft(selectedDraft)}
                  templateName={templateName ?? draft.template_key}
                />
              );
            })}
          </div>
        )}
      </section>
      )}

      {activeTab === "submitted" && (
      <section
        aria-labelledby="submission-tab-submitted"
        id="submission-panel-submitted"
        role="tabpanel"
        tabIndex={0}
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-700">
              {t("submissions.submittedEyebrow")}
            </p>
            <h2
              className="mt-1 text-xl font-bold text-slate-900"
              id="submitted-submissions-title"
            >
              {t("submissions.submittedTitle")}
            </h2>
          </div>
          {submittedState.kind === "ready" &&
            submittedState.submissions.length > 0 && (
              <button
                className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-teal-800 outline-none transition hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-500"
                onClick={refreshSubmittedSubmissions}
                type="button"
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                {t("submissions.refresh")}
              </button>
            )}
        </div>

        {submittedState.kind === "loading" ? (
          <div className="flex min-h-32 items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white text-sm text-slate-600">
            <LoaderCircle
              aria-hidden="true"
              className="size-5 animate-spin text-teal-700"
            />
            {t("submissions.loadingSubmitted")}
          </div>
        ) : submittedState.kind === "error" ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
            <div className="flex items-start gap-3">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-rose-700"
              />
              <div>
                <p className="font-semibold text-rose-900">
                  {t("submissions.submittedLoadTitle")}
                </p>
                <p className="mt-1 text-sm leading-6 text-rose-800">
                  {submittedState.message}
                </p>
              </div>
            </div>
            <button
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-800 px-4 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
              onClick={refreshSubmittedSubmissions}
              type="button"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              {t("common.retry")}
            </button>
          </div>
        ) : submittedState.submissions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
            <FileCheck2
              aria-hidden="true"
              className="mx-auto size-8 text-slate-400"
            />
            <p className="mt-3 font-semibold text-slate-800">
              {t("submissions.emptySubmittedTitle")}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {t("submissions.emptySubmittedDescription")}
            </p>
          </div>
        ) : (
          <>
          <div aria-label={t("submissions.submittedFiltersLabel")} className="mb-5 flex flex-wrap gap-2" role="group">
            <button aria-pressed={submittedFilter === "sent"} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${submittedFilter === "sent" ? "bg-teal-800 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`} onClick={() => setSubmittedFilter("sent")} type="button">{t("submissions.sentFilter")}<span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${submittedFilter === "sent" ? "bg-white text-teal-900" : "bg-teal-100 text-teal-900"}`}>{submittedState.submissions.filter((item) => !isReturnedSubmission(item)).length}</span></button>
            <button aria-pressed={submittedFilter === "returned"} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${submittedFilter === "returned" ? "bg-teal-800 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`} onClick={() => setSubmittedFilter("returned")} type="button">{t("submissions.returnedFilter")}<span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${submittedFilter === "returned" ? "bg-white text-teal-900" : "bg-teal-100 text-teal-900"}`}>{submittedState.submissions.filter(isReturnedSubmission).length}</span></button>
          </div>
          <p className="-mt-3 mb-5 text-sm leading-6 text-slate-600">{t(submittedFilter === "returned" ? "submissions.returnedFilterDescription" : "submissions.sentFilterDescription")}</p>
          {submittedState.submissions.filter((item) => submittedFilter === "returned" ? isReturnedSubmission(item) : !isReturnedSubmission(item)).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-sm text-slate-600">
              {t(submittedFilter === "returned" ? "submissions.emptyReturned" : "submissions.emptySent")}
            </div>
          ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {submittedState.submissions.filter((item) => submittedFilter === "returned" ? isReturnedSubmission(item) : !isReturnedSubmission(item)).map((submission) => {
              const templateName =
                state.kind === "ready"
                  ? state.templates.find(
                      (template) => template.key === submission.template_key,
                    )?.name
                  : undefined;

              return (
                <div id={`submission-alert-${submission.id}`} key={submission.id}>
                <SubmissionTrackingCard
                  key={submission.id}
                  onOpenReturnReview={(selected) => void openReturnReview(selected)}
                  onProcessChanged={() => {
                    refreshDrafts();
                    refreshSubmittedSubmissions();
                  }}
                  submission={submission}
                  templateName={templateName ?? submission.template_key}
                />
                </div>
              );
            })}
          </div>
          )}
          </>
        )}
      </section>
      )}

      {activeTab === "templates" && (
      <section
        aria-labelledby="submission-tab-templates"
        id="submission-panel-templates"
        role="tabpanel"
        tabIndex={0}
      >
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-700">
          {t("submissions.newEyebrow")}
        </p>
        <h2 className="mt-1 text-xl font-bold text-slate-900" data-tour="submission-types" id="new-submission-title">
          {t("submissions.newTitle")}
        </h2>

      <div className="mb-6 mt-3 w-full">
        <p className="text-sm leading-6 text-slate-600">
          {t("submissions.newDescription")}
        </p>
      </div>

      {state.kind === "loading" ? (
        <SubmissionCatalogMessage
          description={t("submissions.loadingTemplatesDescription")}
          title={t("submissions.loadingTemplatesTitle")}
        />
      ) : state.kind === "error" ? (
        <SubmissionCatalogMessage
          actionLabel={t("common.retry")}
          description={state.message}
          onAction={refreshTemplates}
          title={t("submissions.templatesLoadTitle")}
        />
      ) : state.templates.length === 0 ? (
        <SubmissionCatalogMessage
          description={t("submissions.emptyTemplatesDescription")}
          title={t("submissions.emptyTemplatesTitle")}
        />
      ) : (
        <section
          aria-label={t("submissions.templatesLabel")}
          className="grid content-start gap-4 pb-8 md:grid-cols-2 xl:grid-cols-3"
          data-tour="submission-template-list"
        >
          {state.templates.map((template) => (
            <SubmissionTemplateCard
              isCreating={creatingTemplateKey === template.key}
              isCreationLocked={creatingTemplateKey !== null || openingDraftId !== null}
              key={template.id}
              onSelect={(selectedTemplate) => void selectTemplate(selectedTemplate)}
              template={template}
            />
          ))}
        </section>
      )}
      </section>
      )}

      {dialog.kind !== "closed" && (
        <SubmissionFormDialog
          key={`${dialog.process.id}-${dialog.kind}-${dialog.kind === "ready" ? `${dialog.form.is_submitted}-${dialog.returnReview?.run_number ?? "none"}-${Boolean(dialog.process.awaiting_correction)}` : dialog.intent}`}
          onClose={() => setDialog({ kind: "closed" })}
          onRetry={() => void loadForm(dialog.template, dialog.process, dialog.intent)}
          onReturnResolved={() => {
            const returnedDraft = {
              ...dialog.process,
              has_been_submitted: true,
              awaiting_correction: true,
              returned_by_bracvam: true,
            };
            setSubmittedState((current) => current.kind === "ready" ? { kind: "ready", submissions: current.submissions.filter((item) => item.id !== dialog.process.id) } : current);
            setDraftsState((current) => current.kind === "ready" && !current.drafts.some((item) => item.id === dialog.process.id) ? { kind: "ready", drafts: [returnedDraft, ...current.drafts] } : current);
            refreshDrafts();
            refreshSubmittedSubmissions();
          }}
          onSaved={(context) => {
            if (context === "response") return;
            setDialog({ kind: "closed" });
            setActiveTab("drafts");
            refreshDrafts();
            refreshSubmittedSubmissions();
          }}
          onSubmitted={(submittedProcess) => {
            setDraftsState((current) =>
              current.kind === "ready"
                ? {
                    kind: "ready",
                    drafts: current.drafts.filter(
                      (draft) => draft.id !== submittedProcess.id,
                    ),
                  }
                : current,
            );
            setSubmittedState((current) =>
              current.kind === "ready" &&
              !current.submissions.some(
                (submission) => submission.id === submittedProcess.id,
              )
                ? {
                    kind: "ready",
                    submissions: [submittedProcess, ...current.submissions],
                  }
                : current,
            );
            setDialog({ kind: "closed" });
            setActiveTab("submitted");
            refreshDrafts();
            refreshSubmittedSubmissions();
          }}
          state={dialog}
        />
      )}

      {draftDeletion.kind !== "closed" && (
        <SubmissionDraftDeletionDialog
          onClose={() => {
            if (draftDeletion.kind !== "deleting") {
              setDraftDeletion({ kind: "closed" });
            }
          }}
          onConfirm={() => void deleteDraft()}
          state={draftDeletion}
        />
      )}
    </div>
  );
}

function SubmissionTemplateCard({
  template,
  isCreating,
  isCreationLocked,
  onSelect,
}: SubmissionTemplateCardProps) {
  const { t } = useTranslation();

  return (
    <article className="flex min-h-64 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-300/30 transition hover:border-teal-300 hover:shadow-md">
      <div className="grid size-11 place-items-center rounded-xl bg-teal-600/10 text-teal-800 ring-1 ring-inset ring-teal-700/15">
        <FilePenLine aria-hidden="true" className="size-5" />
      </div>
      <p className="mt-5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-teal-700">
        {template.key}
      </p>
      <h2 className="mt-2 text-lg font-bold text-slate-900">{template.name}</h2>
      <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">
        {template.description || t("submissions.noTemplateDescription")}
      </p>
      <button
        className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white outline-none transition hover:bg-teal-800 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:bg-slate-400"
        disabled={isCreationLocked}
        onClick={() => onSelect(template)}
        type="button"
      >
        {isCreating ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <FilePlus2 aria-hidden="true" className="size-4" />
        )}
        {isCreating ? t("submissions.creatingDraft") : t("submissions.startSubmission")}
      </button>
    </article>
  );
}

function SubmissionDraftCard({
  draft,
  templateName,
  isOpening,
  isOpeningLocked,
  onOpen,
  onDelete,
}: SubmissionDraftCardProps) {
  const { t } = useTranslation();
  const [evaluation, setEvaluation] = useState<import("@/types/Submissao").SubmissionPreEvaluation | null>(null);
  const [directReviewOpen, setDirectReviewOpen] = useState(false);
  const isCorrection = draft.has_been_submitted === true;
  const wasReturnedByBracvam = draft.awaiting_correction === true;
  const canDelete = !isCorrection && (draft.available_actions?.includes("DELETE") ?? false);

  useEffect(() => {
    let active = true;
    void requestPreEvaluation(draft.id).then((result) => {
      if (active) setEvaluation(result);
    });
    return () => { active = false; };
  }, [draft.id]);

  return (
    <article className="flex min-h-52 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-300/30">
      <div className="flex items-start justify-between gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800">
          <FileClock aria-hidden="true" className="size-5" />
        </div>
        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-800">
          {t(
            wasReturnedByBracvam
              ? "submissions.returnedStatus"
              : isCorrection
                ? "submissions.correctionStatus"
                : "submissions.draftStatus",
          )}
        </span>
      </div>
      <p className="mt-4 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-teal-700">
        {draft.code}
      </p>
      <h3 className="mt-1 text-base font-bold text-slate-900">{draft.title}</h3>
      <p className="mt-1 flex-1 text-sm leading-6 text-slate-600">{templateName}</p>
      {evaluation?.consolidated_result === "negative" && (
        <SubmissionPreEvaluationPanel compact evaluation={evaluation} />
      )}
      {wasReturnedByBracvam && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
          <FilePenLine
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-amber-800"
          />
          <p className="text-xs font-semibold leading-5">
            {t("submissionTracking.returnReviewAvailable")}
          </p>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-800 outline-none transition hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:border-slate-300 disabled:text-slate-400"
          disabled={isOpeningLocked}
          onClick={() => onOpen(draft)}
          type="button"
        >
          {isOpening ? (
            <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
          ) : (
            <FilePenLine aria-hidden="true" className="size-3.5" />
          )}
          {isOpening
            ? t("submissions.opening")
            : t(
                wasReturnedByBracvam
                  ? "submissionTracking.openReturnReview"
                  : "submissions.resumeEditing",
              )}
        </button>
        {!isCorrection && evaluation?.consolidated_result === "negative" && !evaluation.direct_review_request && (
          <button className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 outline-none hover:bg-violet-50 focus-visible:ring-2 focus-visible:ring-violet-500" disabled={isOpeningLocked} onClick={() => setDirectReviewOpen(true)} type="button">{t("submissions.requestHumanReview")}</button>
        )}
        {canDelete && <button
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-800 outline-none transition hover:bg-rose-50 focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:border-slate-300 disabled:text-slate-400"
          disabled={isOpeningLocked}
          onClick={() => onDelete(draft)}
          type="button"
        >
          <Trash2 aria-hidden="true" className="size-3.5" />
          {t("submissions.deleteDraft")}
        </button>}
      </div>
      <DirectReviewDialog isOpen={directReviewOpen} onClose={() => setDirectReviewOpen(false)} onConfirmed={() => window.location.reload()} process={draft} />
    </article>
  );
}

function SubmissionDraftDeletionDialog({
  state,
  onClose,
  onConfirm,
}: SubmissionDraftDeletionDialogProps) {
  const { t } = useTranslation();
  const isDeleting = state.kind === "deleting";

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isDeleting) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isDeleting, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"
      role="presentation"
    >
      <div
        aria-describedby="delete-draft-description"
        aria-labelledby="delete-draft-title"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
        role="dialog"
      >
        <div className="grid size-11 place-items-center rounded-xl bg-rose-100 text-rose-800">
          <Trash2 aria-hidden="true" className="size-5" />
        </div>
        <h2
          className="mt-4 text-xl font-bold text-slate-900"
          id="delete-draft-title"
        >
          {t("submissions.deleteDraftTitle")}
        </h2>
        <p
          className="mt-2 text-sm leading-6 text-slate-600"
          id="delete-draft-description"
        >
          {t("submissions.deleteDraftDescription", {
            code: state.draft.code,
            title: state.draft.title,
          })}
        </p>

        {state.kind === "error" && (
          <div
            className="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            role="alert"
          >
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>{state.message}</span>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-60"
            disabled={isDeleting}
            onClick={onClose}
            type="button"
          >
            {t("common.cancel")}
          </button>
          <button
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-700 px-4 text-sm font-bold text-white outline-none transition hover:bg-rose-800 focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:bg-slate-400"
            disabled={isDeleting}
            onClick={onConfirm}
            type="button"
          >
            {isDeleting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Trash2 aria-hidden="true" className="size-4" />
            )}
            {isDeleting
              ? t("submissions.deletingDraft")
              : t("submissions.confirmDeleteDraft")}
          </button>
        </div>
      </div>
    </div>
  );
}

function SubmissionFormDialog({
  state,
  onClose,
  onRetry,
  onSaved,
  onSubmitted,
  onReturnResolved,
}: SubmissionFormDialogProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<SubmissionForm | null>(() =>
    state.kind === "ready" ? state.form : null,
  );
  const [returnReview] = useState<SubmissionReturnReview | null>(() =>
    state.kind === "ready" ? state.returnReview ?? null : null,
  );
  const [inputs, setInputs] = useState<SubmissionFieldInputs>(() =>
    state.kind === "ready" ? buildDynamicFormInputs(state.form) : {},
  );
  const [operation, setOperation] = useState<SubmissionFormOperation>("idle");
  const [savedCorrectionFieldKeys, setSavedCorrectionFieldKeys] = useState(
    () =>
      state.kind === "ready"
        ? getPersistedCorrectionFieldKeys(state.form)
        : new Set<string>(),
  );
  const [activeSectionIndex, setActiveSectionIndex] = useState(() =>
    state.kind === "ready"
      ? getFirstReviewedSectionIndex(
          state.form,
          t("submissions.generalSection"),
        )
      : 0,
  );
  const operationRef = useRef<SubmissionFormOperation>("idle");
  const defaultSection = t("submissions.generalSection");
  const sections = form
    ? getSubmissionFormSections(form.fields, defaultSection)
    : [];
  const visibleSectionIndex = Math.min(
    activeSectionIndex,
    Math.max(sections.length - 1, 0),
  );
  const hasCorrectionContext = Boolean(
    state.kind === "ready" &&
      (state.process.awaiting_correction ||
        state.returnReview ||
        state.form.fields.some((field) => isActionableSubmissionCorrection(state.form, field))),
  );

  function updateField(fieldKey: string, value: string | boolean) {
    setInputs((current) => ({ ...current, [fieldKey]: value }));
  }

  async function saveCorrectionField(fieldKey: string) {
    if (
      !form ||
      form.is_submitted ||
      operationRef.current !== "idle" ||
      !isSubmissionCorrectionFieldChanged(form, inputs, fieldKey)
    ) {
      return;
    }

    operationRef.current = "saving";
    setOperation("saving");

    try {
      const response = await fetch(`/api/submissions/${state.process.id}/form`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: buildDynamicFormValues(form.fields, inputs, false),
          title: getSubmissionTitle(form.fields, inputs, state.process.title),
        }),
      });
      const payload = (await response.json().catch(() => null)) as unknown;
      if (!response.ok || !isSaveResult(payload)) {
        toast.error(getApiMessage(payload, t("submissions.saveFailed"), t));
        return;
      }

      setSavedCorrectionFieldKeys((current) => {
        const next = new Set(current);
        next.add(fieldKey);
        return next;
      });
      updateCorrectionCompletedFieldKeys(state.process.id, fieldKey, true);
      toast.success(t("submissions.correctionResponseSaved"));
      onSaved("response");
    } catch {
      toast.error(t("submissions.connectionFailed"));
    } finally {
      operationRef.current = "idle";
      setOperation("idle");
    }
  }

  function editCorrectionField(fieldKey: string) {
    setSavedCorrectionFieldKeys((current) => {
      const next = new Set(current);
      next.delete(fieldKey);
      return next;
    });
    updateCorrectionCompletedFieldKeys(state.process.id, fieldKey, false);
  }

  async function saveDraft() {
    if (
      state.kind !== "ready" ||
      !form ||
      form.is_submitted ||
      operationRef.current !== "idle"
    ) {
      return;
    }

    const isCorrectionMode = form.fields.some((field) => isActionableSubmissionCorrection(form, field));

    operationRef.current = "saving";
    setOperation("saving");

    try {
      const response = await fetch(`/api/submissions/${state.process.id}/form`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: buildDynamicFormValues(form.fields, inputs, false),
          title: getSubmissionTitle(form.fields, inputs, state.process.title),
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | SaveSubmissionDraftResult
        | ApiMessage
        | null;

      if (!response.ok || !isSaveResult(payload)) {
        toast.error(getApiMessage(payload, t("submissions.saveFailed"), t));
        return;
      }

      toast.success(
        t(
          isCorrectionMode
            ? "submissions.correctionDraftSaved"
            : "submissions.saved",
        ),
      );
      onSaved("draft");
    } catch {
      toast.error(t("submissions.connectionFailed"));
    } finally {
      operationRef.current = "idle";
      setOperation("idle");
    }
  }

  async function submitForAnalysis() {
    if (
      state.kind !== "ready" ||
      !form ||
      form.is_submitted ||
      operationRef.current !== "idle"
    ) {
      return;
    }

    const isCorrectionMode = form.fields.some((field) => isActionableSubmissionCorrection(form, field));
    const unsavedCorrectionField = isCorrectionMode
      ? form.fields.find(
          (field) =>
            isActionableSubmissionCorrection(form, field) &&
            !savedCorrectionFieldKeys.has(field.field_key),
        )
      : undefined;
    const pendingCorrectionField = isCorrectionMode
      ? getPendingSubmissionCorrectionField(form, inputs)
      : undefined;
    const incompleteCorrectionField =
      unsavedCorrectionField ?? pendingCorrectionField;
    if (incompleteCorrectionField) {
      toast.error(t("submissions.correctionsIncomplete"));
      const pendingSectionIndex = sections.indexOf(
        getSubmissionFieldSection(incompleteCorrectionField, defaultSection),
      );
      if (pendingSectionIndex >= 0) setActiveSectionIndex(pendingSectionIndex);
      requestAnimationFrame(() => {
        document
          .getElementById(`dynamic-form-field-${incompleteCorrectionField.field_key}`)
          ?.focus();
      });
      return;
    }

    const validation = validateDynamicFormValues(form.fields, inputs, t);
    if (!validation.valid) {
      toast.error(validation.message);
      const invalidField = form.fields.find(
        (field) => field.field_key === validation.fieldKey,
      );
      const invalidSectionIndex = invalidField
        ? sections.indexOf(getSubmissionFieldSection(invalidField, defaultSection))
        : -1;

      if (invalidSectionIndex >= 0) {
        setActiveSectionIndex(invalidSectionIndex);
      }
      requestAnimationFrame(() => {
        document
          .getElementById(`dynamic-form-field-${validation.fieldKey}`)
          ?.focus();
      });
      return;
    }

    operationRef.current = "submitting";
    setOperation("submitting");

    try {
      const response = await fetch(`/api/submissions/${state.process.id}/form`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: buildDynamicFormValues(form.fields, inputs, true),
        }),
      });
      const payload = (await response.json().catch(() => null)) as unknown;

      if (!response.ok || !isSubmitResult(payload)) {
        toast.error(
          getApiMessage(payload, t("submissions.submitFailed"), t),
        );
        return;
      }

      toast.success(
        t(isCorrectionMode ? "submissions.resubmitted" : "submissions.submitted"),
      );
      window.dispatchEvent(new Event("pivma:session-refresh"));
      clearCorrectionReviewSnapshot(state.process.id);
      onSubmitted(state.process);
    } catch {
      toast.error(t("submissions.connectionFailed"));
    } finally {
      operationRef.current = "idle";
      setOperation("idle");
    }
  }

  async function respondToReturn() {
    if (state.kind !== "ready" || !form || !returnReview || operationRef.current !== "idle") return;

    operationRef.current = "responding";
    setOperation("responding");
    try {
      const response = await fetch(`/api/submissions/${state.process.id}/return-review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice: "REVISE", justification: null }),
      });
      const payload = await response.json().catch(() => null) as unknown;
      if (
        !response.ok ||
        !isReturnReviewResult(payload) ||
        payload.choice !== "REVISE"
      ) {
        toast.error(getApiMessage(payload, t("submissions.returnReviewResponseFailed"), t));
        return;
      }
      const correctionSnapshot: SubmissionCorrectionReviewSnapshot = {
        reviews: form.reviews,
        baseline_values: form.values,
        completed_field_keys: [],
        return_review: returnReview,
      };
      writeCorrectionReviewSnapshot(state.process.id, correctionSnapshot);
      setForm({
        ...form,
        is_submitted: false,
        correction_baseline_values: form.values,
        correction_completed_field_keys: [],
      });
      toast.success(t("submissions.returnRevisionOpened"));
      onReturnResolved();
    } catch {
      toast.error(t("submissions.connectionFailed"));
    } finally {
      operationRef.current = "idle";
      setOperation("idle");
    }
  }

  return (
    <div
      aria-labelledby="submission-form-title"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-3 backdrop-blur-sm motion-safe:animate-[backdrop-enter_180ms_ease-out] sm:p-6"
      role="dialog"
    >
      <div className={`flex flex-col overflow-hidden rounded-3xl border border-white/70 bg-white shadow-[0_24px_80px_-20px_rgba(15,23,42,0.55)] motion-safe:animate-[dialog-enter_240ms_cubic-bezier(0.16,1,0.3,1)] ${hasCorrectionContext ? "h-[92dvh] w-[85vw] max-w-none" : "max-h-[94dvh] w-full max-w-3xl"}`}>
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold uppercase tracking-wide text-teal-700">
              {state.process.code} · {t(hasCorrectionContext ? "submissions.returnReviewLabel" : "submissions.draftLabel")}
            </p>
            <h2
              className="mt-1 truncate text-xl font-bold text-slate-900"
              id="submission-form-title"
            >
              {state.process.title}
            </h2>
            <p className="mt-1 truncate text-sm text-slate-600">
              {state.template.name}
            </p>
          </div>
          <button
            aria-label={t("submissions.closeForm")}
            autoFocus
            className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-500 outline-none transition hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-teal-500"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        {state.kind === "error" ? (
          <div className="overflow-y-auto p-6">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-5">
              <AlertCircle aria-hidden="true" className="size-6 text-rose-700" />
              <p className="mt-3 text-sm leading-6 text-rose-800">{state.message}</p>
              <p className="mt-2 text-xs leading-5 text-rose-700">
                {t("submissions.existingStructure", { code: state.process.code })}
              </p>
              <button
                className="mt-4 rounded-lg bg-rose-800 px-4 py-2 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
                onClick={onRetry}
                type="button"
              >
                {t("submissions.retryForm")}
              </button>
            </div>
          </div>
        ) : form ? (
          <SubmissionDialogContent
            activeSectionIndex={visibleSectionIndex}
            awaitingCorrection={Boolean(state.process.awaiting_correction)}
            canSubmit
            form={form}
            inputs={inputs}
            operation={operation}
            returnReview={returnReview}
            processId={state.process.id}
            onFieldChange={updateField}
            onSectionChange={setActiveSectionIndex}
            onSave={() => void saveDraft()}
            onSubmit={() => void submitForAnalysis()}
            onReturnResponse={() => void respondToReturn()}
            onSaveCorrection={saveCorrectionField}
            onEditCorrection={editCorrectionField}
            savedCorrectionFieldKeys={savedCorrectionFieldKeys}
          />
        ) : null}
      </div>
    </div>
  );
}

function SubmissionDialogContent({
  activeSectionIndex,
  awaitingCorrection,
  canSubmit,
  processId,
  form,
  inputs,
  operation,
  returnReview,
  savedCorrectionFieldKeys,
  onFieldChange,
  onSectionChange,
  onSave,
  onSubmit,
  onReturnResponse,
  onSaveCorrection,
  onEditCorrection,
}: SubmissionDialogContentProps) {
  const { t, i18n } = useTranslation();
  const orderedFields = form.fields
    .sort((first, second) => first.order_index - second.order_index);
  const defaultSection = t("submissions.generalSection");
  const sections = getSubmissionFormSections(orderedFields, defaultSection);
  const hasSectionTabs = sections.length > 1;
  const awaitingReturnResponse = Boolean(returnReview && form.is_submitted);
  const hasCorrectionFields = form.fields.some((field) => isActionableSubmissionCorrection(form, field));
  const isCorrectionMode = hasCorrectionFields && (Boolean(returnReview) || !form.is_submitted);
  const hasCorrectionContext = Boolean(
    awaitingCorrection || returnReview || isCorrectionMode,
  );
  const pendingCorrectionField = isCorrectionMode
    ? getPendingSubmissionCorrectionField(form, inputs)
    : undefined;
  const correctionFormIsValid = isCorrectionMode
    ? validateDynamicFormValues(form.fields, inputs, t).valid
    : true;
  const submissionFormIsValid = validateDynamicFormValues(form.fields, inputs, t).valid;
  const correctionFields = orderedFields.filter((field) =>
    isActionableSubmissionCorrection(form, field),
  );
  const pendingCorrectionFields = correctionFields.filter(
    (field) => !savedCorrectionFieldKeys.has(field.field_key),
  );
  const pendingCorrectionCount = pendingCorrectionFields.length;
  const listedCorrectionFields = form.is_submitted
    ? correctionFields
    : pendingCorrectionFields;
  const canResubmit =
    isCorrectionMode &&
    correctionFields.length > 0 &&
    pendingCorrectionCount === 0 &&
    !pendingCorrectionField &&
    correctionFormIsValid;

  function focusCorrectionField(fieldKey: string) {
    const field = orderedFields.find(
      (candidate) => candidate.field_key === fieldKey,
    );
    if (!field) return;
    const sectionIndex = sections.indexOf(
      getSubmissionFieldSection(field, defaultSection),
    );
    if (sectionIndex >= 0) onSectionChange(sectionIndex);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document
          .getElementById(`dynamic-form-field-${fieldKey}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
        document.getElementById(`dynamic-form-field-${fieldKey}`)?.focus({
          preventScroll: true,
        });
      });
    });
  }

  function handleSectionTabKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    sectionIndex: number,
  ) {
    let nextSectionIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextSectionIndex = (sectionIndex + 1) % sections.length;
    } else if (event.key === "ArrowLeft") {
      nextSectionIndex = (sectionIndex - 1 + sections.length) % sections.length;
    } else if (event.key === "Home") {
      nextSectionIndex = 0;
    } else if (event.key === "End") {
      nextSectionIndex = sections.length - 1;
    }

    if (nextSectionIndex === null) {
      return;
    }

    event.preventDefault();
    onSectionChange(nextSectionIndex);
    requestAnimationFrame(() => {
      document
        .getElementById(`submission-form-section-tab-${nextSectionIndex}`)
        ?.focus();
    });
  }

  return (
    <>
      <div className={hasCorrectionContext ? "grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-1 xl:grid-cols-[26rem_minmax(0,1fr)]" : "flex min-h-0 flex-1 flex-col"}>
        {hasCorrectionContext && (
          <aside className="max-h-[40dvh] overflow-y-auto border-b border-amber-200 bg-amber-50/50 p-4 sm:p-5 lg:max-h-none lg:border-b-0 lg:border-r lg:p-6">
          <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950" aria-labelledby="return-review-summary-title">
            <div className="flex items-start gap-3">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-amber-800" />
              <div className="min-w-0">
                <h3 className="text-sm font-bold" id="return-review-summary-title">{t(awaitingReturnResponse ? "submissions.returnReviewTitle" : "submissions.correctionModeTitle")}</h3>
                <p className="mt-1 text-sm leading-6">{awaitingReturnResponse ? t("submissions.returnReviewDescription") : t("submissions.correctionModeDescription")}</p>
                {isCorrectionMode && <p className="mt-3 w-fit rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950">{t("submissions.correctionsRemaining", { count: pendingCorrectionCount })}</p>}
                {returnReview?.triage_decision?.justification && <div className="mt-3 rounded-lg border border-amber-200 bg-white/75 p-3"><p className="text-xs font-bold uppercase tracking-wide text-amber-800">{t("submissions.bracvamJustification")}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-800">{returnReview.triage_decision.justification}</p></div>}
                {correctionFields.length > 0 ? <div className="mt-3"><p className="text-xs font-bold uppercase tracking-wide text-amber-800">{t("submissions.bracvamPoints")}</p>{listedCorrectionFields.length > 0 ? <ul className="mt-2 grid gap-2">{listedCorrectionFields.map((field) => { const review = form.reviews[field.field_key]; return <li key={field.field_key}><button aria-label={t("submissions.goToReviewedField", { field: field.label })} className="w-full rounded-lg border border-amber-300 bg-white/80 px-3 py-2 text-left outline-none transition hover:bg-amber-100 focus-visible:ring-2 focus-visible:ring-amber-600" onClick={() => focusCorrectionField(field.field_key)} type="button"><span className="block text-xs font-bold text-slate-900">{field.label}</span><span className="mt-1 block text-xs font-semibold text-amber-900">{t(`submissions.reviewStatuses.${review?.status}`, { defaultValue: review?.status })}</span>{review?.comments && <span className="mt-1 block text-xs leading-5 text-slate-700">{review.comments}</span>}</button></li>; })}</ul> : <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold leading-5 text-emerald-800" role="status">{t("submissions.allCorrectionPointsAnswered")}</p>}</div> : awaitingCorrection || returnReview?.source === "TRIAGE" ? <p className="mt-3 rounded-lg border border-amber-300 bg-white/80 p-3 text-xs leading-5 text-amber-950" role="alert">{t("submissions.noFieldReviewDetails")}</p> : null}
                {returnReview && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-amber-900">
                  <span>{t("submissions.returnOpenedAt", { date: formatSubmissionDate(returnReview.opened_at, i18n.resolvedLanguage) })}</span>
                  {returnReview.due_date && <span>{t("submissions.returnDueDate", { date: formatSubmissionDate(returnReview.due_date, i18n.resolvedLanguage) })}</span>}
                </div>}
              </div>
            </div>
            {returnReview && awaitingReturnResponse && <div className="mt-4 border-t border-amber-200 pt-4"><button className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-amber-800 px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={operation !== "idle"} onClick={onReturnResponse} type="button">{operation !== "idle" && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{operation !== "idle" ? t("submissions.respondingToReturn") : t("submissions.startCorrection")}</button></div>}
          </section>
          </aside>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {form.is_submitted && !returnReview && (
          <div className="mx-5 mt-5 flex shrink-0 items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900 sm:mx-6">
            <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            {t("submissions.alreadySubmitted")}
          </div>
        )}

        {hasSectionTabs && (
          <div
            aria-label={t("submissions.formSectionsLabel")}
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-5 pt-3 sm:px-6"
            role="tablist"
          >
            {sections.map((section, sectionIndex) => {
              const isActive = sectionIndex === activeSectionIndex;
              const sectionCorrectionCount = orderedFields.filter(
                (field) =>
                  getSubmissionFieldSection(field, defaultSection) === section &&
                  isActionableSubmissionCorrection(form, field),
              ).length;
              const reviewedCount = orderedFields.filter(
                (field) =>
                  getSubmissionFieldSection(field, defaultSection) === section &&
                  isActionableSubmissionCorrection(form, field) &&
                  !savedCorrectionFieldKeys.has(field.field_key),
              ).length;

              return (
                <button
                  title={section}
                  aria-controls={`submission-form-section-panel-${sectionIndex}`}
                  aria-selected={isActive}
                  className={`min-h-11 shrink-0 whitespace-nowrap rounded-t-xl border border-b-0 px-4 py-2 text-sm font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 ${
                    isActive
                      ? "border-slate-200 bg-white text-teal-800"
                      : "border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                  id={`submission-form-section-tab-${sectionIndex}`}
                  key={section}
                  onClick={() => onSectionChange(sectionIndex)}
                  onKeyDown={(event) =>
                    handleSectionTabKeyDown(event, sectionIndex)
                  }
                  role="tab"
                  tabIndex={isActive ? 0 : -1}
                  type="button"
                >
                  {section}{sectionCorrectionCount > 0 && <span className="ml-2 rounded-full bg-amber-200 px-2 py-0.5 text-[0.65rem] text-amber-950" aria-label={t("submissions.reviewedFieldsCount", { count: reviewedCount })}>{reviewedCount}</span>}
                </button>
              );
            })}
          </div>
        )}

        <form
          className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6"
          onSubmit={(event) => event.preventDefault()}
        >
          {sections.map((section, sectionIndex) => (
            <div
              aria-labelledby={hasSectionTabs ? `submission-form-section-tab-${sectionIndex}` : undefined}
              hidden={hasSectionTabs && sectionIndex !== activeSectionIndex}
              id={hasSectionTabs ? `submission-form-section-panel-${sectionIndex}` : undefined}
              key={section}
              role={hasSectionTabs ? "tabpanel" : undefined}
            >
              <fieldset className="grid gap-5 rounded-2xl border border-slate-200 p-4 sm:p-5">
                <legend className={hasSectionTabs ? "sr-only" : "px-2 text-sm font-bold uppercase tracking-wide text-teal-800"}>
                  {section}
                </legend>
                {orderedFields
                  .filter(
                    (field) =>
                      getSubmissionFieldSection(field, defaultSection) === section,
                  )
                  .map((field) => {
                    const review = form.reviews[field.field_key];
                    const isCorrectionField = isActionableSubmissionCorrection(form, field);
                    const isLockedDuringCorrection = Boolean(
                      isCorrectionMode && !isCorrectionField,
                    );
                    const isSavedCorrection =
                      isCorrectionField &&
                      savedCorrectionFieldKeys.has(field.field_key);
                    const correctionChanged = isCorrectionField
                      ? isSubmissionCorrectionFieldChanged(
                          form,
                          inputs,
                          field.field_key,
                        )
                      : false;

                    return <div className={isCorrectionField ? "rounded-xl border-2 border-amber-400 bg-amber-50/60 p-4" : undefined} key={field.field_key}>
                      {review && (field.is_required || isCorrectionField || review.status === "APPROVED") && <div className="mb-4 border-b border-amber-200 pb-3"><p className="text-xs font-bold uppercase tracking-wide text-amber-900">{t("submissions.fieldReviewed", { status: t(`submissions.reviewStatuses.${review.status}`, { defaultValue: review.status }) })}</p>{review.comments && <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-amber-950">{review.comments}</p>}</div>}
                      {isLockedDuringCorrection && <div className="mb-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600"><LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" />{t("submissions.fieldLockedDuringCorrection")}</div>}
                      <DynamicFormFieldControl
                        disabled={isSavedCorrection || form.is_submitted || operation !== "idle" || isLockedDuringCorrection}
                        field={field}
                        onChange={(value) => onFieldChange(field.field_key, value)}
                        processId={processId}
                        value={inputs[field.field_key]}
                      />
                      {isCorrectionField && <div className="mt-4 flex flex-wrap items-center gap-2"><button title={t("submissions.saveCorrectionTooltip")} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-amber-800 px-3 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={operation !== "idle" || isSavedCorrection || !correctionChanged} onClick={() => onSaveCorrection(field.field_key)} type="button"><Check aria-hidden="true" className="size-4" />{t("submissions.saveCorrection")}</button><button title={t("submissions.editCorrectionTooltip")} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-amber-700 bg-white px-3 text-xs font-bold text-amber-900 disabled:cursor-not-allowed disabled:opacity-50" disabled={operation !== "idle" || !isSavedCorrection} onClick={() => onEditCorrection(field.field_key)} type="button"><FilePenLine aria-hidden="true" className="size-4" />{t("submissions.editCorrection")}</button>{isSavedCorrection && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">{t("submissions.correctionSaved")}</span>}</div>}
                    </div>;
                  })}
              </fieldset>
            </div>
          ))}
        </form>
        </div>
      </div>

      <div className="shrink-0 px-5 pb-4 sm:px-6">
        <Link className="mb-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-teal-700 px-4 text-sm font-bold text-teal-800 hover:bg-teal-50" href={`/acompanhamento/${processId}`}>
          {t("processTracking.open")}
        </Link>
        <ProcessTimelinePanel processId={processId} />
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
        <p className="text-xs leading-5 text-slate-500">{t(hasCorrectionContext ? "submissions.correctionResubmitNotice" : "submissions.saveNotice")}</p>
        {!form.is_submitted && (
          <div className="flex flex-wrap justify-end gap-2">
            <button
              title={t(isCorrectionMode ? "submissions.saveCorrectionTooltip" : "submissions.saveDraftTooltip")}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-teal-700 bg-white px-4 py-2 text-sm font-semibold text-teal-800 outline-none transition hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
              disabled={operation !== "idle"}
              onClick={onSave}
              type="button"
            >
              {operation === "saving" ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Save aria-hidden="true" className="size-4" />
              )}
              {operation === "saving"
                ? t(isCorrectionMode ? "submissions.savingCorrectionDraft" : "submissions.saving")
                : t(isCorrectionMode ? "submissions.saveCorrectionDraft" : "submissions.saveDraft")}
            </button>
            {canSubmit && (
              <button
                title={t(
                  isCorrectionMode
                    ? "submissions.resubmitTooltip"
                    : submissionFormIsValid
                      ? "submissions.submitTooltip"
                      : "submissions.submitRequirementsTooltip",
                )}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white outline-none transition hover:bg-teal-800 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                disabled={
                  operation !== "idle" ||
                  (isCorrectionMode ? !canResubmit : !submissionFormIsValid)
                }
                onClick={onSubmit}
                type="button"
              >
                {operation === "submitting" ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <Send aria-hidden="true" className="size-4" />
                )}
                {operation === "submitting"
                  ? t(isCorrectionMode ? "submissions.resubmitting" : "submissions.submitting")
                  : t(isCorrectionMode ? "submissions.confirmAndResubmit" : "submissions.submit")}
              </button>
            )}
          </div>
        )}
      </footer>
    </>
  );
}

function getSubmissionFormSections(
  fields: DynamicFormField[],
  defaultSection: string,
) {
  return [
    ...new Set(
      fields
        .sort((first, second) => first.order_index - second.order_index)
        .map((field) => getSubmissionFieldSection(field, defaultSection)),
    ),
  ];
}

function getPersistedCorrectionFieldKeys(form: SubmissionForm) {
  return new Set(form.correction_completed_field_keys ?? []);
}

function getSubmissionFieldSection(
  field: DynamicFormField,
  defaultSection: string,
) {
  return field.section?.trim() || defaultSection;
}

function getFirstReviewedSectionIndex(form: SubmissionForm, defaultSection: string) {
  const sections = getSubmissionFormSections(form.fields, defaultSection);
  const reviewedField = form.fields.find(
    (field) =>
      !isSubmissionTitleField(field) &&
      isActionableSubmissionCorrection(form, field),
  );
  return reviewedField ? Math.max(sections.indexOf(getSubmissionFieldSection(reviewedField, defaultSection)), 0) : 0;
}

function applyProcessTitleToSubmissionForm(
  form: SubmissionForm,
  processTitle: string,
) {
  const titleField = form.fields.find(isSubmissionTitleField);
  if (!titleField) {
    return form;
  }

  return {
    ...form,
    values: {
      ...form.values,
      [titleField.field_key]: processTitle,
    },
  };
}

function getSubmissionTitle(
  fields: DynamicFormField[],
  inputs: SubmissionFieldInputs,
  fallback: string,
) {
  const titleField = fields.find(isSubmissionTitleField);
  const title = titleField ? inputs[titleField.field_key] : undefined;
  return typeof title === "string" && title.trim().length >= 3
    ? title.trim().slice(0, 255)
    : fallback;
}

function isSubmissionTitleField(field: DynamicFormField) {
  const fieldKey = normalizeSubmissionTitleIdentifier(field.field_key);
  const label = normalizeSubmissionTitleIdentifier(field.label);
  const knownKeys = new Set([
    "method_title",
    "proposal_title",
    "submission_title",
    "title",
    "title_of_method",
    "titulo",
    "titulo_da_proposta",
    "titulo_da_submissao",
    "titulo_metodo",
    "titulo_do_metodo",
    "nome_metodo",
    "nome_do_metodo",
  ]);
  const knownLabels = new Set([
    "method_title",
    "name_of_the_method",
    "proposal_title",
    "submission_title",
    "title",
    "title_of_the_method",
    "nome_do_metodo",
    "titulo",
    "titulo_da_proposta",
    "titulo_da_submissao",
    "titulo_do_metodo",
    "titulo_do_metodo_alternativo",
    "titulo_do_metodo_novo",
  ]);

  return knownKeys.has(fieldKey) || knownLabels.has(label);
}

function normalizeSubmissionTitleIdentifier(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function formatSubmissionDate(value: string, locale: string | undefined) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(date);
}

function SubmissionCatalogMessage({
  title,
  description,
  actionLabel,
  onAction,
}: SubmissionCatalogMessageProps) {
  return (
    <section className="grid flex-1 place-items-center py-12" aria-live="polite">
      <div className="max-w-lg rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <FilePenLine aria-hidden="true" className="mx-auto size-9 text-teal-700" />
        <h2 className="mt-4 text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
        {actionLabel && onAction && (
          <button
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white outline-none transition hover:bg-teal-800 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
            onClick={onAction}
            type="button"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            {actionLabel}
          </button>
        )}
      </div>
    </section>
  );
}

function buildFallbackTemplate(draft: ProcessInstance): SubmissionTemplate {
  return {
    id: draft.template_key,
    key: draft.template_key,
    name: draft.template_key,
    description: null,
    is_active: false,
  };
}

function isTemplateList(value: unknown): value is SubmissionTemplate[] {
  return Array.isArray(value) && value.every(isTemplate);
}

function isTemplate(value: unknown): value is SubmissionTemplate {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    typeof value.key === "string" &&
    typeof value.name === "string" &&
    (value.description === undefined ||
      value.description === null ||
      typeof value.description === "string") &&
    typeof value.is_active === "boolean"
  );
}

function isProcessInstance(value: unknown): value is ProcessInstance {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    typeof value.code === "string" &&
    typeof value.title === "string" &&
    typeof value.status === "string" &&
    typeof value.template_key === "string" &&
    typeof value.version_number === "number"
  );
}

function isReturnedSubmission(process: ProcessInstance) {
  return process.returned_by_bracvam === true || process.awaiting_correction === true;
}

function isSubmissionForm(value: unknown): value is SubmissionForm {
  if (!isRecord(value)) return false;

  return (
    typeof value.form_instance_id === "string" &&
    typeof value.template_key === "string" &&
    typeof value.is_submitted === "boolean" &&
    Array.isArray(value.fields) &&
    value.fields.every(isDynamicFormField) &&
    isRecord(value.values) &&
    isRecord(value.reviews) &&
    (value.correction_baseline_values === undefined ||
      isRecord(value.correction_baseline_values)) &&
    (value.correction_completed_field_keys === undefined ||
      (Array.isArray(value.correction_completed_field_keys) &&
        value.correction_completed_field_keys.every(
          (fieldKey) => typeof fieldKey === "string",
        )))
  );
}

function isDynamicFormField(value: unknown): value is DynamicFormField {
  if (!isRecord(value)) return false;

  return (
    typeof value.field_key === "string" &&
    typeof value.label === "string" &&
    typeof value.field_type === "string" &&
    typeof value.is_required === "boolean" &&
    typeof value.order_index === "number"
  );
}

function isSaveResult(value: unknown): value is SaveSubmissionDraftResult {
  return (
    isRecord(value) &&
    typeof value.message === "string" &&
    typeof value.form_instance_id === "string"
  );
}

function isSubmitResult(value: unknown): value is SubmitSubmissionResult {
  return (
    isRecord(value) &&
    typeof value.activity_key === "string" &&
    typeof value.run_number === "number" &&
    typeof value.status === "string" &&
    (value.artifact_id === undefined ||
      value.artifact_id === null ||
      typeof value.artifact_id === "string")
  );
}

function isReturnReview(value: unknown): value is SubmissionReturnReview {
  return isRecord(value) && typeof value.run_number === "number" && (value.source === "TRIAGE" || value.source === "AI_PRE_EVALUATION") && typeof value.opened_at === "string" && Array.isArray(value.available_choices) && value.available_choices.every(isReturnReviewChoice);
}

function isReturnReviewResult(value: unknown): value is SubmissionReturnReviewResult {
  return isRecord(value) && isReturnReviewChoice(value.choice) && typeof value.process_status === "string";
}

function isReturnReviewChoice(value: unknown): value is SubmissionReturnReviewChoice {
  return value === "REVISE" || value === "CONTEST_AI" || value === "WITHDRAW";
}

function getCorrectionReviewStorageKey(processId: string) {
  return `pivma:submission-correction:${processId}`;
}

function writeCorrectionReviewSnapshot(
  processId: string,
  snapshot: SubmissionCorrectionReviewSnapshot,
) {
  try {
    window.localStorage.setItem(
      getCorrectionReviewStorageKey(processId),
      JSON.stringify(snapshot),
    );
  } catch {
    // The in-memory form still preserves the reviews for the active dialog.
  }
}

function updateCorrectionCompletedFieldKeys(
  processId: string,
  fieldKey: string,
  completed: boolean,
) {
  const snapshot = readCorrectionReviewSnapshot(processId);
  if (!snapshot) return;
  const completedFieldKeys = new Set(snapshot.completed_field_keys);
  if (completed) {
    completedFieldKeys.add(fieldKey);
  } else {
    completedFieldKeys.delete(fieldKey);
  }
  writeCorrectionReviewSnapshot(processId, {
    ...snapshot,
    completed_field_keys: [...completedFieldKeys],
  });
}

function readCorrectionReviewSnapshot(
  processId: string,
): SubmissionCorrectionReviewSnapshot | null {
  try {
    const serialized = window.localStorage.getItem(
      getCorrectionReviewStorageKey(processId),
    );
    if (!serialized) return null;
    const value = JSON.parse(serialized) as unknown;
    if (!isCorrectionReviewSnapshot(value)) {
      clearCorrectionReviewSnapshot(processId);
      return null;
    }
    return value;
  } catch {
    clearCorrectionReviewSnapshot(processId);
    return null;
  }
}

function clearCorrectionReviewSnapshot(processId: string) {
  try {
    window.localStorage.removeItem(getCorrectionReviewStorageKey(processId));
  } catch {
    // Storage may be unavailable without affecting the active correction.
  }
}

function isCorrectionReviewSnapshot(
  value: unknown,
): value is SubmissionCorrectionReviewSnapshot {
  if (
    !isRecord(value) ||
    !isRecord(value.reviews) ||
    !isRecord(value.baseline_values) ||
    !Array.isArray(value.completed_field_keys) ||
    !value.completed_field_keys.every(
      (fieldKey) => typeof fieldKey === "string",
    ) ||
    !isReturnReview(value.return_review)
  ) {
    return false;
  }

  return Object.values(value.reviews).every(
    (review) =>
      isRecord(review) &&
      typeof review.status === "string" &&
      (review.comments === undefined ||
        review.comments === null ||
        typeof review.comments === "string"),
  );
}

function isRecord(value: unknown): value is ApiRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getApiMessage(value: unknown, fallback: string, t: TFunction) {
  return getLocalizedApiError(isRecord(value) ? value : null, fallback, t);
}

async function requestTemplates(t: TFunction): Promise<SubmissionCatalogState> {
  try {
    const response = await fetch("/api/submissions/templates", {
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => null)) as unknown;

    if (!response.ok || !isTemplateList(payload)) {
      return {
        kind: "error",
        message: getApiMessage(
          payload,
          t("submissions.templatesLoadFailed"),
          t,
        ),
      };
    }

    return { kind: "ready", templates: payload };
  } catch {
    return {
      kind: "error",
      message: t("submissions.connectionFailed"),
    };
  }
}

async function requestDrafts(t: TFunction): Promise<SubmissionDraftsState> {
  try {
    const response = await fetch("/api/submissions/drafts", {
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => null)) as unknown;

    if (!response.ok || !isProcessInstanceList(payload)) {
      return {
        kind: "error",
        message: getApiMessage(
          payload,
          t("submissions.draftsLoadFailed"),
          t,
        ),
      };
    }

    return { kind: "ready", drafts: payload };
  } catch {
    return {
      kind: "error",
      message: t("submissions.connectionFailed"),
    };
  }
}

async function requestSubmittedSubmissions(t: TFunction): Promise<SubmittedSubmissionsState> {
  try {
    const response = await fetch("/api/submissions/sent", {
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => null)) as unknown;

    if (!response.ok || !isProcessInstanceList(payload)) {
      return {
        kind: "error",
        message: getApiMessage(
          payload,
          t("submissions.submittedLoadFailed"),
          t,
        ),
      };
    }

    return { kind: "ready", submissions: payload };
  } catch {
    return {
      kind: "error",
      message: t("submissions.connectionFailed"),
    };
  }
}

function isProcessInstanceList(value: unknown): value is ProcessInstance[] {
  return Array.isArray(value) && value.every(isProcessInstance);
}
