import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskBoard, TaskLimitNotice } from "@/features/tasks/components/TaskBoard";
import type { Task } from "@/features/tasks/types";

const mocked = vi.hoisted(() => ({
  listTasks: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
  moveTask: vi.fn(),
}));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocked }));
vi.mock("@/features/tasks/components/TaskCard", () => ({
  TaskCard: ({ task, onEdit, onDelete, onMove }: {
    task: Task;
    onEdit: () => void;
    onDelete: () => Promise<void>;
    onMove: (status: Task["status"]) => void;
  }) => {
    const [confirming, setConfirming] = useState(false);
    return (
      <li>
        <h3>{task.title}</h3>
        <button type="button" aria-label="Editar tarea" onClick={onEdit}>Editar tarea</button>
        <button type="button" aria-label="Eliminar tarea" onClick={() => setConfirming(true)}>Eliminar tarea</button>
        <select aria-label="Mover tarea a" value="" onChange={event => onMove(event.target.value as Task["status"])}>
          <option value="">Mover a</option>
          <option value="todo">Pendientes</option>
          <option value="in_progress">En proceso</option>
          <option value="done">Completadas</option>
        </select>
        {confirming && <div><button type="button" onClick={() => setConfirming(false)}>Cancelar</button><button type="button" onClick={() => void onDelete().catch(() => undefined)}>Eliminar</button></div>}
      </li>
    );
  },
}));

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const taskId = "123e4567-e89b-42d3-a456-426614174010";
function makeTask(id: string, status: Task["status"] = "todo", position = 1024): Task {
  return {
    id: id === "task-1" ? taskId : id, workspace_id: workspaceId, title: `Tarea ${id}`, description: null, status, priority: "medium",
    due_date: null, completed_at: status === "done" ? "2026-01-02T00:00:00Z" : null, position,
    source_inbox_item_id: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  };
}

function renderBoard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><TaskBoard workspaceId={workspaceId} timezone="America/Lima" /></QueryClientProvider>);
  return { client, ...view };
}

describe("tablero de tareas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocked.listTasks.mockResolvedValue([]);
    mocked.createTask.mockImplementation(async () => makeTask("created"));
    mocked.updateTask.mockImplementation(async input => ({ ...makeTask("task-1"), title: input.title ?? "Tarea task-1" }));
    mocked.deleteTask.mockResolvedValue(undefined);
    mocked.moveTask.mockImplementation(async input => makeTask("task-1", input.status, input.position));
  });

  it("muestra cargando mientras consulta tareas", () => {
    mocked.listTasks.mockReturnValue(new Promise(() => undefined));
    renderBoard();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando tus tareas");
  });

  it("muestra error y permite reintentar la consulta", async () => {
    mocked.listTasks.mockRejectedValueOnce(new Error("sin conexión")).mockResolvedValueOnce([]);
    renderBoard();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Aún no tienes tareas")).toBeInTheDocument();
    expect(mocked.listTasks).toHaveBeenCalledTimes(2);
  });

  it("muestra EmptyState y las tres columnas con contadores y orden por posición", async () => {
    mocked.listTasks.mockResolvedValue([makeTask("later", "todo", 2048), makeTask("doing", "in_progress", 0), makeTask("first", "todo", 0)]);
    renderBoard();
    expect(await screen.findByText("Tarea first")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Pendientes" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "En proceso" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Completadas" })).toBeInTheDocument();
    const todo = screen.getByRole("list", { name: "Tareas Pendientes" });
    expect(within(todo).getAllByRole("heading", { level: 3 }).map(heading => heading.textContent)).toEqual(["Tarea first", "Tarea later"]);
    expect(screen.getByText("Sin tareas")).toBeInTheDocument();
    expect(screen.queryByText("Aún no tienes tareas")).not.toBeInTheDocument();
  });

  it("muestra vacío total cuando el workspace no tiene tareas", async () => {
    renderBoard();
    expect(await screen.findByText("Aún no tienes tareas")).toBeInTheDocument();
    expect(screen.getByText(/En una fase posterior también podrás convertir ideas de la Bandeja/)).toBeInTheDocument();
  });

  it("crea una tarea que aparece en Pendientes", async () => {
    const user = userEvent.setup();
    mocked.listTasks.mockReset().mockResolvedValueOnce([]).mockResolvedValue([makeTask("created")]);
    renderBoard();
    await screen.findByText("Aún no tienes tareas");
    await user.click(screen.getByRole("button", { name: "Nueva tarea" }));
    await user.type(screen.getByLabelText("Título"), "Nueva desde tablero");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("heading", { name: "Tarea created" })).toBeInTheDocument();
    expect(mocked.createTask).toHaveBeenCalledWith(expect.objectContaining({ title: "Nueva desde tablero", status: "todo" }));
  });

  it("edita y persiste una tarea", async () => {
    const user = userEvent.setup();
    const updated = { ...makeTask("task-1"), title: "Título editado" };
    mocked.listTasks.mockReset().mockResolvedValueOnce([makeTask("task-1")]).mockResolvedValue([updated]);
    mocked.updateTask.mockResolvedValue(updated);
    renderBoard();
    await user.click(await screen.findByRole("button", { name: "Editar tarea" }));
    const title = screen.getByLabelText("Título");
    await user.clear(title);
    await user.type(title, "Título editado");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("heading", { name: "Título editado" })).toBeInTheDocument();
    expect(mocked.updateTask).toHaveBeenCalledWith(expect.objectContaining({ id: taskId, title: "Título editado" }));
  });

  it("mueve entre columnas, añade al final y actualiza los contadores", async () => {
    const moved = makeTask("task-1", "in_progress", 3072);
    mocked.listTasks.mockReset().mockResolvedValueOnce([makeTask("task-1"), makeTask("existing", "in_progress", 2048)])
      .mockResolvedValue([moved, makeTask("existing", "in_progress", 2048)]);
    mocked.moveTask.mockResolvedValue(moved);
    renderBoard();
    const user = userEvent.setup();
    const task = await screen.findByRole("heading", { name: "Tarea task-1" });
    const card = task.closest("li");
    expect(card).not.toBeNull();
    await user.selectOptions(within(card!).getByRole("combobox", { name: "Mover tarea a" }), "in_progress");
    await waitFor(() => expect(mocked.moveTask).toHaveBeenCalledWith({ id: taskId, status: "in_progress", position: 3072 }));
    await waitFor(() => expect(screen.getByRole("list", { name: "Tareas Pendientes" })).toHaveTextContent("Sin tareas"));
    expect(within(screen.getByRole("list", { name: "Tareas En proceso" })).getAllByRole("heading", { level: 3 })).toHaveLength(2);
  });

  it("restaura una tarea y muestra alerta de tablero si falla el borrado", async () => {
    const user = userEvent.setup();
    mocked.listTasks.mockResolvedValue([makeTask("task-1")]);
    mocked.deleteTask.mockRejectedValue(new Error("falló el borrado"));
    renderBoard();
    await user.click(await screen.findByRole("button", { name: "Eliminar tarea" }));
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("Ocurrió un error. Inténtalo de nuevo.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tarea task-1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeInTheDocument();
  });

  it("avisa cuando llega al límite de 500 tareas", async () => {
    const { rerender } = render(<TaskLimitNotice count={499} />);
    expect(screen.queryByText("Mostrando las primeras 500 tareas.")).not.toBeInTheDocument();
    rerender(<TaskLimitNotice count={500} />);
    expect(screen.getByText("Mostrando las primeras 500 tareas.")).toBeInTheDocument();
  });
});
