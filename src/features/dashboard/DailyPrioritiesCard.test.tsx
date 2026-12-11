import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyPriority } from "@/features/priorities/types";
import type { Task } from "@/features/tasks/types";
import { getTodayISO } from "@/lib/date";
import { AppError } from "@/lib/errors/AppError";

const mocked = vi.hoisted(() => ({
  listPriorities: vi.fn(), addPriority: vi.fn(), removePriority: vi.fn(), reorderPriorities: vi.fn(),
  listTasks: vi.fn(), createTask: vi.fn(), updateTask: vi.fn(), deleteTask: vi.fn(), moveTask: vi.fn(),
  profile: { isPending: false, isError: false, data: { default_workspace_id: "workspace-1", timezone: "UTC" } },
}));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocked.profile }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: mocked }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocked }));

import { DailyPrioritiesCard } from "@/features/dashboard/DailyPrioritiesCard";
import { TaskBoard } from "@/features/tasks/components/TaskBoard";

const workspaceId = "workspace-1";
const today = getTodayISO("UTC");
const task = (id: string, title: string, status: Task["status"] = "todo"): Task => ({
  id, workspace_id: workspaceId, title, description: null, status, priority: "medium", due_date: null,
  completed_at: status === "done" ? "2026-12-10T10:00:00.000Z" : null, position: Number(id.replace(/\D/g, "")) * 1024 || 1024,
  source_inbox_item_id: null, created_at: "2026-12-10T00:00:00.000Z", updated_at: "2026-12-10T00:00:00.000Z",
});
const priority = (id: string, taskId: string, slot: number): DailyPriority => ({ id, taskId, date: today, slot, createdAt: "2026-12-10T00:00:00.000Z" });

function renderCard(tasks: Task[] = [], priorities: DailyPriority[] = [], client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  client.setQueryData(["tasks", workspaceId], tasks);
  client.setQueryData(["priorities", workspaceId, today, today], priorities);
  const result = render(<QueryClientProvider client={client}><MemoryRouter><DailyPrioritiesCard /></MemoryRouter></QueryClientProvider>);
  return { ...result, client };
}

describe("DailyPrioritiesCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocked.profile = { isPending: false, isError: false, data: { default_workspace_id: workspaceId, timezone: "UTC" } };
    mocked.listTasks.mockResolvedValue([]);
    mocked.listPriorities.mockResolvedValue([]);
    mocked.addPriority.mockImplementation(async input => priority("p-new", input.taskId, input.slot ?? 1));
    mocked.removePriority.mockResolvedValue(undefined);
    mocked.reorderPriorities.mockImplementation(async input => input.orderedIds.map((id: string, index: number) => priority(id, `task-${index + 1}`, index + 1)));
    mocked.moveTask.mockImplementation(async input => ({ ...task(input.id, "Tarea"), status: input.status, completed_at: input.status === "done" ? "2026-12-10T10:00:00.000Z" : null, position: input.position }));
  });

  it("renderiza cero prioridades y conserva los tres espacios disponibles", () => {
    renderCard([task("task-1", "Pendiente")]);
    expect(screen.getByRole("heading", { name: "Prioridades de hoy" })).toBeInTheDocument();
    expect(screen.getAllByText("Espacio disponible")).toHaveLength(3);
    expect(screen.getAllByRole("button", { name: "Elegir tarea" })).toHaveLength(3);
  });

  it("renderiza una prioridad y conserva dos espacios disponibles", () => {
    renderCard([task("task-1", "Preparar propuesta")], [priority("p1", "task-1", 1)]);
    expect(screen.getByText("Preparar propuesta")).toBeInTheDocument();
    expect(screen.getAllByText("Espacio disponible")).toHaveLength(2);
  });

  it("renderiza tres prioridades y oculta Elegir tarea", () => {
    renderCard([task("task-1", "Uno"), task("task-2", "Dos"), task("task-3", "Tres")], [priority("p1", "task-1", 1), priority("p2", "task-2", 2), priority("p3", "task-3", 3)]);
    expect(screen.getByText("Uno")).toBeInTheDocument();
    expect(screen.getByText("Dos")).toBeInTheDocument();
    expect(screen.getByText("Tres")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Elegir tarea" })).not.toBeInTheDocument();
  });

  it("permite elegir una tarea pero omite las completadas y las ya priorizadas", async () => {
    const user = userEvent.setup();
    const tasks = [task("task-1", "Disponible"), task("task-2", "Ya priorizada"), task("task-3", "Terminada", "done")];
    renderCard(tasks, [priority("p1", "task-2", 1)]);
    await user.click(screen.getAllByRole("button", { name: "Elegir tarea" })[0]!);
    expect(screen.getByRole("searchbox", { name: "Buscar tareas" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Disponible" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ya priorizada" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Terminada" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Disponible" }));
    expect(mocked.addPriority).toHaveBeenCalledWith({ workspaceId, taskId: "task-1", date: today, slot: 2 });
  });

  it("filtra por texto y cierra el selector con Escape", async () => {
    const user = userEvent.setup();
    renderCard([task("task-1", "Informe"), task("task-2", "Llamada")]);
    await user.click(screen.getAllByRole("button", { name: "Elegir tarea" })[0]!);
    await user.type(screen.getByRole("searchbox"), "llam");
    expect(screen.getByRole("button", { name: "Llamada" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Informe" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("limita a ocho las tareas visibles en el selector", async () => {
    const tasks = Array.from({ length: 10 }, (_, index) => task(`task-${index + 1}`, `Tarea ${index + 1}`));
    const user = userEvent.setup();
    renderCard(tasks);
    await user.click(screen.getAllByRole("button", { name: "Elegir tarea" })[0]!);
    expect(screen.getByRole("list", { name: "Tareas disponibles" }).querySelectorAll("li")).toHaveLength(8);
  });

  it("completa desde la tarjeta y actualiza la caché compartida con el tablero", async () => {
    const current = task("task-1", "Preparar propuesta");
    const done = { ...current, status: "done" as const, completed_at: "2026-12-10T10:00:00.000Z" };
    mocked.moveTask.mockResolvedValue(done);
    mocked.listTasks.mockResolvedValue([done]);
    mocked.listPriorities.mockResolvedValue([priority("p1", current.id, 1)]);
    const { client } = renderCard([current], [priority("p1", current.id, 1)]);
    await userEvent.setup().click(screen.getByRole("checkbox", { name: "Completar Preparar propuesta" }));
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", workspaceId])?.[0]?.status).toBe("done"));
    expect(screen.getByText("Preparar propuesta").className).toContain("line-through");
    expect(mocked.moveTask).toHaveBeenCalledWith(expect.objectContaining({ id: current.id, status: "done" }));
  });

  it("revierte la tarea y anuncia el error si falla al completar", async () => {
    const current = task("task-1", "Completar informe");
    mocked.moveTask.mockRejectedValueOnce(new Error("No se pudo completar"));
    mocked.listTasks.mockResolvedValue([current]);
    mocked.listPriorities.mockResolvedValue([priority("p1", current.id, 1)]);
    const { client } = renderCard([current], [priority("p1", current.id, 1)]);
    await userEvent.setup().click(screen.getByRole("checkbox", { name: "Completar Completar informe" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo completar");
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", workspaceId])?.[0]?.status).toBe("todo"));
    expect(screen.getByRole("checkbox", { name: "Completar Completar informe" })).not.toBeChecked();
  });

  it("refleja en la tarjeta una tarea completada desde Kanban", async () => {
    const current = task("task-1", "Llamar al proveedor");
    const done = { ...current, status: "done" as const, completed_at: "2026-12-10T10:00:00.000Z" };
    mocked.moveTask.mockResolvedValue(done);
    mocked.listTasks.mockResolvedValue([done]);
    mocked.listPriorities.mockResolvedValue([priority("p1", current.id, 1)]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    client.setQueryData(["tasks", workspaceId], [current]);
    client.setQueryData(["priorities", workspaceId, today, today], [priority("p1", current.id, 1)]);
    render(<QueryClientProvider client={client}><MemoryRouter><><DailyPrioritiesCard /><TaskBoard workspaceId={workspaceId} timezone="UTC" /></></MemoryRouter></QueryClientProvider>);
    fireEvent.change(screen.getByLabelText("Mover tarea a"), { target: { value: "done" } });
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Completar Llamar al proveedor" })).toBeChecked());
    expect(screen.getAllByText("Llamar al proveedor")[0]?.className).toContain("line-through");
  });

  it("quita una prioridad", async () => {
    const user = userEvent.setup();
    renderCard([task("task-1", "Quitarme")], [priority("p1", "task-1", 1)]);
    await user.click(screen.getByRole("button", { name: "Quitar Quitarme" }));
    await waitFor(() => expect(mocked.removePriority).toHaveBeenCalledWith("p1"));
  });

  it("reordena prioridades al subir y bajar", async () => {
    const user = userEvent.setup();
    mocked.listPriorities.mockResolvedValue([priority("p2", "task-2", 1), priority("p1", "task-1", 2)]);
    renderCard([task("task-1", "Primera"), task("task-2", "Segunda")], [priority("p1", "task-1", 1), priority("p2", "task-2", 2)]);
    await user.click(screen.getByRole("button", { name: "Bajar Primera" }));
    await waitFor(() => expect(mocked.reorderPriorities).toHaveBeenCalledWith({ workspaceId, date: today, orderedIds: ["p2", "p1"] }));
    await user.click(screen.getByRole("button", { name: "Subir Primera" }));
    await waitFor(() => expect(mocked.reorderPriorities).toHaveBeenCalledTimes(2));
  });

  it("contiene el error de consulta y permite reintentar", async () => {
    mocked.listPriorities.mockRejectedValueOnce(new Error("daily_priorities no disponible"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    client.setQueryData(["tasks", workspaceId], [task("task-1", "Tarea visible")]);
    render(<QueryClientProvider client={client}><MemoryRouter><DailyPrioritiesCard /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByRole("alert")).toHaveTextContent("La tabla daily_priorities puede no estar disponible todavía");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.getByText("Prioridades de hoy")).toBeInTheDocument();
  });

  it("muestra el error de mutación y revierte la prioridad optimista", async () => {
    const user = userEvent.setup();
    mocked.addPriority.mockRejectedValueOnce(new AppError("priorities_full", "Ya tienes tres prioridades para este día."));
    const { client } = renderCard([task("task-1", "Propuesta")]);
    await user.click(screen.getAllByRole("button", { name: "Elegir tarea" })[0]!);
    await user.click(screen.getByRole("button", { name: "Propuesta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Ya tienes tres prioridades para hoy.");
    await waitFor(() => expect(client.getQueryData<DailyPriority[]>(["priorities", workspaceId, today, today])).toEqual([]));
  });

  it.each([
    ["priorities_full", "Ya tienes tres prioridades para hoy."],
    ["priority_conflict", "Ese lugar ya fue ocupado."],
    ["priority_duplicate", "Esa tarea ya es una prioridad de hoy."],
    ["priority_task_done", "No se puede priorizar una tarea completada."],
  ])("muestra el mensaje de servicio para %s en una alerta", async (code, message) => {
    const user = userEvent.setup();
    mocked.addPriority.mockRejectedValueOnce(new AppError(code, "Error de servicio"));
    renderCard([task("task-1", "Propuesta")]);
    await user.click(screen.getAllByRole("button", { name: "Elegir tarea" })[0]!);
    await user.click(screen.getByRole("button", { name: "Propuesta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("muestra el estado sin tareas elegibles con enlace a Tareas", () => {
    renderCard([task("task-1", "Ya completada", "done")]);
    expect(screen.getByText(/No tienes tareas pendientes/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tareas" })).toHaveAttribute("href", "/tareas");
  });

  it("muestra el día completado con el texto según la cantidad de prioridades", () => {
    const empty = renderCard([]);
    expect(screen.queryByText("¡Tres de tres! Día completado")).not.toBeInTheDocument();
    expect(screen.queryByText("¡Día completado!")).not.toBeInTheDocument();
    empty.unmount();
    const done = task("task-1", "Lista", "done");
    renderCard([done], [priority("p1", done.id, 1)]);
    expect(screen.getByText("¡Día completado!")).toBeInTheDocument();
    expect(screen.queryByText("¡Tres de tres! Día completado")).not.toBeInTheDocument();
  });

  it("usa el mensaje de tres de tres cuando se completan tres prioridades", () => {
    const tasks = [task("task-1", "Uno", "done"), task("task-2", "Dos", "done"), task("task-3", "Tres", "done")];
    renderCard(tasks, tasks.map((item, index) => priority(`p${index + 1}`, item.id, index + 1)));
    expect(screen.getByText("¡Tres de tres! Día completado")).toBeInTheDocument();
    expect(screen.queryByText("¡Día completado!")).not.toBeInTheDocument();
  });
});
