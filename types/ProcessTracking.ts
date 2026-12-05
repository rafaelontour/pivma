import type { ProcessInstance } from "./Processo";
import type { ProcessTask } from "./Tarefa";
import type { ProcessTimelineEvent, ProcessTimelinePagination } from "./ProcessTimeline";
import type { ProcessParticipantHistoryItem } from "./ParticipacaoProcesso";
import type { ReactNode } from "react";
import type { useTranslation } from "react-i18next";

export type ProcessProgressStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type ProcessProgressActivityStatus = "BLOCKED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type ProcessProgressRun = { started_at: string; laboratory: { id: string; name: string } | null };
export type ProcessProgressActivity = {
  key: string;
  name: string;
  status: ProcessProgressActivityStatus;
  completed_at?: string | null;
  conditional: boolean;
  open_runs: ProcessProgressRun[];
};
export type ProcessProgressPhase = { key: string; name: string; order: number };
export type ProcessProgressPhaseStatus = ProcessProgressPhase & {
  status: ProcessProgressStatus;
  activities: ProcessProgressActivity[];
};
export type ProcessProgressRole = {
  role_key: string;
  occupied: boolean;
  people: { user: { id: string; full_name: string; username?: string }; laboratory: { id: string; name: string } | null }[];
};
export type ProcessProgress = {
  process_id: string;
  my_roles: { role_key: string }[];
  current_phase: ProcessProgressPhase | null;
  phases: ProcessProgressPhaseStatus[];
  roles: ProcessProgressRole[];
};

export function countProcessActivities(progress: ProcessProgress) {
  const applicable = progress.phases.flatMap((phase) => phase.activities).filter((activity) => activity.status !== "CANCELLED");
  return { completed: applicable.filter((activity) => activity.status === "COMPLETED").length, total: applicable.length };
}

export type ProcessTrackingResponse = {
  process: ProcessInstance;
  progress: ProcessProgress;
  actionable: ProcessTask[];
  pending: ProcessTask[];
  editableActivityKeys: string[];
  timelineEvents: ProcessTimelineEvent[];
  timelinePagination: ProcessTimelinePagination;
  timelineLoadError: boolean;
};
export type ProcessTrackingWorkspaceProps = { processId: string; backHref?: string };
export type ProcessTrackingHistoryDialogProps = { children: ReactNode; onClose: () => void };
export type ProcessAssignmentHistoryProps = { processId: string; refreshKey: number };
export type ProcessTrackingAssignmentHistoryState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; items: ProcessParticipantHistoryItem[] };
export type ProcessTrackingIndexState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; items: ProcessInstance[]; total: number; page: number; size: number; loadingMore: boolean; pageError: boolean };
export type ProcessTrackingWorkspaceState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; tracking: ProcessTrackingResponse };
export type ProcessTrackingPageProps = { params: Promise<{ processId: string }>; searchParams: Promise<{ from?: string | string[] }> };
export type ProcessTrackingRouteContext = { params: Promise<{ processId: string }> };
export type ProcessTrackingJourneyItem = { phase: ProcessProgressPhaseStatus; status: ProcessProgressStatus };
export type ProcessTrackingPhaseCardProps = {
  phase: ProcessProgressPhaseStatus;
  current: boolean;
  actionableActivityKey: string | null;
  editableActivityKeys: string[];
  roles: ProcessProgressRole[];
  onEditActivity: (activityKey: string, trigger: HTMLButtonElement) => void;
  locale?: string;
  t: ReturnType<typeof useTranslation>["t"];
};
export type ProcessTrackingJourneyItemProps = { item: ProcessTrackingJourneyItem; isCurrent: boolean; onSelect: (item: ProcessTrackingJourneyItem) => void };
export type ProcessTrackingJourneyDialogProps = { item: ProcessTrackingJourneyItem; onClose: () => void };
