import { describe, expect, it } from "vitest";
import { groupByStatus, needsRebalance, positionBetween, POSITION_STEP, rebalance, sortTasks } from "@/features/tasks/lib/taskPosition";
import type { Task } from "@/features/tasks/types";

const task = (id: string, status: Task["status"], position: number, created_at = "2026-01-01"): Task => ({
  id, workspace_id: "workspace", title: id, description: null, status, priority: "medium", due_date: null,
  completed_at: null, position, source_inbox_item_id: null, created_at, updated_at: created_at,
});

describe("posiciones de tareas", () => {
  it("calcula posición inicial, al final y antes del primer elemento", () => {
    expect(positionBetween(null, null)).toBe(POSITION_STEP);
    expect(positionBetween(10, null)).toBe(10 + POSITION_STEP);
    expect(positionBetween(null, 20)).toBe(10);
    expect(positionBetween(null, 0)).toBe(-POSITION_STEP);
    expect(positionBetween(null, -5)).toBe(-5 - POSITION_STEP);
  });
  it("usa el punto medio y detecta diferencias que requieren rebalanceo", () => {
    expect(positionBetween(10, 30)).toBe(20);
    expect(needsRebalance(1, 1 + 0.0000005)).toBe(true);
    expect(needsRebalance(1, 1 + 0.000002)).toBe(false);
  });
  it("rebalancea IDs en pasos constantes", () => {
    expect([...rebalance(["a", "b"]) ]).toEqual([["a", POSITION_STEP], ["b", POSITION_STEP * 2]]);
    expect(rebalance([]).size).toBe(0);
  });
  it("ordena por columna, posición, creación e ID como desempate", () => {
    expect(sortTasks([task("z", "todo", 1), task("b", "todo", 1), task("a", "done", 0), task("a0", "todo", 1, "2025-01-01")]).map(item => item.id))
      .toEqual(["a0", "b", "z", "a"]);
  });
  it("agrupa todas las columnas y conserva el orden local", () => {
    const groups = groupByStatus([task("d", "done", 1), task("b", "todo", 20), task("a", "todo", 10)]);
    expect(Object.keys(groups)).toEqual(["todo", "in_progress", "done"]);
    expect(groups.todo.map(item => item.id)).toEqual(["a", "b"]);
    expect(groups.in_progress).toEqual([]);
    expect(groups.done.map(item => item.id)).toEqual(["d"]);
  });
});
