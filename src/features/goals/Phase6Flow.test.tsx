import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Goal, GoalMilestone } from "@/features/goals/types";
import type { Task } from "@/features/tasks/types";

const TODAY = "2026-12-10";
const WORKSPACE_A = "550e8400-e29b-41d4-a716-446655440000";
const WORKSPACE_B = "550e8400-e29b-41d4-a716-446655440001";
const memory = vi.hoisted(() => ({
  goals: [] as Goal[], milestones: [] as GoalMilestone[], tasks: [] as Task[], goalCounter: 0, taskCounter: 0, milestoneCounter: 0,
  unavailable: false, failCreateGoal: false,
  profile: { isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000", timezone: "America/Lima" }, refetch: vi.fn() },
}));

function uuid(index: number): string { return `550e8400-e29b-41d4-a716-${String(index).padStart(12, "0")}`; }
function createdGoal(input: { workspaceId: string; title: string; description?: string | null; category?: Goal["category"]; startDate?: string; targetDate?: string | null }): Goal {
  const now = new Date().toISOString();
  return { id: uuid(++memory.goalCounter), workspaceId: input.workspaceId, createdBy: "user-a", title: input.title, description: input.description ?? null, category: input.category ?? "Otro", startDate: input.startDate ?? TODAY, targetDate: input.targetDate ?? null, status: "active", completedAt: null, archivedAt: null, createdAt: now, updatedAt: now };
}

vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => memory.profile }));
vi.mock("@/features/goals/services/goalService", () => ({ goalService: {
  listGoals: async (workspaceId: string) => { if (memory.unavailable) throw { code: "42P01" }; return memory.goals.filter(goal => goal.workspaceId === workspaceId).map(goal => ({ ...goal })); },
  createGoal: async (input: { workspaceId: string; title: string; description?: string | null; category?: Goal["category"]; startDate?: string; targetDate?: string | null }) => { if (memory.failCreateGoal) { memory.failCreateGoal = false; throw new Error("No se pudo guardar el objetivo."); } const goal = createdGoal(input); memory.goals.push(goal); return { ...goal }; },
  updateGoal: async (workspaceId: string, input: Partial<Goal> & { id: string }) => { const goal = memory.goals.find(item => item.workspaceId === workspaceId && item.id === input.id); if (!goal) throw new Error("No se encontró el objetivo."); Object.assign(goal, input, { updatedAt: new Date().toISOString() }); return { ...goal }; },
  setGoalStatus: async (workspaceId: string, input: { id: string; action: "complete" | "archive" | "reopen" }) => { const goal = memory.goals.find(item => item.workspaceId === workspaceId && item.id === input.id); if (!goal) throw new Error("No se encontró el objetivo."); goal.status = input.action === "complete" ? "completed" : input.action === "archive" ? "archived" : "active"; goal.completedAt = goal.status === "completed" ? new Date().toISOString() : null; goal.archivedAt = goal.status === "archived" ? new Date().toISOString() : null; return { ...goal }; },
  deleteGoal: async (workspaceId: string, id: string) => { memory.goals = memory.goals.filter(goal => goal.id !== id || goal.workspaceId !== workspaceId); memory.milestones = memory.milestones.filter(item => item.goalId !== id); memory.tasks = memory.tasks.map(task => task.goal_id === id ? { ...task, goal_id: null } : task); },
  listMilestones: async (workspaceId: string) => memory.milestones.filter(item => item.workspaceId === workspaceId).map(item => ({ ...item })),
  createMilestone: async (input: { workspaceId: string; goalId: string; title: string; dueDate?: string | null; position: number }) => { const now = new Date().toISOString(); const item: GoalMilestone = { id: uuid(100 + ++memory.milestoneCounter), workspaceId: input.workspaceId, goalId: input.goalId, createdBy: "user-a", title: input.title, dueDate: input.dueDate ?? null, done: false, doneAt: null, position: input.position, createdAt: now, updatedAt: now }; memory.milestones.push(item); return { ...item }; },
  toggleMilestone: async (_workspaceId: string, id: string, done: boolean) => { const item = memory.milestones.find(current => current.id === id); if (!item) throw new Error("No se encontró el hito."); item.done = done; item.doneAt = done ? new Date().toISOString() : null; return { ...item }; },
  updateMilestone: async (_workspaceId: string, input: Partial<GoalMilestone> & { id: string }) => { const item = memory.milestones.find(current => current.id === input.id); if (!item) throw new Error("No se encontró el hito."); Object.assign(item, input); return { ...item }; },
  deleteMilestone: async (_workspaceId: string, id: string) => { memory.milestones = memory.milestones.filter(item => item.id !== id); },
  reorderMilestones: async () => undefined,
} }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: {
  listTasks: async ({ workspaceId }: { workspaceId: string }) => memory.tasks.filter(task => task.workspace_id === workspaceId).map(task => ({ ...task })),
  createTask: async (input: { workspaceId: string; title: string; description?: string | null; status: Task["status"]; priority: Task["priority"]; dueDate?: string | null; position?: number; goalId?: string | null }) => { const now = new Date().toISOString(); const task: Task = { id: uuid(200 + ++memory.taskCounter), workspace_id: input.workspaceId, title: input.title, description: input.description ?? null, status: input.status, priority: input.priority, due_date: input.dueDate ?? null, completed_at: null, position: input.position ?? 1024, source_inbox_item_id: null, goal_id: input.goalId ?? null, created_at: now, updated_at: now }; memory.tasks.push(task); return { ...task }; },
  updateTask: async (input: { id: string; title?: string; goalId?: string | null; dueDate?: string | null }) => { const task = memory.tasks.find(item => item.id === input.id); if (!task) throw new Error("No se encontró la tarea."); if (input.title !== undefined) task.title = input.title; if (input.goalId !== undefined) task.goal_id = input.goalId; if (input.dueDate !== undefined) task.due_date = input.dueDate; task.updated_at = new Date().toISOString(); return { ...task }; },
  moveTask: async (input: { id: string; status: Task["status"]; position: number }) => { const task = memory.tasks.find(item => item.id === input.id); if (!task) throw new Error("No se encontró la tarea."); task.status = input.status; task.position = input.position; task.completed_at = input.status === "done" ? task.completed_at ?? new Date().toISOString() : null; return { ...task }; },
  deleteTask: async (id: string) => { memory.tasks = memory.tasks.filter(task => task.id !== id); },
} }));
vi.mock("@/features/calendar/services/eventService", () => ({ eventService: { listEvents: async () => [], createEvent: async () => { throw new Error("No esperado"); }, updateEvent: async () => { throw new Error("No esperado"); }, deleteEvent: async () => undefined } }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: { listPriorities: async () => [], addPriority: async () => { throw new Error("No esperado"); }, removePriority: async () => undefined, reorderPriorities: async () => [] } }));
vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: { countInboxItems: async () => 0, listInboxItems: async () => ({ items: [], nextCursor: null }), createInboxItem: async () => { throw new Error("No esperado"); }, updateInboxItem: async () => { throw new Error("No esperado"); }, deleteInboxItem: async () => undefined } }));

import { CalendarPage } from "@/features/calendar/CalendarPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { GoalsPage } from "@/features/goals/GoalsPage";
import { TaskBoard } from "@/features/tasks/components/TaskBoard";

function RouteState() { const location = useLocation(); return <span data-testid="route-state">{location.pathname}{location.search}</span>; }
function renderFlow(entry = "/dashboard") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, gcTime: 300_000 }, mutations: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[entry]}><nav><Link to="/dashboard">Dashboard</Link><Link to="/objetivos">Objetivos ruta</Link><Link to="/tareas">Tareas ruta</Link><Link to={`/calendario?vista=semana&fecha=2026-12-12`}>Calendario ruta</Link><Link to="/workspace-b">Otro espacio</Link></nav><RouteState /><Routes>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/objetivos" element={<GoalsPage />} />
    <Route path="/tareas" element={<TaskBoard workspaceId={WORKSPACE_A} timezone="America/Lima" />} />
    <Route path="/calendario" element={<CalendarPage />} />
    <Route path="/workspace-b" element={<TaskBoard workspaceId={WORKSPACE_B} timezone="America/Lima" />} />
  </Routes></MemoryRouter></QueryClientProvider>);
  return { client, ...view };
}

describe("flujo integrado de Objetivos, Tareas, Kanban, Calendario y Dashboard (Fase 6)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T16:00:00.000Z"));
    memory.goals = []; memory.milestones = []; memory.tasks = []; memory.goalCounter = 0; memory.taskCounter = 0; memory.milestoneCounter = 0;
    memory.unavailable = false; memory.failCreateGoal = false;
    memory.profile = { isPending: false, isError: false, data: { default_workspace_id: WORKSPACE_A, timezone: "America/Lima" }, refetch: vi.fn() };
  });
  afterEach(() => vi.useRealTimers());

  it("recorre creación, fuentes de progreso, Kanban, Calendario, recordatorios, estados y desvinculación", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { client } = renderFlow();
    await user.click(screen.getByRole("link", { name: "Objetivos ruta" }));
    await user.click(await screen.findByRole("button", { name: "Nuevo objetivo" }));
    await user.type(screen.getByLabelText("Título"), "Terminar proyecto anual");
    await user.clear(screen.getByLabelText("Fecha objetivo (opcional)"));
    fireEvent.change(document.getElementById("goal-target-date")!, { target: { value: "2026-12-12" } });
    await user.click(screen.getByRole("button", { name: "Crear objetivo" }));
    expect(await screen.findByRole("heading", { name: "Terminar proyecto anual" })).toBeInTheDocument();
    const goalId = memory.goals[0]!.id;

    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Nuevo hito" }));
    await user.type(screen.getByLabelText("Título del hito"), "Cerrar diseño");
    await user.click(screen.getByRole("button", { name: "Añadir hito" }));
    expect(await screen.findByText("Cerrar diseño")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Tareas ruta" }));
    await user.click(await screen.findByRole("button", { name: "Nueva tarea" }));
    await user.type(screen.getByLabelText("Título"), "Preparar entrega");
    await user.selectOptions(document.getElementById("task-goal") as HTMLSelectElement, goalId);
    fireEvent.change(document.getElementById("task-due-date")!, { target: { value: "2026-12-12" } });
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("link", { name: "Objetivo: Terminar proyecto anual" })).toBeInTheDocument();
    expect(memory.tasks.find(task => task.title === "Preparar entrega")?.due_date).toBe("2026-12-12");

    await user.click(screen.getByRole("button", { name: "Nueva tarea" }));
    await user.type(screen.getByLabelText("Título"), "Tarea ya existente");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("heading", { name: "Tarea ya existente" })).toBeInTheDocument();
    const existingTask = memory.tasks.find(task => task.title === "Tarea ya existente")!;

    await user.click(screen.getByRole("link", { name: "Objetivos ruta" }));
    await user.click(await screen.findByRole("button", { name: "Ver detalle" }));
    const detail = document.querySelector<HTMLElement>(`[aria-label="Detalle de Terminar proyecto anual"]`)!;
    await user.click(within(detail).getByRole("button", { name: "Vincular tarea existente" }));
    await user.selectOptions(within(detail).getByLabelText("Tarea existente"), existingTask.id);
    await user.click(within(detail).getByRole("button", { name: "Vincular tarea" }));
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", WORKSPACE_A])?.find(task => task.id === existingTask.id)?.goal_id).toBe(goalId));
    expect(within(detail).getByText("El progreso se calcula con hitos.")).toBeInTheDocument();

    await user.click(within(detail).getByRole("button", { name: "Eliminar hito" }));
    await user.click(within(detail).getByRole("button", { name: "Confirmar eliminación del hito" }));
    expect(await within(detail).findByText("El progreso se calcula con tareas vinculadas.")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Progreso de Terminar proyecto anual" })).toHaveAttribute("aria-valuenow", "0");

    await user.click(screen.getByRole("link", { name: "Tareas ruta" }));
    const linkedTask = screen.getByRole("heading", { name: "Preparar entrega" }).closest("li")!;
    await user.selectOptions(within(linkedTask).getByRole("combobox", { name: "Mover tarea a" }), "done");
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", WORKSPACE_A])?.find(task => task.title === "Preparar entrega")?.status).toBe("done"));
    await user.click(screen.getByRole("link", { name: "Objetivos ruta" }));
    await waitFor(() => expect(screen.getByRole("progressbar", { name: "Progreso de Terminar proyecto anual" })).toHaveAttribute("aria-valuenow", "50"));

    expect(client.getQueryData<Task[]>(["tasks", WORKSPACE_A])?.find(task => task.title === "Preparar entrega")).toMatchObject({ due_date: "2026-12-12", status: "done" });
    await user.click(screen.getByRole("link", { name: "Tareas ruta" }));
    await user.click(await screen.findByRole("button", { name: "Nueva tarea" }));
    await user.type(screen.getByLabelText("T\u00edtulo"), "Completar desde Calendario");
    await user.selectOptions(document.getElementById("task-goal") as HTMLSelectElement, goalId);
    fireEvent.change(document.getElementById("task-due-date")!, { target: { value: "2026-12-12" } });
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("heading", { name: "Completar desde Calendario" })).toBeInTheDocument();
    const calendarTaskId = memory.tasks.find(task => task.title === "Completar desde Calendario")!.id;
    await user.click(screen.getByRole("link", { name: "Calendario ruta" }));
    const calendarTask = await screen.findByRole("checkbox", { name: "Completar Completar desde Calendario" });
    await user.click(calendarTask);
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", WORKSPACE_A])?.find(task => task.id === calendarTaskId)?.status).toBe("done"));

    await user.click(screen.getByRole("link", { name: "Dashboard" }));
    expect(await screen.findByText("Vence en 2 días")).toBeInTheDocument();
    vi.setSystemTime(new Date("2026-12-13T16:00:00.000Z"));
    await user.click(screen.getByRole("link", { name: "Objetivos ruta" }));
    await user.click(screen.getByRole("link", { name: "Dashboard" }));
    expect(await screen.findByText("Vencido hace 1 d\u00eda")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Tareas ruta" }));
    const filter = screen.getByRole("combobox", { name: "Objetivo" });
    await user.selectOptions(filter, goalId);
    await waitFor(() => expect(screen.getByTestId("route-state")).toHaveTextContent(`objetivo=${goalId}`));
    expect(screen.queryByRole("heading", { name: "Tarea Tarea ya existente" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Objetivos ruta" }));
    await user.click(screen.getByRole("button", { name: "Marcar como completado" }));
    await user.click(screen.getByRole("button", { name: "Confirmar" }));
    await user.click(screen.getByRole("link", { name: "Dashboard" }));
    expect(screen.queryByText("Terminar proyecto anual")).not.toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Objetivos ruta" }));
    await user.click(screen.getByRole("tab", { name: "Completados" }));
    expect(await screen.findByRole("heading", { name: "Terminar proyecto anual" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reabrir" }));
    await user.click(screen.getByRole("tab", { name: "Activos" }));
    await user.click(await screen.findByRole("button", { name: "Archivar" }));
    await user.click(screen.getByRole("tab", { name: "Archivados" }));
    await user.click(await screen.findByRole("button", { name: "Reabrir" }));
    await user.click(screen.getByRole("tab", { name: "Activos" }));
    await user.click(await screen.findByRole("button", { name: "Eliminar" }));
    await user.click(screen.getByRole("button", { name: "Confirmar eliminación" }));
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", WORKSPACE_A])?.every(task => task.goal_id !== goalId)).toBe(true));
    await user.click(screen.getByRole("link", { name: "Tareas ruta" }));
    expect(screen.queryByRole("link", { name: "Objetivo: Terminar proyecto anual" })).not.toBeInTheDocument();
    expect(memory.tasks).toHaveLength(3);
  }, 20_000);

  it("conserva el formulario ante error de red, tolera tablas ausentes y aísla workspaces", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { client } = renderFlow("/objetivos");
    memory.failCreateGoal = true;
    await user.click(await screen.findByRole("button", { name: "Nuevo objetivo" }));
    await user.type(screen.getByLabelText("Título"), "Conservar formulario");
    await user.click(screen.getByRole("button", { name: "Crear objetivo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar el objetivo.");
    expect(screen.getByLabelText("Título")).toHaveValue("Conservar formulario");

    memory.unavailable = true;
    client.removeQueries({ queryKey: ["goals", WORKSPACE_A] });
    await user.click(screen.getByRole("link", { name: "Tareas ruta" }));
    await user.click(await screen.findByRole("button", { name: "Nueva tarea" }));
    expect(screen.getAllByRole("status").some(node => /Los objetivos no est.n disponibles todav.a/.test(node.textContent ?? ""))).toBe(true);
    await user.type(screen.getByLabelText("Título"), "Tarea independiente");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("heading", { name: "Tarea independiente" })).toBeInTheDocument();
    memory.tasks.push({ ...memory.tasks[0]!, id: uuid(999), workspace_id: WORKSPACE_B, title: "Solo B" });
    await user.click(screen.getByRole("link", { name: "Otro espacio" }));
    expect(await screen.findByRole("heading", { name: "Solo B" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tarea Tarea independiente" })).not.toBeInTheDocument();
  }, 20_000);

  it("restaura ?estado= y ?objetivo= de sus respectivas rutas", async () => {
    const goal = createdGoal({ workspaceId: WORKSPACE_A, title: "Objetivo URL" });
    memory.goals.push({ ...goal, status: "archived", archivedAt: new Date().toISOString() });
    memory.tasks.push({ id: uuid(800), workspace_id: WORKSPACE_A, title: "Tarea URL", description: null, status: "todo", priority: "medium", due_date: null, completed_at: null, position: 1024, source_inbox_item_id: null, goal_id: goal.id, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    renderFlow(`/objetivos?estado=archivados`);
    expect(await screen.findByRole("heading", { name: "Objetivo URL" })).toBeInTheDocument();
    await screen.findByRole("tab", { name: "Archivados" });
    await userEvent.setup().click(screen.getByRole("link", { name: "Tareas ruta" }));
    // El objetivo archivado no es elegible en el filtro activo: la URL inválida se normaliza a todos.
    expect(await screen.findByRole("heading", { name: "Tarea URL" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("route-state")).toHaveTextContent("/tareas"));
  }, 20_000);
});
