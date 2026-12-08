import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InboxItem } from "@/features/inbox/types";
import type { Task } from "@/features/tasks/types";
import { AppError } from "@/lib/errors/AppError";

const memory = vi.hoisted(() => ({
  ideas: [] as InboxItem[],
  tasks: [] as Task[],
  failMove: false,
  listTasksCalls: [] as string[],
}));

vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: {
  listInboxItems: async ({ workspaceId }: { workspaceId: string }) => ({
    items: memory.ideas.filter(idea => idea.workspace_id === workspaceId), nextCursor: null,
  }),
  countInboxItems: async ({ workspaceId }: { workspaceId: string }) => memory.ideas.filter(idea => idea.workspace_id === workspaceId).length,
} }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: {
  listTasks: async ({ workspaceId }: { workspaceId: string }) => {
    memory.listTasksCalls.push(workspaceId);
    return memory.tasks.filter(task => task.workspace_id === workspaceId);
  },
  createTask: async (input: { workspaceId: string; title: string; description: string | null; status: Task["status"]; priority: Task["priority"]; sourceInboxItemId: string }) => {
    if (input.sourceInboxItemId && memory.tasks.some(task => task.source_inbox_item_id === input.sourceInboxItemId)) {
      throw new AppError("task_already_exists", "Esta idea ya se convirtió en tarea.");
    }
    const now = new Date().toISOString();
    const task: Task = {
      id: crypto.randomUUID(), workspace_id: input.workspaceId, title: input.title, description: input.description,
      status: input.status, priority: input.priority, due_date: null, completed_at: input.status === "done" ? now : null,
      position: Math.max(0, ...memory.tasks.filter(item => item.workspace_id === input.workspaceId && item.status === input.status).map(item => item.position)) + 1024,
      source_inbox_item_id: input.sourceInboxItemId ?? null, created_at: now, updated_at: now,
    };
    memory.tasks.push(task);
    return task;
  },
  moveTask: async (input: { id: string; status: Task["status"]; position: number }) => {
    if (memory.failMove) throw new Error("falló moveTask");
    const task = memory.tasks.find(item => item.id === input.id);
    if (!task) throw new Error("No existe la tarea.");
    Object.assign(task, { status: input.status, position: input.position, completed_at: input.status === "done" ? task.completed_at ?? new Date().toISOString() : null });
    return { ...task };
  },
  deleteTask: async (id: string) => { memory.tasks = memory.tasks.filter(task => task.id !== id); },
  updateTask: async () => { throw new Error("updateTask no esperado"); },
} }));

import { InboxList } from "@/features/inbox/components/InboxList";
import { TaskBoard } from "@/features/tasks/components/TaskBoard";

const workspaceA = "550e8400-e29b-41d4-a716-446655440000";
const workspaceB = "550e8400-e29b-41d4-a716-446655440001";
const ideaId = "00000000-0000-4000-8000-000000000001";

function makeIdea(workspaceId = workspaceA): InboxItem {
  return { id: ideaId, workspace_id: workspaceId, content: "Preparar propuesta\nCon alcance inicial", source: "text", created_at: "2026-11-22T12:00:00Z" };
}

function makeDataTransfer(): DataTransfer {
  const values = new Map<string, string>();
  const types: string[] = [];
  return {
    effectAllowed: "all", dropEffect: "none", types,
    setData(type: string, value: string) { values.set(type, value); if (!types.includes(type)) types.push(type); },
    getData: (type: string) => values.get(type) ?? "", clearData: (type?: string) => { if (type) values.delete(type); else values.clear(); },
  } as unknown as DataTransfer;
}

function drag(target: Element, type: string, transfer: DataTransfer, clientY = 0) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, { dataTransfer: { value: transfer }, clientY: { value: clientY } });
  fireEvent(target, event);
}

function renderFlow(initial = "/bandeja", workspaceId = workspaceA) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 5 * 60_000 }, mutations: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[initial]}><Routes>
    <Route path="/bandeja" element={<><Link to="/tareas">Ir a Tareas</Link><InboxList workspaceId={workspaceId} timezone="UTC" /></>} />
    <Route path="/tareas" element={<><Link to="/bandeja">Ir a Bandeja</Link><TaskBoard workspaceId={workspaceId} timezone="UTC" /></>} />
  </Routes></MemoryRouter></QueryClientProvider>);
  return { client, ...view };
}

function taskCard(title: string): HTMLElement {
  const heading = screen.getByRole("heading", { name: title });
  const card = heading.closest("li");
  if (!card) throw new Error(`No existe la tarjeta ${title}`);
  return card;
}

describe("flujo completo de Fase 3: Bandeja y tareas", () => {
  beforeEach(() => {
    memory.ideas = [makeIdea()];
    memory.tasks = [];
    memory.failMove = false;
    memory.listTasksCalls = [];
  });

  it("convierte una idea y la muestra en Bandeja y Pendientes con su vínculo", async () => {
    const user = userEvent.setup();
    renderFlow();
    await screen.findByText(/Preparar propuesta/);
    await user.click(screen.getByRole("button", { name: "Convertir en tarea" }));
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    expect(await screen.findByText("Convertida · Pendientes")).toBeInTheDocument();
    expect(screen.getByText("Mostrando 1 de 1")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Ver en Tareas" }));
    expect(await screen.findByRole("heading", { name: "Preparar propuesta" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Desde la Bandeja" })).toBeInTheDocument();
  });

  it("arrastra una tarea a En proceso y sincroniza la insignia de la idea", async () => {
    const user = userEvent.setup();
    renderFlow();
    await user.click(await screen.findByRole("button", { name: "Convertir en tarea" }));
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    await user.click(await screen.findByRole("link", { name: "Ver en Tareas" }));
    const card = taskCard("Preparar propuesta");
    const transfer = makeDataTransfer();
    drag(card, "dragstart", transfer);
    const column = screen.getByRole("region", { name: "En proceso" });
    drag(column, "dragover", transfer, 100);
    drag(column, "drop", transfer, 100);
    drag(card, "dragend", transfer);
    await waitFor(() => expect(screen.getByRole("list", { name: "Tareas En proceso" })).toContainElement(screen.getByRole("heading", { name: "Preparar propuesta" })));
    await user.click(screen.getByRole("link", { name: "Desde la Bandeja" }));
    expect(await screen.findByText("Convertida · En proceso")).toBeInTheDocument();
  });

  it("completa, actualiza contadores y reabre la tarea limpiando completed_at", async () => {
    const user = userEvent.setup();
    renderFlow();
    await user.click(await screen.findByRole("button", { name: "Convertir en tarea" }));
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    await user.click(await screen.findByRole("link", { name: "Ver en Tareas" }));
    const card = taskCard("Preparar propuesta");
    const transfer = makeDataTransfer();
    drag(card, "dragstart", transfer);
    drag(screen.getByRole("region", { name: "Completadas" }), "drop", transfer, 100);
    drag(card, "dragend", transfer);
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Completadas" })).getByLabelText("1 tareas")).toBeInTheDocument());
    expect(memory.tasks[0].completed_at).not.toBeNull();
    await user.selectOptions(within(taskCard("Preparar propuesta")).getByRole("combobox", { name: "Mover tarea a" }), "todo");
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Pendientes" })).getByLabelText("1 tareas")).toBeInTheDocument());
    expect(within(screen.getByRole("region", { name: "Completadas" })).getByLabelText("0 tareas")).toBeInTheDocument();
    expect(memory.tasks[0].completed_at).toBeNull();
  });

  it("elimina con confirmación y permite convertir de nuevo la idea", async () => {
    const user = userEvent.setup();
    renderFlow("/bandeja");
    await user.click(await screen.findByRole("button", { name: "Convertir en tarea" }));
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    await user.click(await screen.findByRole("link", { name: "Ver en Tareas" }));
    await user.click(await screen.findByRole("button", { name: "Eliminar tarea" }));
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await user.click(screen.getByRole("link", { name: "Ir a Bandeja" }));
    expect(await screen.findByRole("button", { name: "Convertir en tarea" })).toBeInTheDocument();
  });

  it("aísla workspaces y vuelve a consultar al limpiar la caché", async () => {
    const { client } = renderFlow("/tareas");
    await screen.findByText("Aún no tienes tareas");
    memory.tasks.push({ id: "00000000-0000-4000-8000-000000000002", workspace_id: workspaceA, title: "Solo A", description: null, status: "todo", priority: "medium", due_date: null, completed_at: null, position: 1024, source_inbox_item_id: null, created_at: "2026-11-22T12:00:00Z", updated_at: "2026-11-22T12:00:00Z" });
    client.clear();
    await waitFor(() => expect(memory.listTasksCalls).toContain(workspaceA));
    expect(screen.queryByRole("heading", { name: "Solo A" })).not.toBeInTheDocument();
    client.setQueryData(["tasks", workspaceB], [] as Task[]);
    expect(client.getQueryData(["tasks", workspaceB])).toEqual([]);
    expect(client.getQueryData(["tasks", workspaceA])).toBeUndefined();
  });

  it("revierte un movimiento fallido y presenta alerta cerrable del tablero", async () => {
    const user = userEvent.setup();
    renderFlow();
    await user.click(await screen.findByRole("button", { name: "Convertir en tarea" }));
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    await user.click(await screen.findByRole("link", { name: "Ver en Tareas" }));
    memory.failMove = true;
    await user.selectOptions(within(taskCard("Preparar propuesta")).getByRole("combobox", { name: "Mover tarea a" }), "in_progress");
    expect((await screen.findAllByText("Ocurrió un error. Inténtalo de nuevo.")).length).toBeGreaterThan(0);
    expect(await screen.findByRole("list", { name: "Tareas Pendientes" })).toHaveTextContent("Preparar propuesta");
    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("recupera el vínculo tras un duplicado 23505 al refrescar la idea", async () => {
    const user = userEvent.setup();
    renderFlow();
    await screen.findByRole("button", { name: "Convertir en tarea" });
    await user.click(screen.getByRole("button", { name: "Convertir en tarea" }));
    memory.tasks = [{ id: "00000000-0000-4000-8000-000000000003", workspace_id: workspaceA, title: "Ya creada", description: null, status: "todo", priority: "medium", due_date: null, completed_at: null, position: 1024, source_inbox_item_id: ideaId, created_at: "2026-11-22T12:00:00Z", updated_at: "2026-11-22T12:00:00Z" }];
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    expect(await screen.findByText("Esta idea ya se convirtió en tarea.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(await screen.findByText("Convertida · Pendientes")).toBeInTheDocument();
  });

  it("conserva el texto de edición mientras otra tarea cambia de columna", async () => {
    const user = userEvent.setup();
    memory.tasks.push({ id: "00000000-0000-4000-8000-000000000004", workspace_id: workspaceA, title: "Editar aquí", description: null, status: "todo", priority: "medium", due_date: null, completed_at: null, position: 2048, source_inbox_item_id: null, created_at: "2026-11-22T12:00:00Z", updated_at: "2026-11-22T12:00:00Z" });
    memory.tasks.push({ id: "00000000-0000-4000-8000-000000000005", workspace_id: workspaceA, title: "Preparar propuesta", description: null, status: "todo", priority: "medium", due_date: null, completed_at: null, position: 1024, source_inbox_item_id: ideaId, created_at: "2026-11-22T12:00:00Z", updated_at: "2026-11-22T12:00:00Z" });
    renderFlow("/tareas");
    await screen.findByRole("heading", { name: "Editar aquí" });
    await user.click(within(taskCard("Editar aquí")).getByRole("button", { name: "Editar tarea" }));
    const title = screen.getByLabelText("Título");
    await user.clear(title);
    await user.type(title, "Texto sin guardar");
    const transfer = makeDataTransfer();
    const movingCard = taskCard("Preparar propuesta");
    drag(movingCard, "dragstart", transfer);
    drag(screen.getByRole("region", { name: "En proceso" }), "drop", transfer, 100);
    drag(movingCard, "dragend", transfer);
    expect(screen.getByLabelText("Título")).toHaveValue("Texto sin guardar");
  });
});
