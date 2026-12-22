export const TASK_TITLE_MAX = 200;
export const TASK_DESCRIPTION_MAX = 2000;

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;

export const TASK_STATUS_LABELS = {
  todo: "Pendientes",
  in_progress: "En proceso",
  done: "Completadas",
} as const;

export const TASK_PRIORITY_LABELS = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
} as const;

export const TASKS_LIST_LIMIT = 500;
