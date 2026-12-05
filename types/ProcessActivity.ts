import type { ProcessTask } from "./Tarefa";
import type { SubmissionFieldInputs, SubmissionForm } from "./Submissao";

export type ProcessActivityFormRouteContext = { params: Promise<{ processId: string; activityKey: string }> };
export type ProcessActivityAttachmentRouteContext = { params: Promise<{ processId: string; activityKey: string; fieldKey: string }> };
export type ProcessActivityFormWorkspaceProps = { processId: string; activityKey: string; runNumber: number; title: string; onCompleted: () => void };
export type ProcessActivityFormState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; form: SubmissionForm; inputs: SubmissionFieldInputs; busy: "idle" | "saving" | "submitting" };

export function isProcessActivityForm(value: unknown): value is SubmissionForm {
  return isRecord(value) && typeof value.form_instance_id === "string" && typeof value.template_key === "string" && typeof value.is_submitted === "boolean" && Array.isArray(value.fields) && value.fields.every((field) => isRecord(field) && typeof field.field_key === "string" && typeof field.label === "string" && typeof field.field_type === "string" && typeof field.is_required === "boolean" && typeof field.order_index === "number") && isRecord(value.values) && isRecord(value.reviews);
}

export function isProcessActivityTask(tasks: ProcessTask[], activityKey: string, runNumber: number, requireAction: boolean) {
  return tasks.some((task) => task.activity_key === activityKey && task.activity_run_number === runNumber && task.status === "READY" && (!requireAction || task.can_act));
}

function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
