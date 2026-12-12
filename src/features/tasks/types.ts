import type { TASK_PRIORITIES, TASK_STATUSES } from "@/features/tasks/constants";

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface Task {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  completed_at: string | null;
  position: number;
  source_inbox_item_id: string | null;
  goal_id?: string | null;
  created_at: string;
  updated_at: string;
}
