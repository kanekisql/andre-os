import type { Task } from "@/features/tasks/types";

export function isTaskOverdue(task: Pick<Task, "status" | "due_date">, today: string): boolean {
  return task.status !== "done" && task.due_date !== null && task.due_date < today;
}
