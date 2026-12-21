import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskForm } from "@/features/tasks/components/TaskForm";
import type { Task } from "@/features/tasks/types";

const goalsMock = vi.hoisted(() => ({ data: [] as Array<{ id: string; title: string; status: string }>, isPending: false as boolean, isError: false as boolean, error: null as unknown }));
vi.mock("@/features/goals/hooks/useGoals", () => ({ useGoals: () => goalsMock }));

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const task: Task = {
  id: "123e4567-e89b-42d3-a456-426614174010", workspace_id: workspaceId, title: "Original", description: "Texto", status: "todo", priority: "medium",
  due_date: "2026-12-10", completed_at: null, position: 1024, source_inbox_item_id: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};

describe("formulario de tareas", () => {
  beforeEach(() => {
    goalsMock.data = [];
    goalsMock.isPending = false;
    goalsMock.isError = false;
    goalsMock.error = null;
  });

  it("muestra contadores y valida los límites de título y descripción", async () => {
    render(<TaskForm mode="create" workspaceId={workspaceId} onSave={vi.fn(async () => undefined)} onCancel={vi.fn()} />);
    const title = screen.getByLabelText("Título");
    const description = screen.getByLabelText("Descripción");
    fireEvent.change(title, { target: { value: "A".repeat(200) } });
    fireEvent.change(description, { target: { value: "B".repeat(2000) } });
    expect(screen.getByText("200/200")).toBeInTheDocument();
    expect(screen.getByText("2000/2000")).toBeInTheDocument();
    expect(title).toHaveAttribute("maxLength", "200");
    expect(description).toHaveAttribute("maxLength", "2000");
    expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();
  });

  it("no guarda un título vacío y muestra el mensaje validado", async () => {
    const onSave = vi.fn(async (input: unknown) => { void input; });
    render(<TaskForm mode="create" workspaceId={workspaceId} onSave={onSave} onCancel={vi.fn()} />);
    const title = screen.getByLabelText("Título");
    fireEvent.keyDown(title, { key: "Enter", ctrlKey: true });
    expect(await screen.findByText("Escribe un título.")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("guarda con Ctrl/Cmd+Enter", async () => {
    const onSave = vi.fn(async () => undefined);
    render(<TaskForm mode="create" workspaceId={workspaceId} onSave={onSave} onCancel={vi.fn()} />);
    const title = screen.getByLabelText("Título");
    fireEvent.change(title, { target: { value: "Tarea" } });
    fireEvent.keyDown(title, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ workspaceId, title: "Tarea", status: "todo", priority: "medium" }));
  });

  it("bloquea el doble envío mientras guarda", async () => {
    let finish!: () => void;
    const onSave = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    render(<TaskForm mode="create" workspaceId={workspaceId} onSave={onSave} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Una vez" } });
    const save = screen.getByRole("button", { name: "Guardar" });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
    await act(async () => finish());
  });

  it("muestra errores del servicio y conserva lo escrito", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => { throw new Error("falló guardar"); });
    render(<TaskForm mode="create" workspaceId={workspaceId} onSave={onSave} onCancel={vi.fn()} />);
    const title = screen.getByLabelText("Título");
    await user.type(title, "Conservar este texto");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Ocurrió un error. Inténtalo de nuevo.")).toBeInTheDocument();
    expect(title).toHaveValue("Conservar este texto");
  });

  it("quita una fecha existente al editar", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => undefined);
    render(<TaskForm mode="edit" task={task} onSave={onSave} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Fecha límite")).toHaveValue("2026-12-10");
    await user.click(screen.getByRole("button", { name: "Quitar fecha" }));
    expect(screen.getByLabelText("Fecha límite")).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: task.id, dueDate: null })));
  });

  it("cancela con Escape", () => {
    const onCancel = vi.fn();
    render(<TaskForm mode="create" workspaceId={workspaceId} onSave={vi.fn(async () => undefined)} onCancel={onCancel} />);
    fireEvent.keyDown(screen.getByLabelText("Título"), { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("crea una tarea vinculada al objetivo activo elegido", async () => {
    goalsMock.data = [{ id: "123e4567-e89b-42d3-a456-426614174020", title: "Preparar examen", status: "active" }];
    const onSave = vi.fn(async () => undefined);
    render(<TaskForm mode="create" workspaceId={workspaceId} onSave={onSave} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Estudiar" } });
    await userEvent.setup().selectOptions(screen.getByLabelText("Objetivo"), "123e4567-e89b-42d3-a456-426614174020");
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ goalId: "123e4567-e89b-42d3-a456-426614174020" })));
  });

  it("conserva como opción deshabilitada un objetivo completado y permite desvincularlo", async () => {
    const goalId = "123e4567-e89b-42d3-a456-426614174020";
    goalsMock.data = [{ id: goalId, title: "Objetivo cerrado", status: "completed" }];
    const onSave = vi.fn(async () => undefined);
    render(<TaskForm mode="edit" task={{ ...task, goal_id: goalId }} onSave={onSave} onCancel={vi.fn()} />);
    const select = screen.getByLabelText("Objetivo");
    expect(select).toHaveValue(goalId);
    expect(screen.getByRole("option", { name: "Objetivo cerrado (completado)" })).toBeDisabled();
    await userEvent.setup().selectOptions(select, "");
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: task.id, goalId: null })));
  });

  it("mantiene funcionando el formulario si los objetivos no están disponibles", async () => {
    goalsMock.isError = true;
    goalsMock.error = { code: "42P01" };
    const onSave = vi.fn(async (input: unknown) => { void input; });
    render(<TaskForm mode="create" workspaceId={workspaceId} onSave={onSave} onCancel={vi.fn()} />);
    expect(screen.queryByLabelText("Objetivo")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Los objetivos no están disponibles todavía");
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Sin vincular" } });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).not.toHaveProperty("goalId");
  });
});
