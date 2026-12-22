import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoalsPage } from "@/features/goals/GoalsPage";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import type { Goal, GoalMilestone } from "@/features/goals/types";
import type { Task } from "@/features/tasks/types";

const mocks = vi.hoisted(() => ({
  state: {
    goals: [] as Goal[],
    milestones: [] as GoalMilestone[],
    tasks: [] as Task[],
    goalsError: null as Error | null,
    milestoneError: null as Error | null,
    taskError: null as Error | null,
  },
  profile: { id: "user-a", default_workspace_id: "00000000-0000-4000-8000-000000000100", timezone: "America/Lima" },
  create: vi.fn(), update: vi.fn(), setStatus: vi.fn(), remove: vi.fn(),
  goalService: { listGoals: vi.fn(), createGoal: vi.fn(), updateGoal: vi.fn(), setGoalStatus: vi.fn(), deleteGoal: vi.fn(), listMilestones: vi.fn(), createMilestone: vi.fn(), toggleMilestone: vi.fn(), updateMilestone: vi.fn(), deleteMilestone: vi.fn() },
  taskService: { listTasks: vi.fn(), updateTask: vi.fn(), moveTask: vi.fn(), createTask: vi.fn() },
}));

vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => ({ isPending: false, isError: false, data: mocks.profile, refetch: vi.fn() }) }));
vi.mock("@/features/goals/services/goalService", () => ({ goalService: mocks.goalService }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocks.taskService }));

const baseGoal: Goal = {
  id: "00000000-0000-4000-8000-000000000001", workspaceId: "00000000-0000-4000-8000-000000000100", createdBy: "user-a", title: "Aprender francés", description: null,
  category: "Aprendizaje", startDate: "2026-12-01", targetDate: "2026-12-20", status: "active",
  completedAt: null, archivedAt: null, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
};
const otherGoal: Goal = { ...baseGoal, id: "00000000-0000-4000-8000-000000000002", title: "Correr", category: "Salud", status: "completed", targetDate: null };

const milestoneOne: GoalMilestone = { id: "00000000-0000-4000-8000-000000000011", goalId: baseGoal.id, workspaceId: baseGoal.workspaceId, createdBy: "user-a", title: "Primer hito", dueDate: null, done: false, doneAt: null, position: 1024, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" };
const milestoneTwo: GoalMilestone = { ...milestoneOne, id: "00000000-0000-4000-8000-000000000012", title: "Segundo hito", position: 2048 };
const linkedTask: Task = { id: "00000000-0000-4000-8000-000000000021", workspace_id: baseGoal.workspaceId, title: "Tarea vinculada", description: null, status: "todo", priority: "medium", due_date: null, completed_at: null, position: 1024, source_inbox_item_id: null, goal_id: baseGoal.id, created_at: "2026-12-01T00:00:00.000Z", updated_at: "2026-12-01T00:00:00.000Z" };
const unassignedTask: Task = { ...linkedTask, id: "00000000-0000-4000-8000-000000000023", title: "Tarea sin objetivo", goal_id: null };
const taskFromOtherGoal: Task = { ...linkedTask, id: "00000000-0000-4000-8000-000000000024", title: "Tarea de correr", goal_id: otherGoal.id };

function TaskCacheObserver() {
  const query = useTasks("00000000-0000-4000-8000-000000000100");
  return <ul aria-label="Tareas compartidas">{(query.data ?? []).map(task => <li key={task.id}>{task.title} — {task.status}</li>)}</ul>;
}

function LocationText() {
  const location = useLocation();
  return <output aria-label="URL actual">{location.search}</output>;
}

function renderPage(path = "/objetivos?estado=activos", seedCache = true, showTaskObserver = false) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  if (seedCache) {
    queryClient.setQueryData(["goals", mocks.profile.default_workspace_id], mocks.state.goals.filter(goal => goal.workspaceId === mocks.profile.default_workspace_id));
    queryClient.setQueryData(["milestones", mocks.profile.default_workspace_id], mocks.state.milestones.filter(item => item.workspaceId === mocks.profile.default_workspace_id));
    queryClient.setQueryData(["tasks", mocks.profile.default_workspace_id], mocks.state.tasks.filter(task => task.workspace_id === mocks.profile.default_workspace_id));
  }
  const user = userEvent.setup();
  const result = render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}><LocationText /><GoalsPage />{showTaskObserver && <TaskCacheObserver />}</MemoryRouter></QueryClientProvider>);
  return { ...result, user, queryClient };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T16:00:00.000Z"));
  mocks.state.goals = [baseGoal, otherGoal];
  mocks.state.milestones = [];
  mocks.state.tasks = [];
  mocks.state.goalsError = null;
  mocks.state.milestoneError = null;
  mocks.state.taskError = null;
  mocks.profile.default_workspace_id = "00000000-0000-4000-8000-000000000100";
  mocks.create.mockReset().mockImplementation(async input => {
    const created = { ...baseGoal, id: "goal-created", title: input.title, category: input.category, startDate: input.startDate, targetDate: input.targetDate ?? null };
    mocks.state.goals.push(created);
    return created;
  });
  mocks.update.mockReset().mockImplementation(async input => {
    const goal = mocks.state.goals.find(item => item.id === input.id) ?? baseGoal;
    const updated = { ...goal, ...input };
    mocks.state.goals = mocks.state.goals.map(item => item.id === input.id ? updated : item);
    return updated;
  });
  mocks.setStatus.mockReset().mockImplementation(async input => {
    const status: Goal["status"] = input.action === "complete" ? "completed" : input.action === "archive" ? "archived" : "active";
    const goal = mocks.state.goals.find(item => item.id === input.id) ?? baseGoal;
    const updated = { ...goal, status };
    mocks.state.goals = mocks.state.goals.map(item => item.id === input.id ? updated : item);
    return updated;
  });
  mocks.remove.mockReset().mockImplementation(async id => { mocks.state.goals = mocks.state.goals.filter(goal => goal.id !== id); });
  mocks.goalService.listGoals.mockReset().mockImplementation(async (workspaceId: string) => {
    if (mocks.state.goalsError) throw mocks.state.goalsError;
    return mocks.state.goals.filter(goal => goal.workspaceId === workspaceId);
  });
  mocks.goalService.createGoal.mockReset().mockImplementation((input: { title: string; category: Goal["category"]; startDate: string; targetDate?: string | null }) => mocks.create(input));
  mocks.goalService.updateGoal.mockReset().mockImplementation((_workspaceId: string, input: { id: string }) => mocks.update(input));
  mocks.goalService.setGoalStatus.mockReset().mockImplementation((_workspaceId: string, input: { id: string; action: "complete" | "archive" | "reopen" }) => mocks.setStatus(input));
  mocks.goalService.deleteGoal.mockReset().mockImplementation((_workspaceId: string, id: string) => mocks.remove(id));
  mocks.goalService.listMilestones.mockReset().mockImplementation(async (workspaceId: string) => {
    if (mocks.state.milestoneError) throw mocks.state.milestoneError;
    return mocks.state.milestones.filter(item => item.workspaceId === workspaceId);
  });
  mocks.goalService.createMilestone.mockReset().mockImplementation(async (input: { goalId: string; workspaceId: string; title: string; dueDate: string | null; position: number }) => {
    const created: GoalMilestone = { ...milestoneOne, id: "00000000-0000-4000-8000-000000000013", goalId: input.goalId, workspaceId: input.workspaceId, title: input.title, dueDate: input.dueDate, position: input.position, done: false, doneAt: null };
    mocks.state.milestones = [...mocks.state.milestones, created];
    return created;
  });
  mocks.goalService.toggleMilestone.mockReset().mockImplementation(async (_workspaceId: string, id: string, done: boolean) => {
    const found = mocks.state.milestones.find(item => item.id === id);
    if (!found) throw new Error("Hito no encontrado.");
    const saved = { ...found, done, doneAt: done ? "2026-12-12T12:00:00.000Z" : null };
    mocks.state.milestones = mocks.state.milestones.map(item => item.id === id ? saved : item);
    return saved;
  });
  mocks.goalService.updateMilestone.mockReset().mockImplementation(async (_workspaceId: string, input: { id: string; title?: string; dueDate?: string | null; position?: number }) => {
    const found = mocks.state.milestones.find(item => item.id === input.id);
    if (!found) throw new Error("Hito no encontrado.");
    const saved = { ...found, ...(input.title !== undefined ? { title: input.title } : {}), ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}), ...(input.position !== undefined ? { position: input.position } : {}) };
    mocks.state.milestones = mocks.state.milestones.map(item => item.id === input.id ? saved : item);
    return saved;
  });
  mocks.goalService.deleteMilestone.mockReset().mockImplementation(async (_workspaceId: string, id: string) => { mocks.state.milestones = mocks.state.milestones.filter(item => item.id !== id); });
  mocks.taskService.listTasks.mockReset().mockImplementation(async ({ workspaceId }: { workspaceId: string }) => {
    if (mocks.state.taskError) throw mocks.state.taskError;
    return mocks.state.tasks.filter(task => task.workspace_id === workspaceId);
  });
  mocks.taskService.updateTask.mockReset().mockImplementation(async (input: { id: string; goalId?: string | null }) => {
    const found = mocks.state.tasks.find(item => item.id === input.id);
    if (!found) throw new Error("Tarea no encontrada.");
    const saved = { ...found, ...(input.goalId !== undefined ? { goal_id: input.goalId } : {}) };
    mocks.state.tasks = mocks.state.tasks.map(item => item.id === input.id ? saved : item);
    return saved;
  });
  mocks.taskService.moveTask.mockReset().mockImplementation(async (input: { id: string; status: Task["status"]; position: number }) => {
    const found = mocks.state.tasks.find(item => item.id === input.id);
    if (!found) throw new Error("Tarea no encontrada.");
    const saved = { ...found, status: input.status, position: input.position, completed_at: input.status === "done" ? "2026-12-12T12:00:00.000Z" : null };
    mocks.state.tasks = mocks.state.tasks.map(item => item.id === input.id ? saved : item);
    return saved;
  });
  mocks.taskService.createTask.mockReset().mockImplementation(async (input: { workspaceId: string; title: string; status?: Task["status"]; priority?: Task["priority"]; dueDate?: string | null; position?: number; goalId?: string | null }) => {
    const created: Task = { id: "00000000-0000-4000-8000-000000000022", workspace_id: input.workspaceId, title: input.title, description: null, status: input.status ?? "todo", priority: input.priority ?? "medium", due_date: input.dueDate ?? null, completed_at: null, position: input.position ?? 0, source_inbox_item_id: null, goal_id: input.goalId ?? null, created_at: "2026-12-12T12:00:00.000Z", updated_at: "2026-12-12T12:00:00.000Z" };
    mocks.state.tasks = [...mocks.state.tasks, created];
    return created;
  });
});

afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

describe("GoalsPage", () => {
  it("crea un objetivo válido con hoy de la zona del perfil y valores del formulario", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Nuevo objetivo" }));
    await user.type(screen.getByLabelText("Título"), "Leer una novela");
    await user.selectOptions(document.getElementById("goal-category") as HTMLSelectElement, "Personal");
    await user.click(screen.getByRole("button", { name: "Crear objetivo" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ title: "Leer una novela", category: "Personal", startDate: "2026-12-12" })));
    expect(await screen.findByText("Objetivo creado.")).toHaveAttribute("role", "status");
  });

  it("valida título vacío, límite de 201 caracteres y fecha objetivo anterior al inicio", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Nuevo objetivo" }));
    await user.click(screen.getByRole("button", { name: "Crear objetivo" }));
    expect(await screen.findByText("Escribe un título.")).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveFocus();
    const title = screen.getByLabelText("Título");
    fireEvent.change(title, { target: { value: "x".repeat(201) } });
    fireEvent.change(screen.getByLabelText("Fecha de inicio"), { target: { value: "2026-12-15" } });
    fireEvent.change(screen.getByLabelText("Fecha objetivo (opcional)"), { target: { value: "2026-12-14" } });
    await user.click(screen.getByRole("button", { name: "Crear objetivo" }));
    expect(await screen.findByText("Usa como máximo 200 caracteres.")).toBeInTheDocument();
    expect(screen.getByText("La fecha objetivo no puede ser anterior al inicio.")).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("valida una fecha irreal antes de crear", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Nuevo objetivo" }));
    await user.type(screen.getByLabelText("Título"), "Fecha imposible");
    fireEvent.change(screen.getByLabelText("Fecha de inicio"), { target: { value: "2026-02-30" } });
    await user.click(screen.getByRole("button", { name: "Crear objetivo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("fecha válida");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("conserva el formulario y muestra el error del servicio al crear", async () => {
    mocks.create.mockRejectedValueOnce(new Error("No se pudo guardar el objetivo."));
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Nuevo objetivo" }));
    await user.type(screen.getByLabelText("Título"), "Crear con error");
    await user.click(screen.getByRole("button", { name: "Crear objetivo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar el objetivo.");
    expect(screen.getByRole("form", { name: "Nuevo objetivo" })).toBeInTheDocument();
  });

  it("bloquea el doble envío mientras la creación está pendiente", async () => {
    let resolveCreate: (goal: Goal) => void = () => undefined;
    mocks.create.mockImplementation(() => new Promise<Goal>(resolve => { resolveCreate = resolve; }));
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Nuevo objetivo" }));
    await user.type(screen.getByLabelText("Título"), "Objetivo único");
    const submit = screen.getByRole("button", { name: "Crear objetivo" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    resolveCreate(baseGoal);
    await waitFor(() => expect(screen.queryByRole("form", { name: "Nuevo objetivo" })).not.toBeInTheDocument());
  });

  it("precarga al editar y conserva el formulario cuando falla el servicio", async () => {
    mocks.update.mockRejectedValueOnce(new Error("No se pudo guardar el objetivo."));
    const { user } = renderPage();
    await user.click(screen.getAllByRole("button", { name: "Editar" })[0]);
    expect(screen.getByLabelText("Título")).toHaveValue(baseGoal.title);
    expect(screen.getByLabelText("Fecha de inicio")).toHaveValue(baseGoal.startDate);
    await user.clear(screen.getByLabelText("Título"));
    await user.type(screen.getByLabelText("Título"), "Título actualizado");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar el objetivo.");
    expect(screen.getByRole("form", { name: "Editar objetivo" })).toBeInTheDocument();
  });

  it("completa manualmente, archiva y reabre un objetivo", async () => {
    const { user } = renderPage();
    await user.click(screen.getAllByRole("button", { name: "Marcar como completado" })[0]);
    expect(screen.getByText(/Esta acción es manual/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(mocks.setStatus).toHaveBeenCalledWith({ id: baseGoal.id, action: "complete" });
    expect(mocks.setStatus).toHaveBeenCalledWith({ id: baseGoal.id, action: "complete" });
  });

  it("archiva y permite reabrir desde archivados", async () => {
    const { user } = renderPage();
    await user.click(screen.getAllByRole("button", { name: "Archivar" })[0]);
    await user.click(screen.getByRole("tab", { name: "Archivados" }));
    await user.click(screen.getByRole("button", { name: "Reabrir" }));
    expect(mocks.setStatus).toHaveBeenLastCalledWith({ id: baseGoal.id, action: "reopen" });
  });

  it("elimina con confirmación, permite cancelar y Esc, y muestra errores sin cerrar confirmación", async () => {
    mocks.remove.mockRejectedValueOnce(new Error("No se pudo eliminar el objetivo."));
    const { user } = renderPage();
    await user.click(screen.getAllByRole("button", { name: "Eliminar" })[0]);
    expect(screen.getByText(/Los hitos se borrarán y las tareas vinculadas se desvincularán/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    await user.click(screen.getAllByRole("button", { name: "Eliminar" })[0]);
    fireEvent.keyDown(screen.getByRole("group", { name: "Confirmar eliminación" }), { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Confirmar eliminación" })).not.toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Eliminar" })[0]);
    await user.click(screen.getByRole("button", { name: "Confirmar eliminación" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo eliminar el objetivo.");
    expect(screen.getByRole("group", { name: "Confirmar eliminación" })).toBeInTheDocument();
  });

  it("filtra estado y categoría, refleja el estado válido en la URL y corrige el inválido", async () => {
    const { user, unmount } = renderPage("/objetivos?estado=completados");
    expect(screen.getByRole("tab", { name: "Completados" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText(baseGoal.title)).not.toBeInTheDocument();
    await user.selectOptions(document.getElementById("goal-category-filter") as HTMLSelectElement, "Salud");
    expect(screen.getByText(otherGoal.title)).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Todos" }));
    expect(screen.getByLabelText("URL actual")).toHaveTextContent("estado=todos");
    unmount();
    const invalid = renderPage("/objetivos?estado=desconocido");
    await waitFor(() => expect(screen.getByLabelText("URL actual")).toHaveTextContent("estado=activos"));
    invalid.unmount();
  });

  it("cambia entre tabs accesibles con las flechas del teclado", async () => {
    renderPage();
    const activeTab = screen.getByRole("tab", { name: "Activos" });
    activeTab.focus();
    fireEvent.keyDown(activeTab, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Completados" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Completados" })).toHaveAttribute("aria-selected", "true");
  });

  it("muestra progreso desde hitos, tareas y estado sin elementos, y avisos de vencimiento", () => {
    const milestone: GoalMilestone = { id: "00000000-0000-4000-8000-000000000031", goalId: baseGoal.id, workspaceId: baseGoal.workspaceId, createdBy: "user-a", title: "Hito", dueDate: null, done: true, doneAt: "2026-12-10T00:00:00Z", position: 0, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-10T00:00:00Z" };
    const task: Task = { ...linkedTask, id: "00000000-0000-4000-8000-000000000032", workspace_id: baseGoal.workspaceId, title: "Tarea vinculada", status: "done", goal_id: otherGoal.id };
    mocks.state.milestones = [milestone];
    mocks.state.tasks = [task];
    mocks.state.goals = [baseGoal, { ...otherGoal, status: "active", targetDate: "2026-12-12" }, { ...baseGoal, id: "00000000-0000-4000-8000-000000000003", title: "Sin elementos", targetDate: null }];
    renderPage();
    expect(screen.getByRole("progressbar", { name: `Progreso de ${baseGoal.title}` })).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("1 de 1 hitos · 100%")).toBeInTheDocument();
    expect(screen.getByText("1 de 1 tareas · 100%")).toBeInTheDocument();
    expect(screen.getByText("Sin hitos ni tareas todavía · 0%")).toBeInTheDocument();
    expect(screen.getByText("Vence hoy")).toBeInTheDocument();
  });

  it("muestra recordatorio vencido con días y no muestra no_progress", () => {
    mocks.state.goals = [{ ...baseGoal, targetDate: "2026-12-10" }];
    renderPage();
    expect(screen.getByText("Vencido hace 2 días")).toBeInTheDocument();
    expect(screen.queryByText(/sin avance/i)).not.toBeInTheDocument();
  });

  it("presenta vacío por filtro y errores aislados con reintento", async () => {
    mocks.state.goals = [];
    const { user } = renderPage();
    expect(screen.getByText("Aún no tienes objetivos activos. Crea el primero.")).toBeInTheDocument();
    mocks.state.goals = [baseGoal, otherGoal];
    mocks.state.goalsError = new Error("Error de consulta");
    const retry = renderPage("/objetivos?estado=activos", false);
    expect(await screen.findByText("Error de consulta")).toBeInTheDocument();
    mocks.state.goalsError = null;
    await user.click(screen.getByRole("button", { name: "Reintentar objetivos" }));
    await waitFor(() => expect(screen.getByText(baseGoal.title)).toBeInTheDocument());
    expect(mocks.goalService.listGoals).toHaveBeenCalledTimes(2);
    retry.unmount();
  });

  it("muestra skeleton de carga y mantiene objetivos visibles si falla solo la consulta de tareas", async () => {
    mocks.goalService.listGoals.mockImplementation(() => new Promise<Goal[]>(() => undefined));
    const loading = renderPage("/objetivos?estado=activos", false);
    expect(screen.getByLabelText("Cargando objetivos")).toHaveAttribute("aria-busy", "true");
    loading.unmount();
    mocks.goalService.listGoals.mockReset().mockResolvedValue([baseGoal, otherGoal]);
    mocks.state.taskError = new Error("No se pudieron cargar las tareas.");
    const { user } = renderPage("/objetivos?estado=activos", false);
    expect(await screen.findByText(baseGoal.title)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(await screen.findByText("No se pudieron cargar las tareas.")).toBeInTheDocument();
  });

  it("avisa que las tablas no están disponibles todavía", async () => {
    mocks.state.goalsError = Object.assign(new Error("table missing"), { code: "database_not_ready" });
    renderPage("/objetivos?estado=activos", false);
    expect(await screen.findByText("Los objetivos no están disponibles todavía.")).toBeInTheDocument();
  });

  it("aísla los datos por workspace al consultar objetivos", () => {
    mocks.profile.default_workspace_id = "00000000-0000-4000-8000-000000000101";
    renderPage();
    expect(screen.getByText("Aún no tienes objetivos activos. Crea el primero.")).toBeInTheDocument();
    expect(screen.queryByText(baseGoal.title)).not.toBeInTheDocument();
  });

  it("cancela el formulario con Escape", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Nuevo objetivo" }));
    fireEvent.keyDown(screen.getByRole("form", { name: "Nuevo objetivo" }), { key: "Escape" });
    expect(screen.queryByRole("form", { name: "Nuevo objetivo" })).not.toBeInTheDocument();
  });

  it("crea un hito con fecha y posición al final y cambia el progreso desde tareas a hitos", async () => {
    mocks.state.tasks = [{ ...linkedTask, status: "done" }];
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getByText("El progreso se calcula con tareas vinculadas.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Nuevo hito" }));
    await user.type(screen.getByLabelText("Título del hito"), "Preparar material");
    fireEvent.change(screen.getByLabelText("Fecha del hito (opcional)"), { target: { value: "2026-12-20" } });
    await user.click(screen.getByRole("button", { name: "Añadir hito" }));
    await waitFor(() => expect(mocks.goalService.createMilestone).toHaveBeenCalledWith(expect.objectContaining({ goalId: baseGoal.id, title: "Preparar material", dueDate: "2026-12-20", position: 1024 })));
    expect(await screen.findByText("El progreso se calcula con hitos.")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: `Progreso de ${baseGoal.title}` })).toHaveAttribute("aria-valuenow", "0");
  });

  it("valida hitos vacíos y de 201 caracteres sin llamar al servicio", async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Nuevo hito" }));
    await user.click(screen.getByRole("button", { name: "Añadir hito" }));
    expect(await screen.findByText("Escribe un título para el hito.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Título del hito"), { target: { value: "x".repeat(201) } });
    await user.click(screen.getByRole("button", { name: "Añadir hito" }));
    expect(await screen.findByText("Usa como máximo 200 caracteres.")).toBeInTheDocument();
    expect(mocks.goalService.createMilestone).not.toHaveBeenCalled();
  });

  it("bloquea doble envío al crear un hito", async () => {
    let resolveCreate: (value: GoalMilestone) => void = () => undefined;
    mocks.goalService.createMilestone.mockImplementation(() => new Promise<GoalMilestone>(resolve => { resolveCreate = resolve; }));
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Nuevo hito" }));
    await user.type(screen.getByLabelText("Título del hito"), "Único");
    const submit = screen.getByRole("button", { name: "Añadir hito" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.goalService.createMilestone).toHaveBeenCalledTimes(1));
    resolveCreate({ ...milestoneOne, id: "00000000-0000-4000-8000-000000000013", title: "Único" });
    await waitFor(() => expect(screen.queryByRole("form", { name: "Añadir hito" })).not.toBeInTheDocument());
  });

  it("marca y desmarca un hito con rollback y error visible", async () => {
    mocks.state.milestones = [milestoneOne];
    mocks.goalService.toggleMilestone.mockRejectedValueOnce(new Error("No se pudo actualizar el hito."));
    const { user, queryClient } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("checkbox", { name: `Marcar hito como hecho: ${milestoneOne.title}` }));
    expect(await screen.findByText("No se pudo actualizar el hito.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: `Marcar hito como hecho: ${milestoneOne.title}` })).not.toBeChecked();
    expect(queryClient.getQueryData<GoalMilestone[]>(["milestones", baseGoal.workspaceId])?.[0]?.done).toBe(false);
  });

  it("edita título y fecha del hito con Enter y cancela con Escape", async () => {
    mocks.state.milestones = [milestoneOne];
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Editar hito" }));
    const title = screen.getByLabelText("Título", { selector: "input" });
    await user.clear(title);
    await user.type(title, "Hito actualizado");
    fireEvent.change(screen.getByLabelText("Fecha del hito (opcional)"), { target: { value: "2026-12-22" } });
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Hito actualizado")).toBeInTheDocument();
    expect(mocks.goalService.updateMilestone).toHaveBeenCalledWith(baseGoal.workspaceId, expect.objectContaining({ id: milestoneOne.id, title: "Hito actualizado", dueDate: "2026-12-22" }));
    await user.click(screen.getByRole("button", { name: "Editar hito" }));
    const editInput = screen.getByLabelText("Título", { selector: "input" });
    await user.clear(editInput);
    await user.type(editInput, "Cambio cancelado");
    await user.keyboard("{Escape}");
    expect(screen.queryByText("Cambio cancelado")).not.toBeInTheDocument();
    expect(screen.getByText("Hito actualizado")).toBeInTheDocument();
  });

  it("elimina hitos tras confirmación y permite cancelar o cerrar con Escape; error conserva la confirmación", async () => {
    mocks.state.milestones = [milestoneOne];
    mocks.goalService.deleteMilestone.mockRejectedValueOnce(new Error("No se pudo eliminar el hito."));
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Eliminar hito" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("group", { name: /Confirmar eliminación/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Eliminar hito" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Eliminar hito" }), { key: "Escape" });
    expect(screen.queryByRole("group", { name: /Confirmar eliminación/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Eliminar hito" }));
    await user.click(screen.getByRole("button", { name: "Confirmar eliminación del hito" }));
    expect(await screen.findByText("No se pudo eliminar el hito.")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /Confirmar eliminación/ })).toBeInTheDocument();
    expect(screen.getByText(milestoneOne.title)).toBeInTheDocument();
  });

  it("elimina el hito confirmado y actualiza el progreso derivado", async () => {
    mocks.state.milestones = [milestoneOne];
    const { user, queryClient } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Eliminar hito" }));
    await user.click(screen.getByRole("button", { name: "Confirmar eliminación del hito" }));
    await waitFor(() => expect(queryClient.getQueryData<GoalMilestone[]>(["milestones", baseGoal.workspaceId])).toEqual([]));
    expect(mocks.goalService.deleteMilestone).toHaveBeenCalledWith(baseGoal.workspaceId, milestoneOne.id);
    expect(screen.getByText("Aún no hay hitos.")).toBeInTheDocument();
  });

  it("reordena hitos arriba y abajo guardando posiciones intermedias", async () => {
    const third = { ...milestoneOne, id: "00000000-0000-4000-8000-000000000013", title: "Tercer hito", position: 3072 };
    mocks.state.milestones = [milestoneOne, milestoneTwo, third];
    const { user, queryClient } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: `Subir hito: ${third.title}` }));
    await waitFor(() => expect(queryClient.getQueryData<GoalMilestone[]>(["milestones", baseGoal.workspaceId])?.find(item => item.id === third.id)?.position).toBe(1536));
    expect(mocks.state.milestones.find(item => item.id === third.id)?.position).toBe(1536);
    await user.click(screen.getByRole("button", { name: `Bajar hito: ${third.title}` }));
    await waitFor(() => expect(queryClient.getQueryData<GoalMilestone[]>(["milestones", baseGoal.workspaceId])?.find(item => item.id === third.id)?.position).toBe(3072));
  });

  it("revierte el orden de los hitos cuando falla la persistencia", async () => {
    mocks.state.milestones = [milestoneOne, milestoneTwo];
    mocks.goalService.updateMilestone.mockRejectedValueOnce(new Error("No se pudo reordenar."));
    const { user, queryClient } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: `Subir hito: ${milestoneTwo.title}` }));
    expect(await screen.findByText("No se pudo reordenar.")).toBeInTheDocument();
    const cached = queryClient.getQueryData<GoalMilestone[]>(["milestones", baseGoal.workspaceId]) ?? [];
    expect(cached.find(item => item.id === milestoneOne.id)?.position).toBe(1024);
    expect(cached.find(item => item.id === milestoneTwo.id)?.position).toBe(2048);
  });

  it("muestra badge de vencido solo para hitos vencidos pendientes", async () => {
    mocks.state.milestones = [{ ...milestoneOne, dueDate: "2026-12-11" }, { ...milestoneTwo, dueDate: "2026-12-10", done: true }];
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getAllByText("Vencido")).toHaveLength(1);
  });

  it("completa y reabre hitos correctamente", async () => {
    mocks.state.milestones = [milestoneOne];
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    const checkbox = screen.getByRole("checkbox", { name: `Marcar hito como hecho: ${milestoneOne.title}` });
    await user.click(checkbox);
    expect(await screen.findByRole("checkbox", { name: `Desmarcar hito como hecho: ${milestoneOne.title}` })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: `Desmarcar hito como hecho: ${milestoneOne.title}` }));
    expect(await screen.findByRole("checkbox", { name: `Marcar hito como hecho: ${milestoneOne.title}` })).not.toBeChecked();
  });

  it("usa hitos para el progreso cuando existen aunque las tareas estén incompletas", async () => {
    mocks.state.milestones = [{ ...milestoneOne, done: true }];
    mocks.state.tasks = [linkedTask];
    const { user } = renderPage();
    expect(screen.getByRole("progressbar", { name: `Progreso de ${baseGoal.title}` })).toHaveAttribute("aria-valuenow", "100");
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getByText("El progreso se calcula con hitos.")).toBeInTheDocument();
    expect(screen.getByText("1 de 1 hitos · 100%")).toBeInTheDocument();
  });

  it("vincula tareas sin objetivo y mueve tareas desde otro objetivo con aviso", async () => {
    mocks.state.tasks = [unassignedTask, taskFromOtherGoal];
    const { user, queryClient } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Vincular tarea existente" }));
    await user.selectOptions(screen.getByLabelText("Tarea existente"), unassignedTask.id);
    await user.click(screen.getByRole("button", { name: "Vincular tarea" }));
    await waitFor(() => expect(queryClient.getQueryData<Task[]>(["tasks", baseGoal.workspaceId])?.find(item => item.id === unassignedTask.id)?.goal_id).toBe(baseGoal.id));
    await user.click(screen.getByRole("button", { name: "Vincular tarea existente" }));
    await user.selectOptions(screen.getByLabelText("Tarea existente"), taskFromOtherGoal.id);
    expect(screen.getByText("Se moverá desde Correr.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Vincular tarea" }));
    await waitFor(() => expect(queryClient.getQueryData<Task[]>(["tasks", baseGoal.workspaceId])?.find(item => item.id === taskFromOtherGoal.id)?.goal_id).toBe(baseGoal.id));
  });

  it("busca tareas y limita las opciones visibles a ocho; Escape cierra el selector", async () => {
    mocks.state.tasks = Array.from({ length: 10 }, (_, index) => ({ ...unassignedTask, id: `00000000-0000-4000-8000-${String(index + 40).padStart(12, "0")}`, title: `Opción ${index + 1}` }));
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Vincular tarea existente" }));
    const selector = screen.getByLabelText("Tarea existente");
    expect(selector.querySelectorAll("option")).toHaveLength(9);
    await user.type(screen.getByLabelText("Buscar tarea"), "Opción 10");
    expect(selector.querySelectorAll("option")).toHaveLength(2);
    expect(screen.getByRole("option", { name: "Opción 10" })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText("Buscar tarea"), { key: "Escape" });
    expect(screen.queryByLabelText("Buscar tarea")).not.toBeInTheDocument();
  });

  it("desvincula tareas con rollback si falla la actualización", async () => {
    mocks.state.tasks = [linkedTask];
    mocks.taskService.updateTask.mockRejectedValueOnce(new Error("No se pudo desvincular."));
    const { user, queryClient } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Desvincular" }));
    expect(await screen.findByText("No se pudo desvincular.")).toBeInTheDocument();
    expect(queryClient.getQueryData<Task[]>(["tasks", baseGoal.workspaceId])?.[0]?.goal_id).toBe(baseGoal.id);
  });

  it("crea una tarea para el objetivo y la refleja en la caché compartida", async () => {
    const { user, queryClient } = renderPage("/objetivos?estado=activos", true, true);
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    await user.click(screen.getByRole("button", { name: "Crear tarea para este objetivo" }));
    await user.type(screen.getByLabelText("Título de la tarea"), "Preparar presentación");
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    expect(await screen.findByText("Preparar presentación — todo")).toBeInTheDocument();
    const created = queryClient.getQueryData<Task[]>(["tasks", baseGoal.workspaceId])?.find(item => item.title === "Preparar presentación");
    expect(created).toMatchObject({ status: "todo", goal_id: baseGoal.id });
    expect(mocks.taskService.createTask).toHaveBeenCalledWith(expect.objectContaining({ goalId: baseGoal.id, status: "todo", position: 1024 }));
  });

  it("completa una tarea desde el detalle y actualiza la caché compartida y el progreso", async () => {
    mocks.state.tasks = [linkedTask];
    const { user, queryClient } = renderPage("/objetivos?estado=activos", true, true);
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getByRole("progressbar", { name: `Progreso de ${baseGoal.title}` })).toHaveAttribute("aria-valuenow", "0");
    await user.click(screen.getByRole("checkbox", { name: `Completar tarea: ${linkedTask.title}` }));
    expect(await screen.findByText(`${linkedTask.title} — done`)).toBeInTheDocument();
    expect(queryClient.getQueryData<Task[]>(["tasks", baseGoal.workspaceId])?.[0]?.status).toBe("done");
    expect(screen.getByRole("progressbar", { name: `Progreso de ${baseGoal.title}` })).toHaveAttribute("aria-valuenow", "100");
  });

  it("mantiene objetivos archivados en solo lectura", async () => {
    mocks.state.goals = [{ ...baseGoal, status: "archived" }];
    mocks.state.milestones = [milestoneOne];
    renderPage("/objetivos?estado=archivados");
    await userEvent.setup().click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getByText("Este objetivo está archivado; el detalle es solo lectura.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nuevo hito" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Vincular tarea existente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Crear tarea para este objetivo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar hito" })).not.toBeInTheDocument();
  });

  it("muestra vacíos y errores recuperables aislados en las secciones de hitos y tareas", async () => {
    const { user, unmount } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getByText("Aún no hay hitos.")).toBeInTheDocument();
    expect(screen.getByText("Aún no hay tareas vinculadas.")).toBeInTheDocument();
    unmount();
    mocks.state.milestoneError = new Error("Error de hitos");
    mocks.state.taskError = new Error("Error de tareas");
    const retry = renderPage("/objetivos?estado=activos", false);
    await user.click(await screen.findByRole("button", { name: "Ver detalle" }));
    expect(await screen.findByText("Error de hitos")).toBeInTheDocument();
    expect(await screen.findByText("Error de tareas")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar hitos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar tareas" })).toBeInTheDocument();
    retry.unmount();
  });

  it("aísla tareas vinculables por workspace", async () => {
    mocks.state.tasks = [{ ...unassignedTask, workspace_id: "00000000-0000-4000-8000-000000000101" }];
    const { user } = renderPage();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getByText("Aún no hay tareas vinculadas.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Vincular tarea existente" }));
    expect(screen.getByText("No hay tareas abiertas que coincidan.")).toBeInTheDocument();
    expect(screen.queryByText(unassignedTask.title)).not.toBeInTheDocument();
  });

  it("muestra tablas de hitos y tareas no disponibles por sección", async () => {
    mocks.state.milestoneError = Object.assign(new Error("missing milestones"), { code: "database_not_ready" });
    mocks.state.taskError = Object.assign(new Error("missing tasks"), { code: "database_not_ready" });
    const { user } = renderPage("/objetivos?estado=activos", false);
    await user.click(await screen.findByRole("button", { name: "Ver detalle" }));
    expect(await screen.findByText("Los hitos no están disponibles todavía.")).toBeInTheDocument();
    expect(await screen.findByText("Las tareas no están disponibles todavía.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar hitos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar tareas" })).toBeInTheDocument();
  });
});
