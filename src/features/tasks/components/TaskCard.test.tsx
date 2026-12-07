import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TaskCard } from "@/features/tasks/components/TaskCard";
import type { Task } from "@/features/tasks/types";

const task: Task = {
  id: "task-id", workspace_id: "workspace", title: "Revisar propuesta", description: "Descripción de la tarea", status: "todo", priority: "high",
  due_date: null, completed_at: null, position: 1024, source_inbox_item_id: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const renderCard = (overrides: Partial<Task> = {}, options: { onDelete?: () => Promise<void>; onMove?: (status: Task["status"]) => void } = {}) => {
  const onDelete = options.onDelete ?? vi.fn(async () => undefined);
  const onMove = options.onMove ?? vi.fn();
  const onEdit = vi.fn();
  const view = render(<MemoryRouter><TaskCard task={{ ...task, ...overrides }} timezone="UTC" onEdit={onEdit} onDelete={onDelete} onMove={onMove} /></MemoryRouter>);
  return { ...view, onDelete, onMove, onEdit };
};

describe("tarjeta de tarea", () => {
  it("muestra título, descripción, prioridad con texto y acciones accesibles", () => {
    renderCard();
    expect(screen.getByRole("heading", { name: "Revisar propuesta" })).toBeInTheDocument();
    expect(screen.getByText("Descripción de la tarea")).toBeInTheDocument();
    expect(screen.getByText("Alta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar tarea" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar tarea" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Mover tarea a" })).toBeInTheDocument();
  });

  it("omite descripción vacía y muestra etiqueta de fecha límite", () => {
    renderCard({ description: null, due_date: "2000-01-01" });
    expect(screen.queryByText("Descripción de la tarea")).not.toBeInTheDocument();
    expect(screen.getByText("Atrasada")).toBeInTheDocument();
    expect(screen.getByText("Alta")).toBeInTheDocument();
  });

  it("no marca como atrasada una tarea completada y tacha su título", () => {
    renderCard({ status: "done", completed_at: "2026-01-02T12:00:00Z", due_date: "2000-01-01" });
    expect(screen.queryByText("Atrasada")).not.toBeInTheDocument();
    expect(screen.getByText("Completada")).toHaveAttribute("title", expect.stringContaining("Completada:"));
    expect(screen.getByRole("heading", { name: "Revisar propuesta" }).className).toContain("line-through");
  });

  it("enlaza con la Bandeja solo si la tarea conserva su idea de origen", () => {
    const { rerender } = renderCard();
    expect(screen.queryByRole("link", { name: "Desde la Bandeja" })).not.toBeInTheDocument();
    rerender(
      <MemoryRouter>
        <TaskCard task={{ ...task, source_inbox_item_id: "idea-id" }} timezone="UTC" onEdit={vi.fn()} onDelete={vi.fn(async () => undefined)} onMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Desde la Bandeja" })).toHaveAttribute("href", "/bandeja");
  });

  it("mueve a otra columna", () => {
    const { onMove } = renderCard();
    fireEvent.change(screen.getByRole("combobox", { name: "Mover tarea a" }), { target: { value: "in_progress" } });
    expect(onMove).toHaveBeenCalledWith("in_progress");
  });

  it("requiere confirmación, enfoca Cancelar y permite cancelar con botón o Escape", async () => {
    const user = userEvent.setup();
    const { onDelete } = renderCard();
    await user.click(screen.getByRole("button", { name: "Eliminar tarea" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText("¿Eliminar esta tarea?")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Eliminar tarea" }));
    fireEvent.keyDown(screen.getByText("¿Eliminar esta tarea?").parentElement!, { key: "Escape" });
    expect(screen.queryByText("¿Eliminar esta tarea?")).not.toBeInTheDocument();
  });

  it("confirma el borrado una sola vez aunque se active dos veces", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn(async () => undefined);
    renderCard({}, { onDelete });
    await user.click(screen.getByRole("button", { name: "Eliminar tarea" }));
    const confirm = screen.getByRole("button", { name: "Eliminar" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
  });
});
