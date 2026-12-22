import { DAILY_PRIORITIES_MAX } from "@/features/gamification/constants";
import type { PriorityRecord } from "@/features/gamification/lib/gamification";
import type { Task } from "@/features/tasks/types";
import type { DailyPriority } from "@/features/priorities/types";

export function nextFreeSlot(priorities: DailyPriority[]): number | null {
  const occupied = new Set(priorities.map(priority => priority.slot));
  return [1, 2, 3].find(slot => !occupied.has(slot)) ?? null;
}

export function canAddPriority(priorities: DailyPriority[], taskId: string): boolean {
  return priorities.length < DAILY_PRIORITIES_MAX && !priorities.some(priority => priority.taskId === taskId);
}

export function eligibleTasks(tasks: Task[], priorities: DailyPriority[], date: string): Task[] {
  const prioritized = new Set(priorities.filter(priority => priority.date === date).map(priority => priority.taskId));
  return tasks.filter(task => task.status !== "done" && !prioritized.has(task.id)).sort((a, b) => {
    const overdueA = a.due_date !== null && a.due_date < date;
    const overdueB = b.due_date !== null && b.due_date < date;
    const priorityRank = { high: 0, medium: 1, low: 2 } as const;
    return Number(overdueB) - Number(overdueA)
      || (a.due_date ?? "9999-99-99").localeCompare(b.due_date ?? "9999-99-99")
      || priorityRank[a.priority] - priorityRank[b.priority]
      || a.position - b.position
      || a.id.localeCompare(b.id);
  });
}

export function toPriorityRecords(priorities: DailyPriority[], tasksById: ReadonlyMap<string, Task>): PriorityRecord[] {
  return priorities.map(priority => ({
    id: priority.id,
    date: priority.date,
    completedAt: tasksById.get(priority.taskId)?.completed_at ?? null,
  }));
}
