import { describe, expect, it } from "vitest";
import { isTaskOverdue } from "@/features/tasks/lib/taskDates";
import type { Task } from "@/features/tasks/types";

const task = (status: Task["status"], due_date: string | null): Pick<Task, "status" | "due_date"> => ({ status, due_date });

describe("atraso de tareas", () => {
  it("marca como atrasada una tarea abierta con vencimiento anterior a hoy", () => {
    expect(isTaskOverdue(task("todo", "2026-05-09"), "2026-05-10")).toBe(true);
    expect(isTaskOverdue(task("in_progress", "2026-05-09"), "2026-05-10")).toBe(true);
  });

  it("no marca tareas completadas, sin fecha o que vencen hoy o después", () => {
    expect(isTaskOverdue(task("done", "2026-05-09"), "2026-05-10")).toBe(false);
    expect(isTaskOverdue(task("todo", null), "2026-05-10")).toBe(false);
    expect(isTaskOverdue(task("todo", "2026-05-10"), "2026-05-10")).toBe(false);
    expect(isTaskOverdue(task("todo", "2026-05-11"), "2026-05-10")).toBe(false);
  });
});
