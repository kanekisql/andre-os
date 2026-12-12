import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: mocked }));
import { taskService, taskColumns } from "@/features/tasks/services/taskService";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const taskRow = {
  id: "task-id", workspace_id: workspaceId, title: "Tarea", description: null, status: "todo", priority: "medium",
  due_date: null, completed_at: null, position: 1024, source_inbox_item_id: null, goal_id: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
let result: { data: unknown; error: unknown };
let calls: Array<[string, unknown[]]>;

function setup() {
  calls = [];
  const query: Record<string, unknown> = {};
  for (const name of ["select", "eq", "order", "limit", "insert", "update", "delete"]) {
    query[name] = vi.fn((...args: unknown[]) => { calls.push([name, args]); return query; });
  }
  query.single = vi.fn(async () => result);
  query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  mocked.from.mockReturnValue(query);
  return query;
}

describe("servicio de tareas", () => {
  beforeEach(() => { result = { data: [taskRow], error: null }; mocked.from.mockReset(); });

  it("lista con columnas explícitas, espacio, orden y límite", async () => {
    const query = setup();
    await taskService.listTasks({ workspaceId });
    expect(mocked.from).toHaveBeenCalledWith("tasks");
    expect(query.select).toHaveBeenCalledWith(taskColumns);
    expect(query.eq).toHaveBeenCalledWith("workspace_id", workspaceId);
    expect(query.order).toHaveBeenNthCalledWith(1, "position", { ascending: true });
    expect(query.order).toHaveBeenNthCalledWith(2, "created_at", { ascending: true });
    expect(query.limit).toHaveBeenCalledWith(500);
  });
  it("inserta solo columnas concedidas y calcula position con consulta de columna", async () => {
    const query = setup();
    await taskService.createTask({ workspaceId, title: " Tarea ", position: 123 });
    expect(query.insert).toHaveBeenCalledWith({
      workspace_id: workspaceId, title: "Tarea", description: null, status: "todo", priority: "medium",
      due_date: null, position: 123, source_inbox_item_id: null, goal_id: null,
    });
    const inserted = calls.find(([name]) => name === "insert")?.[1][0] as Record<string, unknown>;
    expect(inserted).not.toHaveProperty("created_by");
    expect(inserted).not.toHaveProperty("completed_at");
    expect(query.select).toHaveBeenCalledWith(taskColumns);
  });
  it("calcula position al final de la columna cuando el llamador no la envía", async () => {
    const query = setup();
    result = { data: [{ position: 2048 }], error: null };
    // El mock de then cubre la lectura previa; single entrega el resultado de INSERT.
    query.single = vi.fn(async () => ({ data: taskRow, error: null }));
    await taskService.createTask({ workspaceId, title: "Tarea" });
    expect(query.select).toHaveBeenCalledWith("position");
    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ position: 3072 }));
  });
  it("actualiza solo title, description, priority y due_date", async () => {
    const query = setup();
    await taskService.updateTask({ id: workspaceId, title: " Nuevo ", description: " texto ", priority: "high", dueDate: null });
    expect(query.update).toHaveBeenCalledWith({ title: "Nuevo", description: "texto", priority: "high", due_date: null });
    expect(query.eq).toHaveBeenCalledWith("id", workspaceId);
  });
  it("crea y vincula tareas con goal_id nullable usando la capa existente", async () => {
    const query = setup();
    const goalId = "123e4567-e89b-42d3-a456-426614174001";
    await taskService.createTask({ workspaceId, title: "Vinculada", goalId });
    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ goal_id: goalId }));
    await taskService.updateTask({ id: workspaceId, goalId: null });
    expect(query.update).toHaveBeenCalledWith({ goal_id: null });
  });
  it("mueve solo status y position", async () => {
    const query = setup();
    await taskService.moveTask({ id: workspaceId, status: "done", position: 55 });
    expect(query.update).toHaveBeenCalledWith({ status: "done", position: 55 });
  });
  it("traduce PGRST116 de update a update_not_allowed", async () => {
    result = { data: null, error: { code: "PGRST116" } };
    setup();
    await expect(taskService.updateTask({ id: workspaceId, title: "Nuevo" })).rejects.toMatchObject({ code: "update_not_allowed" });
  });
  it("traduce PGRST116 de move a move_not_allowed", async () => {
    result = { data: null, error: { code: "PGRST116" } };
    setup();
    await expect(taskService.moveTask({ id: workspaceId, status: "done", position: 1 })).rejects.toMatchObject({ code: "move_not_allowed" });
  });
  it("rechaza create duplicado de idea con error de dominio", async () => {
    result = { data: null, error: { code: "23505" } };
    setup();
    await expect(taskService.createTask({ workspaceId, title: "Tarea", position: 1024, sourceInboxItemId: "123e4567-e89b-42d3-a456-426614174001" }))
      .rejects.toMatchObject({ code: "task_already_exists", message: "Esta idea ya se convirtió en tarea." });
  });
  it("falla delete si RLS devuelve cero filas", async () => {
    result = { data: [], error: null };
    setup();
    await expect(taskService.deleteTask(workspaceId)).rejects.toMatchObject({ code: "delete_not_allowed" });
  });
  it("mapea errores de base de datos con el manejador compartido", async () => {
    result = { data: null, error: { code: "PGRST205" } };
    setup();
    await expect(taskService.listTasks({ workspaceId })).rejects.toMatchObject({ code: "database_not_ready" });
  });
});
