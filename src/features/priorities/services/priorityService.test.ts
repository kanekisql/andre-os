import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: mocked }));
import { priorityService } from "@/features/priorities/services/priorityService";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const taskId = "123e4567-e89b-42d3-a456-426614174001";
const row = (id: string, task_id: string, slot: number) => ({ id, task_id, priority_date: "2026-12-08", slot, created_at: "2026-12-08T10:00:00Z" });
let results: Array<{ data: unknown; error: unknown }>;
let inserts: unknown[];
let deletes = 0;

function setup() {
  const query: Record<string, unknown> = {};
  const chain = vi.fn((...args: unknown[]) => { void args; return query; });
  for (const name of ["select", "eq", "gte", "lte", "order", "insert", "delete"]) {
    query[name] = vi.fn((...args: unknown[]) => {
      if (name === "insert") query.__operation = "insert";
      if (name === "delete") { query.__operation = "delete"; deletes += 1; }
      if (name === "insert") inserts.push(args[0]);
      return chain(...args);
    });
  }
  query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve(results.shift() ?? { data: [], error: null }).then(resolve, reject);
  mocked.from.mockReturnValue(query);
  return query;
}

describe("servicio de prioridades", () => {
  beforeEach(() => { results = []; inserts = []; deletes = 0; mocked.from.mockReset(); });

  it("lista ordenada por fecha y slot y mapea los campos", async () => {
    results.push({ data: [row("p1", taskId, 1)], error: null });
    const query = setup();
    await expect(priorityService.listPriorities(workspaceId, "2026-12-08", "2026-12-09"))
      .resolves.toEqual([{ id: "p1", taskId, date: "2026-12-08", slot: 1, createdAt: "2026-12-08T10:00:00Z" }]);
    expect(query.order).toHaveBeenNthCalledWith(1, "priority_date", { ascending: true });
    expect(query.order).toHaveBeenNthCalledWith(2, "slot", { ascending: true });
  });

  it("elige el primer slot libre", async () => {
    results.push({ data: [row("p1", "t1", 1), row("p3", "t3", 3)], error: null }, { data: [row("p2", taskId, 2)], error: null });
    setup();
    await expect(priorityService.addPriority({ workspaceId, taskId, date: "2026-12-08" })).resolves.toMatchObject({ slot: 2, taskId });
    expect(inserts).toEqual([[{ workspace_id: workspaceId, task_id: taskId, priority_date: "2026-12-08", slot: 2 }]]);
  });

  it("rechaza un cuarto elemento", async () => {
    results.push({ data: [row("p1", "t1", 1), row("p2", "t2", 2), row("p3", "t3", 3)], error: null });
    setup();
    await expect(priorityService.addPriority({ workspaceId, taskId, date: "2026-12-08" })).rejects.toMatchObject({ code: "priorities_full", message: "Ya tienes tres prioridades para este día." });
  });

  it("mapea conflictos de slot, tarea repetida y trigger de tarea completada", async () => {
    for (const [error, code, message] of [
      [{ code: "23505", constraint: "daily_priorities_workspace_author_date_slot_unique" }, "priority_conflict", "Ese lugar ya fue ocupado. Actualiza e inténtalo de nuevo."],
      [{ code: "23505", constraint: "daily_priorities_workspace_author_date_task_unique" }, "priority_duplicate", "Esa tarea ya es una prioridad de este día."],
      [{ code: "23514", message: "No se puede priorizar una tarea completada." }, "priority_task_done", "No se puede priorizar una tarea completada."],
    ] as const) {
      results = [{ data: [], error: null }, { data: null, error }]; setup();
      await expect(priorityService.addPriority({ workspaceId, taskId, date: "2026-12-08", slot: 1 })).rejects.toMatchObject({ code, message });
    }
  });

  it("si falla la inserción del reorder, intenta restaurar las filas originales", async () => {
    const firstId = "123e4567-e89b-42d3-a456-426614174010";
    const secondId = "123e4567-e89b-42d3-a456-426614174011";
    const first = row(firstId, "t1", 1); const second = row(secondId, "t2", 2);
    results.push(
      { data: [first, second], error: null },
      { data: null, error: null },
      { data: null, error: { code: "23505", constraint: "daily_priorities_workspace_author_date_slot_unique" } },
      { data: [first, second], error: null },
    );
    setup();
    await expect(priorityService.reorderPriorities({ workspaceId, date: "2026-12-08", orderedIds: [secondId, firstId] }))
      .rejects.toMatchObject({ code: "priority_reorder_failed", message: "No se pudo reordenar. Se restauró el orden anterior; actualiza e inténtalo de nuevo." });
    expect(deletes).toBe(1);
    expect(inserts).toEqual([
      [{ workspace_id: workspaceId, task_id: "t2", priority_date: "2026-12-08", slot: 1 }, { workspace_id: workspaceId, task_id: "t1", priority_date: "2026-12-08", slot: 2 }],
      [{ workspace_id: workspaceId, task_id: "t1", priority_date: "2026-12-08", slot: 1 }, { workspace_id: workspaceId, task_id: "t2", priority_date: "2026-12-08", slot: 2 }],
    ]);
  });
});
