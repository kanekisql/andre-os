import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TaskCard } from "@/features/tasks/components/TaskCard";
import { TASK_DRAG_DATA_TYPE } from "@/features/tasks/lib/taskDrop";
import type { Task } from "@/features/tasks/types";
import type { Goal } from "@/features/goals/types";

const task: Task = {
  id: "task-id", workspace_id: "workspace", title: "Revisar propuesta", description: "Descripción de la tarea", status: "todo", priority: "high",
  due_date: null, completed_at: null, position: 1024, source_inbox_item_id: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const renderCard = (overrides: Partial<Task> = {}, options: {
  onDelete?: () => Promise<void>;
  onMove?: (status: Task["status"]) => void;
  isEditing?: boolean;
  isMoving?: boolean;
  onDragStartTask?: (taskId: string) => void;
  onDragEndTask?: () => void;
} = {}) => {
  const onDelete = options.onDelete ?? vi.fn(async () => undefined);
  const onMove = options.onMove ?? vi.fn();
  const onEdit = vi.fn();
  const onDragStartTask = options.onDragStartTask ?? vi.fn();
  const onDragEndTask = options.onDragEndTask ?? vi.fn();
  const view = render(<MemoryRouter><TaskCard task={{ ...task, ...overrides }} timezone="UTC" onEdit={onEdit} onDelete={onDelete} onMove={onMove} isEditing={options.isEditing} isMoving={options.isMoving} onDragStartTask={onDragStartTask} onDragEndTask={onDragEndTask} /></MemoryRouter>);
  return { ...view, onDelete, onMove, onEdit, onDragStartTask, onDragEndTask };
};

function makeDataTransfer() {
  const values = new Map<string, string>();
  return {
    values,
    effectAllowed: "all",
    setData(type: string, value: string) { values.set(type, value); },
    getData(type: string) { return values.get(type) ?? ""; },
  } as unknown as DataTransfer;
}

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

  it("guarda ambos tipos de dato al arrastrar, muestra el estado y lo limpia al terminar", () => {
    const { onDragStartTask, onDragEndTask } = renderCard();
    const card = screen.getByRole("heading", { name: "Revisar propuesta" }).closest("li")!;
    const dataTransfer = makeDataTransfer();

    fireEvent.dragStart(card, { dataTransfer });

    expect(dataTransfer.getData("text/plain")).toBe(task.id);
    expect(dataTransfer.getData(TASK_DRAG_DATA_TYPE)).toBe(task.id);
    expect(dataTransfer.effectAllowed).toBe("move");
    expect(card).toHaveClass("opacity-60");
    expect(onDragStartTask).toHaveBeenCalledWith(task.id);

    fireEvent.dragEnd(card, { dataTransfer });
    expect(card).not.toHaveClass("opacity-60");
    expect(onDragEndTask).toHaveBeenCalledTimes(1);
  });

  it("desactiva el arrastre al editar, confirmar borrado o mover la tarea", async () => {
    const user = userEvent.setup();
    const editing = renderCard({}, { isEditing: true });
    expect(screen.getByRole("heading", { name: "Revisar propuesta" }).closest("li")).toHaveAttribute("draggable", "false");
    editing.unmount();

    const moving = renderCard({}, { isMoving: true });
    const movingCard = screen.getByRole("heading", { name: "Revisar propuesta" }).closest("li")!;
    expect(movingCard).toHaveAttribute("draggable", "false");
    expect(screen.getByRole("combobox", { name: "Mover tarea a" })).toBeDisabled();
    moving.unmount();

    renderCard();
    const card = screen.getByRole("heading", { name: "Revisar propuesta" }).closest("li")!;
    await user.click(screen.getByRole("button", { name: "Eliminar tarea" }));
    expect(card).toHaveAttribute("draggable", "false");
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


describe("insignia de objetivo en TaskCard", () => {
  const goal: Goal = {
    id: "goal-id", workspaceId: "workspace", createdBy: "user-1", title: "Preparar informe anual para el equipo", description: null,
    category: "Trabajo", startDate: "2026-12-01", targetDate: null, status: "completed", completedAt: "2026-12-02T00:00:00Z",
    archivedAt: null, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-02T00:00:00Z",
  };
  it("muestra el nombre completo accesible y aten?a objetivos no activos", () => {
    render(<MemoryRouter><TaskCard task={{ ...task, goal_id: goal.id }} goal={goal} timezone="UTC" onEdit={vi.fn()} onDelete={vi.fn(async () => undefined)} onMove={vi.fn()} /></MemoryRouter>);
    const badge = screen.getByRole("link", { name: "Objetivo: " + goal.title });
    expect(badge).toHaveAttribute("href", "/objetivos");
    expect(badge).toHaveAttribute("title", goal.title);
    expect(badge).toHaveClass("opacity-60");
  });
  it("reserva el espacio de la insignia mientras carga la lista de objetivos", () => {
    render(<MemoryRouter><TaskCard task={{ ...task, goal_id: "goal-id" }} goalsLoading timezone="UTC" onEdit={vi.fn()} onDelete={vi.fn(async () => undefined)} onMove={vi.fn()} /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Revisar propuesta" })).toBeInTheDocument();
    expect(document.querySelector("li > article span.animate-pulse")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Objetivo:/ })).not.toBeInTheDocument();
  });
  it("omite una insignia si el objetivo ya no existe", () => {
    render(<MemoryRouter><TaskCard task={{ ...task, goal_id: "missing" }} timezone="UTC" onEdit={vi.fn()} onDelete={vi.fn(async () => undefined)} onMove={vi.fn()} /></MemoryRouter>);
    expect(screen.queryByRole("link", { name: /Objetivo:/ })).not.toBeInTheDocument();
  });
});
