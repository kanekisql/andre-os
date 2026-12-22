import { describe, expect, it } from "vitest";
import { daysRemaining, getGoalProgress, getGoalReminder } from "@/features/goals/lib/goalProgress";
import type { GoalMilestone } from "@/features/goals/types";
import type { Task } from "@/features/tasks/types";

const milestone = (id: string, done: boolean): GoalMilestone => ({
  id, goalId: "goal-1", workspaceId: "workspace-1", createdBy: "user-1", title: id, dueDate: null,
  done, doneAt: done ? "2026-01-01T00:00:00Z" : null, position: 0, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
});
const task = (id: string, status: Task["status"]): Task => ({
  id, workspace_id: "workspace-1", title: id, description: null, status, priority: "medium", due_date: null,
  completed_at: status === "done" ? "2026-01-01T00:00:00Z" : null, position: 0, source_inbox_item_id: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
});
const goal = (status: "active" | "completed" | "archived" = "active", targetDate: string | null = "2026-12-20", startDate?: string) => ({ status, targetDate, ...(startDate ? { startDate } : {}) });

describe("progreso y recordatorios de objetivos", () => {
  it("deriva progreso de hitos cuando existen y entrega ambos conteos", () => {
    expect(getGoalProgress({ milestones: [milestone("a", true), milestone("b", false)], tasks: [task("task", "done")] }))
      .toEqual({ percent: 50, source: "milestones", done: 1, total: 2 });
  });

  it("usa tareas solo si no hay hitos y redondea el porcentaje", () => {
    expect(getGoalProgress({ milestones: [], tasks: [task("a", "done"), task("b", "todo"), task("c", "in_progress")] }))
      .toEqual({ percent: 33, source: "tasks", done: 1, total: 3 });
  });

  it("devuelve cero y source none sin elementos", () => {
    expect(getGoalProgress({ milestones: [], tasks: [] })).toEqual({ percent: 0, source: "none", done: 0, total: 0 });
  });

  it("detecta objetivos vencidos y próximos dentro del límite inclusivo de siete días", () => {
    expect(getGoalReminder({ goal: goal("active", "2026-12-09"), today: "2026-12-10" })).toEqual({ type: "overdue", daysRemaining: -1 });
    expect(getGoalReminder({ goal: goal("active", "2026-12-17"), today: "2026-12-10" })).toEqual({ type: "due_soon", daysRemaining: 7 });
    expect(getGoalReminder({ goal: goal("active", "2026-12-18"), today: "2026-12-10", progress: { percent: 40 } })).toBeNull();
  });

  it("avisa falta de avance con cero progreso tras siete días y lo omite antes o sin fecha de inicio", () => {
    expect(getGoalReminder({ goal: goal("active", "2027-01-01", "2026-12-03"), today: "2026-12-10", progress: { percent: 0 } }))
      .toEqual({ type: "no_progress", daysRemaining: 22 });
    expect(getGoalReminder({ goal: goal("active", "2027-01-01", "2026-12-04"), today: "2026-12-10", progress: { percent: 0 } })).toBeNull();
    expect(getGoalReminder({ goal: goal("active", "2027-01-01"), today: "2026-12-10", progress: { percent: 0 } })).toBeNull();
    expect(getGoalReminder({ goal: goal("active", "2027-01-01", "2026-12-03"), today: "2026-12-10", progress: { percent: 20 } })).toBeNull();
    expect(getGoalReminder({ goal: goal("active", null), today: "2026-12-10", progress: { percent: 50 } })).toBeNull();
  });

  it("no recuerda objetivos completados o archivados y calcula fechas como días locales fijos", () => {
    expect(getGoalReminder({ goal: goal("completed", "2026-12-09"), today: "2026-12-10" })).toBeNull();
    expect(getGoalReminder({ goal: goal("archived", "2026-12-17"), today: "2026-12-10" })).toBeNull();
    expect(daysRemaining("2024-03-01", "2024-02-28")).toBe(2);
    expect(daysRemaining("0001-01-02", "0001-01-01")).toBe(1);
    expect(daysRemaining(null, "2026-12-10")).toBeNull();
    expect(daysRemaining("2026-02-30", "2026-02-01")).toBeNull();
  });
});
