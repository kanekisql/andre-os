import { describe, expect, it } from "vitest";
import { dropIndexFromPointer, computeDropPosition, planColumnMove } from "@/features/tasks/lib/taskDrop";
import type { Task, TaskStatus } from "@/features/tasks/types";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";

function task(id: string, position: number, status: TaskStatus = "todo"): Task {
  return {
    id,
    workspace_id: workspaceId,
    title: id,
    description: null,
    status,
    priority: "medium",
    due_date: null,
    completed_at: status === "done" ? "2026-01-01T00:00:00Z" : null,
    position,
    source_inbox_item_id: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

describe("dropIndexFromPointer", () => {
  it("elige antes o después del punto medio y devuelve el final debajo de todas", () => {
    const cards = [{ top: 10, height: 20 }, { top: 40, height: 40 }];
    expect(dropIndexFromPointer(cards, 19)).toBe(0);
    expect(dropIndexFromPointer(cards, 20)).toBe(1);
    expect(dropIndexFromPointer(cards, 59)).toBe(1);
    expect(dropIndexFromPointer(cards, 60)).toBe(2);
    expect(dropIndexFromPointer(cards, 100)).toBe(2);
  });
});

describe("computeDropPosition", () => {
  it("calcula posiciones al inicio, entre vecinos y al final excluyendo la tarea movida", () => {
    const column = [task("a", 1024), task("moving", 2048), task("b", 3072)];
    expect(computeDropPosition(column, "moving", 0)).toEqual({ position: 512, needsRebalance: false });
    expect(computeDropPosition(column, "moving", 1)).toEqual({ position: 2048, needsRebalance: false });
    expect(computeDropPosition(column, "moving", 2)).toEqual({ position: 4096, needsRebalance: false });
  });

  it("indica rebalanceo cuando los vecinos están separados por menos de 1e-6", () => {
    expect(computeDropPosition([task("a", 10), task("b", 10 + 0.5e-6)], "moving", 1).needsRebalance).toBe(true);
  });
});

describe("planColumnMove", () => {
  it("reordena una columna hacia arriba y hacia abajo con un movimiento", () => {
    const tasks = [task("a", 1024), task("b", 2048), task("c", 3072)];
    expect(planColumnMove({ tasks, movingId: "c", toStatus: "todo", targetIndex: 0 })).toEqual([
      { id: "c", status: "todo", position: 512 },
    ]);
    expect(planColumnMove({ tasks, movingId: "a", toStatus: "todo", targetIndex: 3 })).toEqual([
      { id: "a", status: "todo", position: 4096 },
    ]);
  });

  it("no produce movimientos si el orden de la misma columna no cambia", () => {
    const tasks = [task("a", 1024), task("b", 2048), task("c", 3072)];
    expect(planColumnMove({ tasks, movingId: "b", toStatus: "todo", targetIndex: 1 })).toEqual([]);
    expect(planColumnMove({ tasks, movingId: "b", toStatus: "todo", targetIndex: 2 })).toEqual([]);
  });

  it("rebalancea el destino en orden e incluye solo las tareas que cambian", () => {
    const tasks = [
      task("moving", 1024),
      task("left", 2048, "in_progress"),
      task("right", 2048 + 0.5e-6, "in_progress"),
      task("stable", 4096, "in_progress"),
    ];
    expect(planColumnMove({ tasks, movingId: "moving", toStatus: "in_progress", targetIndex: 1 })).toEqual([
      { id: "left", status: "in_progress", position: 1024 },
      { id: "moving", status: "in_progress", position: 2048 },
      { id: "right", status: "in_progress", position: 3072 },
    ]);
  });

  it("ignora un identificador que no esté en las tareas", () => {
    expect(planColumnMove({ tasks: [], movingId: "missing", toStatus: "todo", targetIndex: 0 })).toEqual([]);
  });
});
