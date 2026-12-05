"use client";

import { useTranslation } from "react-i18next";
import type { ProcessTimelineEventDetailsProps } from "@/types/ProcessTimeline";

export function ProcessTimelineEventDetails({ event }: ProcessTimelineEventDetailsProps) {
  const { i18n, t } = useTranslation();
  const context = event.context_data;
  if (!context) return null;

  const details = [
    context.activity_key ? {
      key: "activity",
      value: t(`processTracking.activities.${context.activity_key}`, {
        defaultValue: t(`triage.timelineActivities.${context.activity_key}`, { defaultValue: context.activity_key }),
      }),
    } : null,
    typeof context.run_number === "number" ? {
      key: "round",
      value: new Intl.NumberFormat(i18n.resolvedLanguage).format(context.run_number),
    } : null,
    context.source && t(`triage.timelineSources.${context.source}`, { defaultValue: "" }) ? {
      key: "source",
      value: t(`triage.timelineSources.${context.source}`, { defaultValue: "" }),
    } : null,
    context.choice ? {
      key: "choice",
      value: t(`submissions.returnChoices.${context.choice}`, { defaultValue: context.choice }),
    } : null,
    context.outcome ? {
      key: "outcome",
      value: t(`triage.reviewStatuses.${context.outcome}`, { defaultValue: context.outcome }),
    } : null,
  ].filter((detail) => detail !== null);

  if (!details.length) return null;
  return <dl className="mt-3 flex flex-wrap gap-2">
    {details.map((detail) => <div className="flex max-w-full flex-wrap items-baseline gap-x-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs" key={detail.key}>
      <dt className="font-semibold text-slate-500">{t(`processTimeline.details.${detail.key}`)}:</dt>
      <dd className="min-w-0 break-words font-medium text-slate-800">{detail.value}</dd>
    </div>)}
  </dl>;
}
