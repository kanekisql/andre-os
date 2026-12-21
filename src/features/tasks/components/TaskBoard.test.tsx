import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskBoard, TaskLimitNotice } from "@/features/tasks/components/TaskBoard";
import type { Task } from "@/features/tasks/types";
import type { Goal } from "@/features/goals/types";

const mocked = vi.hoisted(() => ({
  listTasks: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
  moveTask: vi.fn(),
  listGoals: vi.fn(),
}));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocked }));
vi.mock("@/features/goals/services/goalService", () => ({ goalService: { listGoals: mocked.listGoals } }));
vi.mock("@/features/tasks/components/TaskCard", () => ({
  TaskCard: ({ task, onEdit, onDelete, onMove, isMoving, disableDrag, onDragStartTask, onDragEndTask }: {
    task: Task;
    onEdit: () => void;
    onDelete: () => Promise<void>;
    onMove: (status: Task["status"]) => void;
    isMoving: boolean;
    disableDrag?: boolean;
    onDragStartTask: (taskId: string) => void;
    onDragEndTask: () => void;
  }) => {
    const [confirming, setConfirming] = useState(false);
    function startDrag(event: React.DragEvent<HTMLLIElement>) {
      if (confirming || event.currentTarget.draggable === false) return;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", task.id);
      event.dataTransfer.setData("application/x-andre-task-id", task.id);
      onDragStartTask(task.id);
    }
    return (
      <li
        data-task-card="true"
        data-task-id={task.id}
        draggable={!confirming && !isMoving && !disableDrag}
        onDragStart={startDrag}
        onDragEnd={onDragEndTask}
      >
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
const goalId = "123e4567-e89b-42d3-a456-426614174020";
const makeGoal = (id = goalId): Goal => ({ id, workspaceId, createdBy: "user-1", title: "Proyecto anual", description: null, category: "Trabajo", startDate: "2026-01-01", targetDate: null, status: "active", completedAt: null, archivedAt: null, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" });
function makeDataTransfer(): DataTransfer {
  const values = new Map<string, string>();
  const types: string[] = [];
  return {
    effectAllowed: "all",
    dropEffect: "none",
    types,
    setData(type: string, value: string) {
      values.set(type, value);
      if (!types.includes(type)) types.push(type);
    },
    getData: (type: string) => values.get(type) ?? "",
    clearData: (type?: string) => {
      if (type) values.delete(type);
      else values.clear();
    },
  } as unknown as DataTransfer;
}

function setCardRect(card: Element, top: number, height: number) {
  vi.spyOn(card, "getBoundingClientRect").mockReturnValue({
    top,
    height,
    bottom: top + height,
    left: 0,
    right: 200,
    width: 200,
    x: 0,
    y: top,
    toJSON: () => ({}),
  } as DOMRect);
}

function dragAndDrop(taskIdToMove: string, status: Task["status"], clientY: number) {
  const card = document.querySelector(`[data-task-id="${taskIdToMove}"]`);
  if (!card) throw new Error(`No se encontró la tarjeta ${taskIdToMove}`);
  const dataTransfer = makeDataTransfer();
  const column = screen.getByRole("region", { name: status === "todo" ? "Pendientes" : status === "in_progress" ? "En proceso" : "Completadas" });

  dispatchDrag(card, "dragstart", dataTransfer);
  dispatchDrag(column, "dragenter", dataTransfer, clientY);
  dispatchDrag(column, "dragover", dataTransfer, clientY);
  dispatchDrag(column, "drop", dataTransfer, clientY);
  dispatchDrag(card, "dragend", dataTransfer);
  return dataTransfer;
}

function dispatchDrag(target: Element, type: string, dataTransfer: DataTransfer, clientY = 0) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    dataTransfer: { value: dataTransfer },
    clientY: { value: clientY },
  });
  fireEvent(target, event);
}
function makeTask(id: string, status: Task["status"] = "todo", position = 1024): Task {
  return {
    id: id === "task-1" ? taskId : id, workspace_id: workspaceId, title: `Tarea ${id}`, description: null, status, priority: "medium",
    due_date: null, completed_at: status === "done" ? "2026-01-02T00:00:00Z" : null, position,
    source_inbox_item_id: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  };
}

function renderBoard(initialEntry = "/tareas") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[initialEntry]}><><TaskBoard workspaceId={workspaceId} timezone="America/Lima" /><LocationText /></></MemoryRouter></QueryClientProvider>);
  return { client, ...view };
}

function LocationText() {
  const location = useLocation();
  return <span data-testid="location">{location.pathname}{location.search}</span>;
}

describe("tablero de tareas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocked.listTasks.mockResolvedValue([]);
    mocked.createTask.mockImplementation(async () => makeTask("created"));
    mocked.updateTask.mockImplementation(async input => ({ ...makeTask("task-1"), title: input.title ?? "Tarea task-1" }));
    mocked.deleteTask.mockResolvedValue(undefined);
    mocked.moveTask.mockImplementation(async input => makeTask("task-1", input.status, input.position));
    mocked.listGoals.mockResolvedValue([]);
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

  it("arrastra una tarea al final de otra columna y anuncia el movimiento", async () => {
    const moving = makeTask("task-1");
    const destination = makeTask("destination", "in_progress", 2048);
    const moved = makeTask("task-1", "in_progress", 3072);
    mocked.listTasks.mockReset().mockResolvedValueOnce([moving, destination]).mockResolvedValue([destination, moved]);
    mocked.moveTask.mockResolvedValue(moved);
    renderBoard();
    await screen.findByRole("heading", { name: "Tarea task-1" });
    setCardRect(document.querySelector('[data-task-id="destination"]')!, 100, 50);

    dragAndDrop(taskId, "in_progress", 200);

    await waitFor(() => expect(mocked.moveTask).toHaveBeenCalledWith({ id: taskId, status: "in_progress", position: 3072 }));
    expect(await screen.findByText("Tarea movida a En proceso")).toBeInTheDocument();
  });

  it("arrastra entre dos tarjetas y calcula una posición intermedia", async () => {
    const moving = makeTask("task-1");
    const first = makeTask("first", "in_progress", 1024);
    const second = makeTask("second", "in_progress", 3072);
    const placed = makeTask("task-1", "in_progress", 2048);
    mocked.listTasks.mockReset().mockResolvedValueOnce([moving, first, second]).mockResolvedValue([first, placed, second]);
    mocked.moveTask.mockResolvedValue(placed);
    renderBoard();
    await screen.findByRole("heading", { name: "Tarea task-1" });
    setCardRect(document.querySelector('[data-task-id="first"]')!, 100, 50);
    setCardRect(document.querySelector('[data-task-id="second"]')!, 175, 50);

    dragAndDrop(taskId, "in_progress", 150);

    await waitFor(() => expect(mocked.moveTask).toHaveBeenCalledWith({ id: taskId, status: "in_progress", position: 2048 }));
  });

  it("resalta la columna y muestra el indicador de inserción mientras se arrastra", async () => {
    const moving = makeTask("task-1");
    const destination = makeTask("destination", "in_progress", 2048);
    const moved = makeTask("task-1", "in_progress", 3072);
    mocked.listTasks.mockReset().mockResolvedValueOnce([moving, destination]).mockResolvedValue([destination, moved]);
    mocked.moveTask.mockResolvedValue(moved);
    renderBoard();
    await screen.findByRole("heading", { name: "Tarea task-1" });
    setCardRect(document.querySelector('[data-task-id="destination"]')!, 100, 50);
    const sourceCard = document.querySelector(`[data-task-id="${taskId}"]`)!;
    const destinationColumn = screen.getByRole("region", { name: "En proceso" });
    const dataTransfer = makeDataTransfer();

    dispatchDrag(sourceCard, "dragstart", dataTransfer);
    dispatchDrag(destinationColumn, "dragenter", dataTransfer, 200);
    dispatchDrag(destinationColumn, "dragover", dataTransfer, 200);

    expect(destinationColumn).toHaveClass("ring-2", "ring-brand/40");
    expect(destinationColumn.querySelector('ul > li[aria-hidden="true"]')).toBeInTheDocument();
    dispatchDrag(destinationColumn, "drop", dataTransfer, 200);
    dispatchDrag(sourceCard, "dragend", dataTransfer);
    await waitFor(() => expect(mocked.moveTask).toHaveBeenCalledTimes(1));
  });

  it("reordena dentro de la misma columna", async () => {
    const first = makeTask("first", "todo", 1024);
    const middle = makeTask("task-1", "todo", 2048);
    const last = makeTask("last", "todo", 3072);
    const moved = makeTask("task-1", "todo", 512);
    mocked.listTasks.mockReset().mockResolvedValueOnce([first, middle, last]).mockResolvedValue([moved, first, last]);
    mocked.moveTask.mockResolvedValue(moved);
    renderBoard();
    await screen.findByRole("heading", { name: "Tarea task-1" });
    setCardRect(document.querySelector('[data-task-id="first"]')!, 100, 50);

    dragAndDrop(taskId, "todo", 50);

    await waitFor(() => expect(mocked.moveTask).toHaveBeenCalledWith({ id: taskId, status: "todo", position: 512 }));
  });

  it("no llama al servicio al soltar la tarjeta donde ya estaba", async () => {
    const first = makeTask("first", "todo", 1024);
    const middle = makeTask("task-1", "todo", 2048);
    const last = makeTask("last", "todo", 3072);
    mocked.listTasks.mockResolvedValue([first, middle, last]);
    renderBoard();
    await screen.findByRole("heading", { name: "Tarea task-1" });
    setCardRect(document.querySelector('[data-task-id="first"]')!, 100, 50);
    setCardRect(document.querySelector(`[data-task-id="${taskId}"]`)!, 175, 50);
    setCardRect(document.querySelector('[data-task-id="last"]')!, 250, 50);

    dragAndDrop(taskId, "todo", 200);

    expect(mocked.moveTask).not.toHaveBeenCalled();
  });

  it("completa optimistamente, ajusta contadores y registra completed_at", async () => {
    const initial = makeTask("task-1");
    let finish!: (task: Task) => void;
    mocked.listTasks.mockResolvedValue([initial]);
    mocked.moveTask.mockImplementationOnce(() => new Promise<Task>(resolve => { finish = resolve; }));
    const { client } = renderBoard();
    await screen.findByRole("heading", { name: "Tarea task-1" });

    dragAndDrop(taskId, "done", 200);
    await waitFor(() => expect(mocked.moveTask).toHaveBeenCalled());
    const optimistic = client.getQueryData<Task[]>(["tasks", workspaceId])?.find(task => task.id === taskId);
    expect(optimistic?.status).toBe("done");
    expect(optimistic?.completed_at).toEqual(expect.any(String));
    expect(within(screen.getByRole("region", { name: "Pendientes" })).getByLabelText("0 tareas")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Completadas" })).getByLabelText("1 tareas")).toBeInTheDocument();
    const movingCard = document.querySelector(`[data-task-id="${taskId}"]`)!;
    expect(movingCard).toHaveAttribute("draggable", "false");
    const secondTransfer = makeDataTransfer();
    const completedColumn = screen.getByRole("region", { name: "Completadas" });
    dispatchDrag(movingCard, "dragstart", secondTransfer);
    dispatchDrag(completedColumn, "dragover", secondTransfer, 200);
    dispatchDrag(completedColumn, "drop", secondTransfer, 200);
    expect(mocked.moveTask).toHaveBeenCalledTimes(1);

    await finish(optimistic!);
  });

  it("revierte un movimiento fallido, muestra el error y permite cerrarlo", async () => {
    const initial = makeTask("task-1");
    mocked.listTasks.mockResolvedValue([initial]);
    mocked.moveTask.mockRejectedValueOnce(new Error("falló el movimiento"));
    renderBoard();
    await screen.findByRole("heading", { name: "Tarea task-1" });

    dragAndDrop(taskId, "in_progress", 200);

    expect(await screen.findAllByText("Ocurrió un error. Inténtalo de nuevo.")).toHaveLength(2);
    expect(within(screen.getByRole("list", { name: "Tareas Pendientes" })).getByRole("heading", { name: "Tarea task-1" })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ignora drops externos que no llevan el tipo de dato de tarea", async () => {
    mocked.listTasks.mockResolvedValue([makeTask("task-1")]);
    renderBoard();
    await screen.findByRole("heading", { name: "Tarea task-1" });
    const column = screen.getByRole("region", { name: "En proceso" });
    const external = makeDataTransfer();
    external.setData("text/plain", "archivo-externo");

    fireEvent.dragOver(column, { dataTransfer: external, clientY: 20 });
    fireEvent.drop(column, { dataTransfer: external, clientY: 20 });

    expect(mocked.moveTask).not.toHaveBeenCalled();
  });

  it("usa la misma planificación del selector y mueve al final de la columna", async () => {
    const moving = makeTask("task-1");
    const destination = makeTask("destination", "in_progress", 2048);
    const moved = makeTask("task-1", "in_progress", 3072);
    mocked.listTasks.mockReset().mockResolvedValueOnce([moving, destination]).mockResolvedValue([destination, moved]);
    mocked.moveTask.mockResolvedValue(moved);
    renderBoard();
    const user = userEvent.setup();
    const title = await screen.findByRole("heading", { name: "Tarea task-1" });
    await user.selectOptions(within(title.closest("li")!).getByRole("combobox", { name: "Mover tarea a" }), "in_progress");

    await waitFor(() => expect(mocked.moveTask).toHaveBeenCalledTimes(1));
    expect(mocked.moveTask).toHaveBeenCalledWith({ id: taskId, status: "in_progress", position: 3072 });
    expect(await screen.findByText("Tarea movida a En proceso")).toBeInTheDocument();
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

  it("restaura el filtro por objetivo desde la URL y desactiva el arrastre mientras filtra", async () => {
    mocked.listGoals.mockResolvedValue([makeGoal()]);
    mocked.listTasks.mockResolvedValue([{ ...makeTask("task-linked"), goal_id: goalId }, makeTask("task-free")]);
    renderBoard(`/tareas?objetivo=${goalId}`);
    expect(await screen.findByRole("heading", { name: "Tarea task-linked" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tarea task-free" })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Objetivo" })).toHaveValue(goalId);
    expect(screen.getByTestId("location")).toHaveTextContent(`/tareas?objetivo=${goalId}`);
    await waitFor(() => expect(document.body.textContent).toContain("Quita el filtro para reordenar"));
    expect(document.querySelector(`[data-task-id="task-linked"]`)).toHaveAttribute("draggable", "false");
  });

  it("normaliza a todos un filtro de objetivo inválido en la URL", async () => {
    mocked.listGoals.mockResolvedValue([makeGoal()]);
    mocked.listTasks.mockResolvedValue([{ ...makeTask("task-linked"), goal_id: goalId }, makeTask("task-free")]);
    renderBoard("/tareas?objetivo=desconocido");
    expect(await screen.findByRole("heading", { name: "Tarea task-linked" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tarea task-free" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/tareas"));
  });
});
