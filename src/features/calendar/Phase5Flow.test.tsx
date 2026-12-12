import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalendarEvent } from "@/features/calendar/types";
import type { Task } from "@/features/tasks/types";

const TODAY = "2026-12-10";
const WS_A = "550e8400-e29b-41d4-a716-446655440000";
const WS_B = "550e8400-e29b-41d4-a716-446655440001";
const memory = vi.hoisted(() => ({
  tasks: [] as Task[], events: [] as CalendarEvent[], unavailable: false, failCreateEvent: false,
  profile: { isPending: false, isError: false, data: { default_workspace_id: "550e8400-e29b-41d4-a716-446655440000", timezone: "America/Lima" }, refetch: vi.fn() },
}));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => memory.profile }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: {
  listTasks: async ({ workspaceId }: { workspaceId: string }) => memory.tasks.filter(task => task.workspace_id === workspaceId).map(task => ({ ...task })),
  moveTask: async (input: { id: string; status: Task["status"]; position: number }) => {
    const current = memory.tasks.find(task => task.id === input.id);
    if (!current) throw new Error("No existe la tarea.");
    Object.assign(current, { status: input.status, position: input.position, completed_at: input.status === "done" ? current.completed_at ?? new Date().toISOString() : null });
    return { ...current };
  },
  updateTask: async (input: { id: string; dueDate?: string | null }) => {
    const current = memory.tasks.find(task => task.id === input.id);
    if (!current) throw new Error("No existe la tarea.");
    if (input.dueDate !== undefined) current.due_date = input.dueDate;
    return { ...current };
  },
  createTask: async (input: { workspaceId: string; title: string; status: Task["status"]; priority: Task["priority"]; dueDate?: string | null; position?: number }) => {
    const task: Task = { id: `123e4567-e89b-42d3-a456-${String(memory.tasks.length + 1).padStart(12, "0")}`, workspace_id: input.workspaceId, title: input.title, description: null, status: input.status, priority: input.priority, due_date: input.dueDate ?? null, completed_at: null, position: input.position ?? 1024, source_inbox_item_id: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    memory.tasks.push(task); return { ...task };
  }, deleteTask: async () => undefined,
} }));
vi.mock("@/features/calendar/services/eventService", () => ({ eventService: {
  listEvents: async (workspaceId: string, from: string, to: string) => {
    if (memory.unavailable) throw new Error("calendar_events missing relation");
    return memory.events.filter(event => event.workspaceId === workspaceId && event.eventDate >= from && event.eventDate <= to).map(event => ({ ...event }));
  },
  createEvent: async (input: { workspaceId: string; title: string; description?: string | null; eventDate: string; startTime?: string | null; endTime?: string | null }) => {
    if (memory.failCreateEvent) { memory.failCreateEvent = false; throw new Error("No se pudo guardar el evento."); }
    const event: CalendarEvent = { id: `123e4567-e89b-42d3-a456-${String(memory.events.length + 1).padStart(12, "0")}`, workspaceId: input.workspaceId, title: input.title, description: input.description ?? null, eventDate: input.eventDate, startTime: input.startTime ?? null, endTime: input.endTime ?? null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    memory.events.push(event); return { ...event };
  },
  updateEvent: async (workspaceId: string, input: Partial<CalendarEvent> & { id: string }) => {
    const event = memory.events.find(item => item.id === input.id && item.workspaceId === workspaceId);
    if (!event) throw new Error("No existe el evento.");
    Object.assign(event, input); return { ...event };
  },
  deleteEvent: async (workspaceId: string, id: string) => { memory.events = memory.events.filter(event => event.id !== id || event.workspaceId !== workspaceId); },
} }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: {
  listPriorities: async () => [], addPriority: async () => { throw new Error("No esperado"); }, removePriority: async () => undefined,
  reorderPriorities: async () => [],
} }));
vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: { countInboxItems: async () => 0, listInboxItems: async () => ({ items: [], nextCursor: null }), createInboxItem: async () => { throw new Error("No esperado"); }, updateInboxItem: async () => { throw new Error("No esperado"); }, deleteInboxItem: async () => undefined } }));

import { CalendarPage } from "@/features/calendar/CalendarPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { TaskBoard } from "@/features/tasks/components/TaskBoard";

let taskSequence = 0;
function task(_id: string, title: string, dueDate: string | null, status: Task["status"] = "todo", workspaceId = WS_A): Task {
  const id = `123e4567-e89b-42d3-a456-${String(++taskSequence).padStart(12, "0")}`;
  return { id, workspace_id: workspaceId, title, description: null, status, priority: "medium", due_date: dueDate, completed_at: status === "done" ? `${TODAY}T17:00:00.000Z` : null, position: 1024, source_inbox_item_id: null, created_at: `${TODAY}T12:00:00.000Z`, updated_at: `${TODAY}T12:00:00.000Z` };
}
function calendarEvent(title: string, date = TODAY): CalendarEvent {
  return { id: `123e4567-e89b-42d3-a456-${String(memory.events.length + 1).padStart(12, "0")}`, workspaceId: WS_A, title, description: null, eventDate: date, startTime: null, endTime: null, createdAt: `${TODAY}T12:00:00.000Z`, updatedAt: `${TODAY}T12:00:00.000Z` };
}
function renderFlow(entry = `/calendario?vista=mes&fecha=${TODAY}`) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, gcTime: 300_000 }, mutations: { retry: false } } });
  function RouteState() { const location = useLocation(); return <output data-testid="route-state">{location.pathname}{location.search}</output>; }
  const view = render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[entry]}><nav><Link to={`/calendario?vista=mes&fecha=${TODAY}`}>Calendario</Link><Link to="/tareas">Tareas</Link><Link to="/dashboard">Dashboard</Link><Link to="/otro">Otro espacio</Link><Link to={`/calendario?vista=semana&fecha=${TODAY}`}>Semana URL</Link></nav><RouteState /><Routes><Route path="/calendario" element={<CalendarPage />} /><Route path="/tareas" element={<TaskBoard workspaceId={WS_A} timezone="America/Lima" />} /><Route path="/dashboard" element={<DashboardPage />} /><Route path="/otro" element={<TaskBoard workspaceId={WS_B} timezone="America/Lima" />} /></Routes></MemoryRouter></QueryClientProvider>);
  return { client, ...view };
}
function stat(label: string) { const card = screen.getByText(label).closest(".rounded-card"); if (!(card instanceof HTMLElement)) throw new Error(`No se encontró ${label}`); return card; }

describe("flujo integral del Calendario Fase 5", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-11T04:30:00.000Z"));
    taskSequence = 0;
    memory.tasks = [task("overdue", "Tarea atrasada", "2026-12-09"), task("overdue-today", "Otra atrasada", "2026-12-08"), task("future", "Tarea futura", "2026-12-15"), task("no-date", "Tarea sin fecha", null), task("done", "Tarea completada", TODAY, "done")];
    memory.events = [calendarEvent("Evento inicial")]; memory.unavailable = false; memory.failCreateEvent = false;
    memory.profile = { isPending: false, isError: false, data: { default_workspace_id: WS_A, timezone: "America/Lima" }, refetch: vi.fn() };
  });
  afterEach(() => vi.useRealTimers());

  it("completa navegación, CRUD de eventos/tareas, sincronización, errores y restauración de URL", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { client } = renderFlow();
    expect(await screen.findByRole("heading", { name: "diciembre de 2026" })).toBeInTheDocument();
    expect(screen.getByText("Tarea atrasada")).toBeInTheDocument(); expect(screen.getByText("Tarea futura")).toBeInTheDocument();
    expect(screen.getByText("Tarea completada").className).toContain("line-through"); expect(screen.queryByText("Tarea sin fecha")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" })); expect(screen.getByRole("heading", { name: "enero de 2027" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Anterior" })); await user.click(screen.getByRole("button", { name: "Hoy" }));
    const todayButton = screen.getByRole("button", { name: /Ir al jueves 10 de diciembre/ }); await user.click(todayButton);
    expect(screen.getByRole("heading", { name: "jueves 10 de diciembre" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Nuevo evento" }));
    await user.type(screen.getByRole("textbox", { name: "Título" }), "Evento con hora"); await user.click(screen.getByRole("checkbox", { name: "Todo el día" }));
    fireEvent.change(screen.getByLabelText("Hora de inicio"), { target: { value: "09:00" } }); fireEvent.change(screen.getByLabelText("Hora de fin"), { target: { value: "10:00" } });
    await user.click(screen.getByRole("button", { name: "Crear evento" })); expect(await screen.findByText("Evento con hora")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Nuevo evento" })); await user.type(screen.getByRole("textbox", { name: "Título" }), "Evento todo el día");
    await user.click(screen.getByRole("button", { name: "Crear evento" })); expect(await screen.findByText("Evento todo el día")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Editar Evento con hora" })); fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2026-12-12" } }); await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(memory.events.find(event => event.title === "Evento con hora")?.eventDate).toBe("2026-12-12"));
    expect(screen.queryByText("Evento con hora")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" })); await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("Evento con hora")).toBeInTheDocument(); await user.click(screen.getByRole("button", { name: "Eliminar Evento con hora" }));
    const confirmation = screen.getByRole("group", { name: "Confirmar eliminación de Evento con hora" }); await user.click(within(confirmation).getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(screen.queryByText("Evento con hora")).not.toBeInTheDocument());
    await user.click(screen.getByRole("link", { name: "Calendario" })); await user.click(screen.getByRole("button", { name: /Ir al jueves 10 de diciembre/ }));
    const quickTitle = screen.getByRole("textbox", { name: "Nueva tarea para este día" }); await user.type(quickTitle, "Tarea rápida"); await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    expect((await screen.findAllByText("Tarea rápida")).length).toBeGreaterThan(0);
    const overduePanel = screen.getByRole("region", { name: "Atrasadas" });
    const overdueRow = Array.from(overduePanel.querySelectorAll("li")).find(row => row.textContent?.includes("Tarea atrasada"));
    if (!overdueRow) throw new Error("Falta la tarea atrasada en el panel.");
    await user.click(within(overdueRow).getByRole("button", { name: /Completar/ }));
    await user.click(screen.getByRole("link", { name: "Tareas" }));
    expect(await screen.findByRole("list", { name: "Tareas Completadas" })).toContainElement(screen.getByRole("heading", { name: "Tarea atrasada" }));
    await user.click(screen.getByRole("link", { name: "Dashboard" }));
    await waitFor(() => { expect(stat("Completadas")).toHaveTextContent("2"); expect(stat("Pendientes")).toHaveTextContent("4"); expect(stat("Atrasadas")).toHaveTextContent("1"); });
    await user.click(screen.getByRole("link", { name: "Calendario" })); await user.click(screen.getByRole("button", { name: /Ir al jueves 10 de diciembre/ }));
    await user.click(screen.getByRole("button", { name: "Pasar Tarea rápida a mañana" }));
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", WS_A])?.find(item => item.title === "Tarea rápida")?.due_date).toBe("2026-12-11"));
    await user.click(screen.getByRole("button", { name: "Hoy" }));
    const overdueRegion = screen.getByRole("region", { name: "Atrasadas" });
    await user.click(within(overdueRegion).getAllByRole("button", { name: /Pasar a hoy/ })[0]);
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", WS_A])?.some(item => item.due_date === TODAY && item.title === "Otra atrasada")).toBe(true));
    memory.failCreateEvent = true; await user.click(screen.getByRole("button", { name: "Nuevo evento" })); await user.type(screen.getByRole("textbox", { name: "Título" }), "Evento con fallo"); await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar el evento."); expect(screen.getByRole("form", { name: "Nuevo evento" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" })); memory.unavailable = true; await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("No se pudieron cargar los eventos.")).toBeInTheDocument(); expect((await screen.findAllByText("Tarea rápida")).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("link", { name: "Otro espacio" })); expect(screen.queryByText("Tarea rápida")).not.toBeInTheDocument();
    memory.unavailable = false; await user.click(screen.getByRole("link", { name: "Semana URL" }));
    expect(await screen.findByRole("radio", { name: "Semana" })).toHaveAttribute("aria-checked", "true"); expect(screen.getByTestId("route-state")).toHaveTextContent("vista=semana&fecha=2026-12-10");
  }, 20_000);

  it("conserva la consulta de eventos al cambiar entre vistas dentro del mismo rango y tiene semántica/foco accesibles", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { client } = renderFlow();
    const month = await screen.findByRole("radio", { name: "Mes" }); expect(month).toHaveAttribute("aria-checked", "true"); expect(month).toHaveAttribute("tabindex", "0");
    const monthRangeKey = ["events", WS_A, "2026-11-30", "2027-01-03"];
    expect(client.getQueryState(monthRangeKey)?.status).toBe("success");
    month.focus(); expect(month.className).toContain("focus-visible");
    await user.click(screen.getByRole("radio", { name: "Semana" })); await user.click(screen.getByRole("radio", { name: "Día" })); await user.click(screen.getByRole("radio", { name: "Mes" }));
    expect(client.getQueryState(monthRangeKey)?.status).toBe("success");
    expect(screen.getByText(/Vista mes,/)).toHaveAttribute("aria-live", "polite");
    await user.click(screen.getByRole("link", { name: "Tareas" }));
  }, 20_000);

  it("restaura una URL directa de semana y enfoca el primer error del formulario", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderFlow(`/calendario?vista=semana&fecha=${TODAY}`);
    expect(await screen.findByRole("heading", { name: "7–13 dic 2026" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Semana" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("button", { name: "Nuevo evento" }));
    const title = screen.getByRole("textbox", { name: "Título" });
    await user.clear(title);
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByText("Escribe un título.")).toBeInTheDocument();
    expect(document.activeElement).toBe(title);
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/Vista semana,/)).toHaveAttribute("aria-live", "polite");
  }, 20_000);
});
