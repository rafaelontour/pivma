export type ProcessTaskStatus = "READY" | "COMPLETED" | "CANCELLED";

export type ProcessTask = {
  id: string;
  process: {
    id: string;
    code: string;
    title: string;
  };
  activity_key: string;
  activity_run_number: number;
  phase: {
    key: string;
    order: number;
  };
  title: string;
  assigned_role: string | null;
  status: ProcessTaskStatus;
  due_date: string | null;
  can_act: boolean;
};

export type ProcessTaskList = {
  items: ProcessTask[];
  total: number;
  page: number;
  size: number;
};

export type ProcessTaskListOptions = {
  page: number;
  size: number;
};

export type ProcessTaskDetail = {
  id: string;
  process_id: string;
  activity_key: string;
  activity_run_number: number;
  title: string;
  status: string;
  is_blocked: boolean;
  blocked_reason?: string | null;
  due_date?: string | null;
  laboratory?: { id: string; name: string } | null;
  activity_run_status: string;
};

export type TaskDetailRouteContext = { params: Promise<{ taskId: string }> };

export function normalizePendingTaskPage(value: unknown): ProcessTaskList | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const page = value as Record<string, unknown>;
  if (!Array.isArray(page.items) || !Number.isInteger(page.total) || !Number.isInteger(page.page) || !Number.isInteger(page.size)) return null;
  const items = page.items.filter((item): item is ProcessTask => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const task = item as Record<string, unknown>;
    const process = task.process;
    return typeof task.id === "string" && typeof task.title === "string" && typeof task.can_act === "boolean" &&
      (task.status === "READY" || task.status === "COMPLETED" || task.status === "CANCELLED") &&
      Boolean(process && typeof process === "object" && !Array.isArray(process) && typeof (process as Record<string, unknown>).id === "string" && typeof (process as Record<string, unknown>).code === "string");
  });
  return items.length === page.items.length ? { items, total: page.total as number, page: page.page as number, size: page.size as number } : null;
}
