import { describe, expect, it } from "vitest";
import { eligibleTasks, nextFreeSlot, toPriorityRecords } from "@/features/priorities/lib/priorityRules";
import type { Task } from "@/features/tasks/types";
import type { DailyPriority } from "@/features/priorities/types";

const task = (id: string, values: Partial<Task> = {}): Task => ({
  id, workspace_id: "ws", title: id, description: null, status: "todo", priority: "medium", due_date: null,
  completed_at: null, position: 1, source_inbox_item_id: null, created_at: "2026-01-01", updated_at: "2026-01-01", ...values,
});
const priority = (id: string, taskId: string, slot: number, date = "2026-12-08"): DailyPriority => ({ id, taskId, slot, date, createdAt: "2026-12-08T00:00:00Z" });

describe("reglas puras de prioridades", () => {
  it("encuentra el primer slot libre", () => {
    expect(nextFreeSlot([priority("p1", "t1", 1), priority("p3", "t3", 3)])).toBe(2);
    expect(nextFreeSlot([priority("p1", "t1", 1), priority("p2", "t2", 2), priority("p3", "t3", 3)])).toBeNull();
  });

  it("ordena elegibles por vencimiento, fecha límite, prioridad y posición; excluye done y ya priorizadas", () => {
    const tasks = [
      task("position-late", { position: 5 }), task("high", { priority: "high", position: 8 }),
      task("overdue", { due_date: "2026-12-07", priority: "low" }), task("soon", { due_date: "2026-12-08", position: 2 }),
      task("done", { status: "done" }), task("picked"), task("position-first", { position: 1 }),
    ];
    const result = eligibleTasks(tasks, [priority("p", "picked", 1)], "2026-12-08");
    expect(result.map(item => item.id)).toEqual(["overdue", "soon", "high", "position-first", "position-late"]);
  });

  it("convierte prioridades en records con completed_at o null si falta la tarea", () => {
    const priorities = [priority("p1", "t1", 1), priority("p2", "t2", 2)];
    const tasks = new Map([["t1", task("t1", { status: "done", completed_at: "2026-12-08T09:00:00Z" })]]);
    expect(toPriorityRecords(priorities, tasks)).toEqual([
      { id: "p1", date: "2026-12-08", completedAt: "2026-12-08T09:00:00Z" },
      { id: "p2", date: "2026-12-08", completedAt: null },
    ]);
  });
});
