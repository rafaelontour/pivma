import type { ProcessInstance } from "./Processo";
import type { ProcessCompositionSnapshot } from "./ParticipacaoProcesso";

export type SubmissionTemplate = {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  is_active: boolean;
};

export type DynamicFormValue = string | number | boolean | null;

export type DynamicFormOptionValue = string | number | boolean;

export type DynamicFormOption = {
  value: DynamicFormOptionValue;
  label: string;
};

export type DynamicFormField = {
  field_key: string;
  label: string;
  help_text?: string | null;
  field_type: string;
  is_required: boolean;
  order_index: number;
  section?: string | null;
  options?: unknown[] | null;
  validation_rules?: Record<string, unknown> | null;
  ai_evaluation_enabled?: boolean;
  attachment?: SubmissionAttachment | null;
};

export type SubmissionAttachment = {
  artifact_id: string;
  filename: string;
  size: number;
  mime_type?: string | null;
  extension: string;
  checksum_sha256: string;
  uploaded_at: string;
};

export type SubmissionAttachmentUploadResult = {
  field_key: string;
  attachment: SubmissionAttachment;
  replaced_previous: boolean;
};

export type SubmissionAttachmentRemovedResult = {
  field_key: string;
  removed: boolean;
};

export type SubmissionAttachmentDownload = {
  data: ArrayBuffer;
  contentType: string;
  contentDisposition: string | null;
};

export type PreEvaluationSummary = {
  total: number;
  compliant: number;
  non_compliant: number;
  partial: number;
  indeterminate: number;
};

export type PreEvaluationAttentionPoint = {
  item_id: string;
  criterion_id?: string | null;
  criterion_statement: string;
  check_type: string;
  severity: string;
  conclusion: string;
  is_alert: boolean;
  evidence_excerpt?: string | null;
  evidence_location?: string | null;
  justification?: string | null;
  recommendation?: string | null;
  inference_confidence?: number | null;
  evidence_completeness?: string | null;
  references?: Record<string, unknown>[];
};

export type PreEvaluationVersionUsed = {
  definition_name: string;
  version_number: number;
  references?: Record<string, unknown>[];
};

export type PreEvaluationContentField = {
  field_key: string;
  label: string;
  value?: unknown;
};

export type SubmissionPreEvaluation = {
  run_id: string;
  correlation_id: string;
  status: string;
  consolidated_result?: "positive" | "negative" | null;
  provider?: string | null;
  models_used?: Record<string, unknown>;
  real_cost: number;
  started_at: string;
  finished_at?: string | null;
  error_summary?: string | null;
  summary: PreEvaluationSummary;
  attention_points?: PreEvaluationAttentionPoint[];
  evaluations?: PreEvaluationVersionUsed[];
  evaluated_content?: PreEvaluationContentField[];
  direct_review_request?: Record<string, unknown> | null;
};

export type DirectReviewInput = {
  justification?: string | null;
};

export type DirectReviewResult = {
  process_status: string;
  direct_review_request_id: string;
};

export type SubmissionReturnReviewChoice = "REVISE" | "CONTEST_AI" | "WITHDRAW";

export type SubmissionReturnReviewDecision = {
  outcome: string;
  justification: string;
  decided_at: string;
};

export type SubmissionReturnReview = {
  run_number: number;
  source: "AI_PRE_EVALUATION" | "TRIAGE";
  opened_at: string;
  due_date?: string | null;
  available_choices: SubmissionReturnReviewChoice[];
  ai_pre_evaluation?: SubmissionPreEvaluation | null;
  triage_decision?: SubmissionReturnReviewDecision | null;
};

export type SubmissionReturnReviewInput = {
  choice: SubmissionReturnReviewChoice;
  justification?: string | null;
};

export type SubmissionReturnReviewResult = {
  choice: SubmissionReturnReviewChoice;
  process_status: string;
  submission_run?: number | null;
};

export type SubmissionVersionSummary = {
  run_number: number;
  submitted_at: string;
  returned_at: string;
  title: string;
  return_justification: string;
};

export type SubmissionVersion = SubmissionVersionSummary & {
  values: Record<string, unknown>;
  attachments: Record<string, unknown>[];
  reviews: Record<string, DynamicFormReview>;
};

export type DynamicFormReview = {
  status: string;
  comments?: string | null;
  reviewed_at?: string | null;
};

export type SubmissionForm = {
  form_instance_id: string;
  template_key: string;
  is_submitted: boolean;
  fields: DynamicFormField[];
  values: Record<string, unknown>;
  reviews: Record<string, DynamicFormReview>;
  previous_reviews?: Record<string, DynamicFormReview>;
  correction_baseline_values?: Record<string, unknown>;
  correction_completed_field_keys?: string[];
};

export type SubmissionCorrectionReviewSnapshot = {
  reviews: Record<string, DynamicFormReview>;
  baseline_values: Record<string, unknown>;
  completed_field_keys: string[];
  return_review: SubmissionReturnReview;
};

export type CreateSubmissionDraftInput = {
  templateKey: string;
  title: string;
};

export type CreateProcessDraftInput = {
  templateKey: string;
  title: string;
};

export type SaveSubmissionDraftInput = {
  values: Record<string, DynamicFormValue>;
  title?: string;
};

export type SaveSubmissionDraftResult = {
  message: string;
  form_instance_id: string;
};

export type SubmitSubmissionResult = {
  activity_key: string;
  run_number: number;
  status: string;
  artifact_id?: string | null;
};

export type SubmissionFormOperation = "idle" | "saving" | "submitting" | "responding";
export type SubmissionSaveContext = "draft" | "response";

export type SubmissionDialogIntent = "initial-draft" | "edit" | "return-review";

export type SubmissionCatalogState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; templates: SubmissionTemplate[] };

export type SubmissionCatalogProps = {
  initialProcessId?: string;
  initialActivityKey?: string;
};

export type SubmissionDraftsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; drafts: ProcessInstance[] };

export type SubmissionDraftDeletionState =
  | { kind: "closed" }
  | { kind: "confirming"; draft: ProcessInstance }
  | { kind: "deleting"; draft: ProcessInstance }
  | { kind: "error"; draft: ProcessInstance; message: string };

export type SubmittedSubmissionsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; submissions: ProcessInstance[] };

export type SubmissionTab = "drafts" | "submitted" | "templates";

export type SubmissionDialogState =
  | { kind: "closed" }
  | {
      kind: "error";
      template: SubmissionTemplate;
      process: ProcessInstance;
      intent: SubmissionDialogIntent;
      message: string;
    }
  | {
      kind: "ready";
      template: SubmissionTemplate;
      process: ProcessInstance;
      intent: SubmissionDialogIntent;
      form: SubmissionForm;
      returnReview?: SubmissionReturnReview | null;
    };

export type SubmissionFieldInputValue = string | boolean;

export type SubmissionFieldInputs = Record<
  string,
  SubmissionFieldInputValue
>;

export type SubmissionTemplateCardProps = {
  template: SubmissionTemplate;
  isCreating: boolean;
  isCreationLocked: boolean;
  onSelect: (template: SubmissionTemplate) => void;
};

export type SubmissionIdentificationDialogProps = {
  template: SubmissionTemplate;
  title: string;
  isCreating: boolean;
  onTitleChange: (title: string) => void;
  onClose: () => void;
  onConfirm: () => void;
};

export type SubmissionCatalogMessageProps = {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
};

export type SubmissionFormDialogProps = {
  state: Exclude<SubmissionDialogState, { kind: "closed" }>;
  onClose: () => void;
  onRetry: () => void;
  onSaved: (context: SubmissionSaveContext) => void;
  onSubmitted: (process: ProcessInstance) => void;
  onReturnResolved: () => void;
};

export type SubmissionDraftCardProps = {
  draft: ProcessInstance;
  templateName: string;
  isOpening: boolean;
  isOpeningLocked: boolean;
  onOpen: (draft: ProcessInstance) => void;
  onDelete: (draft: ProcessInstance) => void;
};

export type SubmissionDraftDeletionDialogProps = {
  state: Exclude<SubmissionDraftDeletionState, { kind: "closed" }>;
  onClose: () => void;
  onConfirm: () => void;
};

export type SubmittedSubmissionCardProps = {
  submission: ProcessInstance;
  templateName: string;
  onProcessChanged: () => void;
};

export type DynamicFormFieldControlProps = {
  field: DynamicFormField;
  value: SubmissionFieldInputValue | undefined;
  disabled: boolean;
  onChange: (value: SubmissionFieldInputValue) => void;
  onAttachmentChange?: (attachment: SubmissionAttachment | null) => void;
  processId?: string;
  attachmentEndpoint?: string;
};

export type DynamicFormFieldValueProps = {
  field: DynamicFormField;
  value: unknown;
};

export type DynamicFormFieldLabelProps = {
  field: DynamicFormField;
  fieldId: string;
};

export type DynamicFormFieldHelpProps = {
  field: DynamicFormField;
  helpId: string | undefined;
};

export type DynamicFormValidationResult =
  | { valid: true }
  | { valid: false; fieldKey: string; message: string };

export type SubmissionDialogContentProps = {
  processId: string;
  awaitingCorrection: boolean;
  canSubmit: boolean;
  form: SubmissionForm;
  inputs: SubmissionFieldInputs;
  operation: SubmissionFormOperation;
  returnReview?: SubmissionReturnReview | null;
  savedCorrectionFieldKeys: ReadonlySet<string>;
  activeSectionIndex: number;
  onFieldChange: (
    fieldKey: string,
    value: SubmissionFieldInputValue,
  ) => void;
  onSectionChange: (sectionIndex: number) => void;
  onSave: () => void;
  onSubmit: () => void;
  onReturnResponse: () => void;
  onSaveCorrection: (fieldKey: string) => void;
  onEditCorrection: (fieldKey: string) => void;
};

export type SubmissionTrackingCardProps = {
  submission: ProcessInstance;
  templateName: string;
  onProcessChanged: () => void;
  onOpenReturnReview: (submission: ProcessInstance) => void;
};

export type SubmissionCompositionShortcutState = {
  snapshot: ProcessCompositionSnapshot;
  loadedAt: number;
};

export type SubmissionPreEvaluationPanelProps = {
  evaluation: SubmissionPreEvaluation;
  compact?: boolean;
};

export type DirectReviewDialogProps = {
  process: ProcessInstance;
  isOpen: boolean;
  onClose: () => void;
  onConfirmed: () => void;
};
