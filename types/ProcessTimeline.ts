export type ProcessTimelineContext = {
  run_number?: number;
  source?: string;
  choice?: string;
  outcome?: string;
  activity_key?: string;
};

export type ProcessTimelineEvent = {
  id: string;
  event_type: string;
  occurred_at: string;
  context_data: ProcessTimelineContext | null;
};

export type ProcessTimelinePagination = {
  page: number;
  per_page: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
};

export type ProcessTimelineResponse = {
  process_id: string;
  data: ProcessTimelineEvent[];
  pagination: ProcessTimelinePagination;
  sort: { by: string; order: "asc" | "desc" };
};

export type ProcessTimelinePanelProps = {
  processId: string;
  processCode?: string;
};

export type ProcessTimelineItemProps = {
  event: ProcessTimelineEvent;
  latest: boolean;
  locale?: string;
};

export type ProcessTimelineEventDetailsProps = {
  event: ProcessTimelineEvent;
};

export type ProcessTimelinePanelState =
  | { kind: "closed"; events: ProcessTimelineEvent[]; pagination: ProcessTimelinePagination | null; sort: ProcessTimelineResponse["sort"] | null }
  | { kind: "loading"; events: ProcessTimelineEvent[]; pagination: ProcessTimelinePagination | null; sort: ProcessTimelineResponse["sort"] | null }
  | { kind: "ready"; events: ProcessTimelineEvent[]; pagination: ProcessTimelinePagination; sort: ProcessTimelineResponse["sort"] }
  | { kind: "error"; events: ProcessTimelineEvent[]; pagination: ProcessTimelinePagination | null; sort: ProcessTimelineResponse["sort"] | null; page: number; accessLost: boolean };

export function normalizeProcessTimeline(value: unknown, processId: string): ProcessTimelineResponse | null {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.pagination) || !isRecord(value.sort)) return null;
  const data = value.data.map(normalizeEvent);
  const page = value.pagination;
  if (data.some((event) => event === null) || !isInteger(page.page, 1) || !isInteger(page.per_page, 1) || !isInteger(page.total_items, 0) || !isInteger(page.total_pages, 0) || typeof page.has_next !== "boolean" || typeof page.has_prev !== "boolean") return null;
  if (typeof value.sort.by !== "string" || (value.sort.order !== "asc" && value.sort.order !== "desc")) return null;
  return {
    process_id: processId,
    data: data as ProcessTimelineEvent[],
    pagination: { page: page.page, per_page: page.per_page, total_items: page.total_items, total_pages: page.total_pages, has_next: page.has_next, has_prev: page.has_prev },
    sort: { by: value.sort.by, order: value.sort.order },
  };
}

export function mergeProcessTimelineEvents(existing: ProcessTimelineEvent[], incoming: ProcessTimelineEvent[], order: "asc" | "desc") {
  const unique = new Map(existing.map((event) => [event.id, event]));
  incoming.forEach((event) => unique.set(event.id, event));
  return Array.from(unique.values()).sort((first, second) => (Date.parse(first.occurred_at) - Date.parse(second.occurred_at)) * (order === "asc" ? 1 : -1));
}

export function resolveProcessTimelinePage(
  current: ProcessTimelinePanelState,
  value: unknown,
  processId: string,
  page: number,
  mode: "replace" | "append",
  responseStatus?: number,
): ProcessTimelinePanelState {
  const response = responseStatus !== undefined && responseStatus >= 200 && responseStatus < 300
    ? normalizeProcessTimeline(value, processId)
    : null;
  if (!response) {
    return {
      kind: "error",
      events: current.events,
      pagination: current.pagination,
      sort: current.sort,
      page,
      accessLost: responseStatus === 401 || responseStatus === 403 || responseStatus === 404,
    };
  }
  return {
    kind: "ready",
    events: mergeProcessTimelineEvents(mode === "append" ? current.events : [], response.data, response.sort.order),
    pagination: response.pagination,
    sort: response.sort,
  };
}

function normalizeEvent(value: unknown): ProcessTimelineEvent | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.event_type !== "string" || typeof value.occurred_at !== "string" || Number.isNaN(Date.parse(value.occurred_at))) return null;
  const context: ProcessTimelineContext = {};
  if (isRecord(value.context_data)) {
    if (typeof value.context_data.run_number === "number" && Number.isFinite(value.context_data.run_number)) context.run_number = value.context_data.run_number;
    for (const key of ["source", "choice", "outcome", "activity_key"] as const) {
      const field = value.context_data[key];
      if (typeof field === "string" && field.length <= 120) context[key] = field;
    }
  }
  return { id: value.id, event_type: value.event_type, occurred_at: value.occurred_at, context_data: Object.keys(context).length ? context : null };
}

function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
function isInteger(value: unknown, minimum: number): value is number { return typeof value === "number" && Number.isInteger(value) && value >= minimum; }
