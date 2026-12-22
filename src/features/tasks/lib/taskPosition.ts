import { TASK_STATUSES } from "@/features/tasks/constants";
import type { Task, TaskStatus } from "@/features/tasks/types";

export const POSITION_STEP = 1024;
const POSITION_EPSILON = 1e-6;

export function positionBetween(before: number | null, after: number | null): number {
  if (before === null && after === null) return POSITION_STEP;
  if (after === null) return before! + POSITION_STEP;
  if (before === null) return after > 0 ? after / 2 : after - POSITION_STEP;
  return before + (after - before) / 2;
}

export function needsRebalance(before: number, after: number): boolean {
  return Math.abs(after - before) < POSITION_EPSILON;
}

export function rebalance(ids: string[]): Map<string, number> {
  return new Map(ids.map((id, index) => [id, POSITION_STEP * (index + 1)]));
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => TASK_STATUSES.indexOf(a.status) - TASK_STATUSES.indexOf(b.status)
    || a.position - b.position
    || a.created_at.localeCompare(b.created_at)
    || a.id.localeCompare(b.id));
}

export function groupByStatus(tasks: Task[]): Record<TaskStatus, Task[]> {
  const groups: Record<TaskStatus, Task[]> = { todo: [], in_progress: [], done: [] };
  for (const task of sortTasks(tasks)) groups[task.status].push(task);
  return TASK_STATUSES.reduce((ordered, status) => ({ ...ordered, [status]: groups[status] }), groups);
}
