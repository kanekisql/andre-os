import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: mocked }));
import { goalColumns, goalMilestoneColumns, goalService } from "@/features/goals/services/goalService";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const goalId = "123e4567-e89b-42d3-a456-426614174001";
const row = {
  id: goalId, workspace_id: workspaceId, created_by: "123e4567-e89b-42d3-a456-426614174002", title: "Leer más", description: null,
  category: "Aprendizaje", start_date: "2026-12-01", target_date: "2026-12-31", status: "active", completed_at: null, archived_at: null,
  created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
};
const milestoneRow = {
  id: "123e4567-e89b-42d3-a456-426614174003", goal_id: goalId, workspace_id: workspaceId, created_by: row.created_by,
  title: "Leer un libro", due_date: null, done: false, done_at: null, position: 1, created_at: row.created_at, updated_at: row.updated_at,
};
let result: { data: unknown; error: unknown };
let calls: Array<[string, unknown[]]>;

function setup() {
  calls = [];
  const query: Record<string, unknown> = {};
  for (const name of ["select", "eq", "neq", "in", "order", "limit", "insert", "update", "delete"]) {
    query[name] = vi.fn((...args: unknown[]) => { calls.push([name, args]); return query; });
  }
  query.single = vi.fn(async () => result);
  query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  mocked.from.mockReturnValue(query);
  return query;
}

describe("servicio de objetivos e hitos", () => {
  beforeEach(() => { result = { data: [row], error: null }; mocked.from.mockReset(); });

  it("lista objetivos por workspace, excluye archivados por defecto y mapea campos", async () => {
    const query = setup();
    await expect(goalService.listGoals(workspaceId)).resolves.toMatchObject([{ id: goalId, workspaceId, createdBy: row.created_by, startDate: "2026-12-01", category: "Aprendizaje" }]);
    expect(mocked.from).toHaveBeenCalledWith("goals"); expect(query.select).toHaveBeenCalledWith(goalColumns);
    expect(query.eq).toHaveBeenCalledWith("workspace_id", workspaceId); expect(query.neq).toHaveBeenCalledWith("status", "archived");
    expect(query.limit).toHaveBeenCalledWith(500);
  });

  it("incluye archivados cuando se pide y crea con columnas permitidas normalizadas", async () => {
    const query = setup(); query.single = vi.fn(async () => ({ data: row, error: null }));
    await goalService.listGoals(workspaceId, { includeArchived: true });
    expect(query.neq).not.toHaveBeenCalled();
    await goalService.createGoal({ workspaceId, title: "  Leer más  ", startDate: "2026-12-01", targetDate: "2026-12-31", category: "Aprendizaje" });
    expect(query.insert).toHaveBeenCalledWith({ workspace_id: workspaceId, title: "Leer más", description: null, category: "Aprendizaje", start_date: "2026-12-01", target_date: "2026-12-31" });
    expect(query.select).toHaveBeenCalledWith(goalColumns);
  });

  it("mapea actualización editable y acciones de completar, archivar y reabrir", async () => {
    const query = setup(); query.single = vi.fn(async () => ({ data: row, error: null }));
    await goalService.updateGoal(workspaceId, { id: goalId, title: "Nuevo", targetDate: null });
    expect(query.update).toHaveBeenCalledWith({ title: "Nuevo", target_date: null });
    for (const [action, status] of [["complete", "completed"], ["archive", "archived"], ["reopen", "active"]] as const) {
      await goalService.setGoalStatus(workspaceId, { id: goalId, action });
      expect(query.update).toHaveBeenLastCalledWith({ status });
    }
  });

  it("lista hitos del workspace con filtro opcional y crea, actualiza y alterna done", async () => {
    const query = setup(); query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve({ data: [milestoneRow], error: null }).then(resolve, reject);
    await expect(goalService.listMilestones(workspaceId, [goalId])).resolves.toMatchObject([{ goalId, title: "Leer un libro", done: false }]);
    expect(mocked.from).toHaveBeenCalledWith("goal_milestones"); expect(query.select).toHaveBeenCalledWith(goalMilestoneColumns); expect(query.in).toHaveBeenCalledWith("goal_id", [goalId]);
    query.single = vi.fn(async () => ({ data: milestoneRow, error: null }));
    await goalService.createMilestone({ workspaceId, goalId, title: "  Leer un libro  " });
    expect(query.insert).toHaveBeenCalledWith({ goal_id: goalId, workspace_id: workspaceId, title: "Leer un libro", due_date: null, position: 0 });
    await goalService.updateMilestone(workspaceId, { id: milestoneRow.id, title: "Revisar notas", dueDate: null, position: 2 });
    expect(query.update).toHaveBeenCalledWith({ title: "Revisar notas", due_date: null, position: 2 });
    await goalService.toggleMilestone(workspaceId, milestoneRow.id, true);
    expect(query.update).toHaveBeenLastCalledWith({ done: true });
  });

  it("traduce errores de permiso, constraint y tabla no disponible al español", async () => {
    result = { data: null, error: { code: "PGRST116" } }; setup();
    await expect(goalService.updateGoal(workspaceId, { id: goalId, title: "x" })).rejects.toMatchObject({ code: "guardar_not_allowed" });
    result = { data: null, error: { code: "23514" } }; setup();
    await expect(goalService.createGoal({ workspaceId, title: "x", startDate: "2026-12-01" })).rejects.toMatchObject({ code: "goal_invalid", message: "Revisa los datos y fechas del objetivo o hito." });
    result = { data: null, error: { code: "PGRST205" } }; setup();
    await expect(goalService.listGoals(workspaceId)).rejects.toMatchObject({ code: "database_not_ready" });
  });

  it("rechaza borrar objetivo/hito inexistente y conserva mensajes de dominio", async () => {
    result = { data: [], error: null }; setup();
    await expect(goalService.deleteGoal(workspaceId, goalId)).rejects.toMatchObject({ code: "delete_not_allowed", message: expect.stringContaining("objetivo") });
    setup();
    await expect(goalService.deleteMilestone(workspaceId, milestoneRow.id)).rejects.toMatchObject({ code: "delete_not_allowed", message: expect.stringContaining("hito") });
  });
});
