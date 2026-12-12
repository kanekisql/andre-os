import { describe, expect, it } from "vitest";
import { createTaskSchema, moveTaskSchema, updateTaskSchema } from "@/features/tasks/schemas/taskSchemas";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const sourceInboxItemId = "123e4567-e89b-42d3-a456-426614174001";

describe("schemas de tareas", () => {
  it("recorta título y normaliza descripción vacía a null", () => {
    expect(createTaskSchema.parse({ workspaceId, title: "  tarea  ", description: "   " })).toMatchObject({ title: "tarea", description: null });
  });
  it("acepta límites de título y descripción y rechaza excedentes", () => {
    expect(createTaskSchema.safeParse({ workspaceId, title: "x".repeat(200), description: "x".repeat(2000) }).success).toBe(true);
    expect(createTaskSchema.safeParse({ workspaceId, title: "x".repeat(201) }).success).toBe(false);
    expect(createTaskSchema.safeParse({ workspaceId, title: "ok", description: "x".repeat(2001) }).success).toBe(false);
  });
  it("aplica status y priority por defecto", () => {
    expect(createTaskSchema.parse({ workspaceId, title: "tarea" })).toMatchObject({ status: "todo", priority: "medium" });
  });
  it("acepta fechas de calendario reales y rechaza formatos o días imposibles", () => {
    expect(createTaskSchema.safeParse({ workspaceId, title: "tarea", dueDate: "2026-02-28" }).success).toBe(true);
    expect(createTaskSchema.safeParse({ workspaceId, title: "tarea", dueDate: "0001-02-28" }).success).toBe(true);
    expect(createTaskSchema.safeParse({ workspaceId, title: "tarea", dueDate: "2026-02-30" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ workspaceId, title: "tarea", dueDate: "2026-2-03" }).success).toBe(false);
  });
  it("valida IDs, estados, prioridades y posición finita", () => {
    expect(createTaskSchema.safeParse({ workspaceId, title: "tarea", sourceInboxItemId }).success).toBe(true);
    expect(createTaskSchema.safeParse({ workspaceId, title: "tarea", status: "blocked" }).success).toBe(false);
    expect(moveTaskSchema.safeParse({ id: workspaceId, status: "todo", position: Number.NaN }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ id: workspaceId, priority: "urgent" }).success).toBe(false);
  });
  it("requiere al menos un campo editable en actualización", () => {
    expect(updateTaskSchema.safeParse({ id: workspaceId }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ id: workspaceId, dueDate: null }).success).toBe(true);
  });
  it("acepta goalId opcional o nulo sin cambiar tareas existentes", () => {
    expect(createTaskSchema.safeParse({ workspaceId, title: "Sin objetivo" }).success).toBe(true);
    expect(createTaskSchema.safeParse({ workspaceId, title: "Con objetivo", goalId: sourceInboxItemId }).success).toBe(true);
    expect(createTaskSchema.safeParse({ workspaceId, title: "Desvincular", goalId: null }).success).toBe(true);
    expect(updateTaskSchema.safeParse({ id: workspaceId, goalId: null }).success).toBe(true);
  });
});
