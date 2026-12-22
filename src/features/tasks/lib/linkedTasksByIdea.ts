import type { Task } from "@/features/tasks/types";

export function linkedTasksByIdea(tasks: readonly Task[]): Map<string, Task> {
  const linked = new Map<string, Task>();
  for (const task of tasks) {
    if (task.source_inbox_item_id) linked.set(task.source_inbox_item_id, task);
  }
  return linked;
}
