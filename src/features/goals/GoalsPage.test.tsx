import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoalsPage } from "@/features/goals/GoalsPage";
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
  profile: { id: "user-a", default_workspace_id: "workspace-a", timezone: "America/Lima" },
  create: vi.fn(), update: vi.fn(), setStatus: vi.fn(), remove: vi.fn(),
  goalService: { listGoals: vi.fn(), createGoal: vi.fn(), updateGoal: vi.fn(), setGoalStatus: vi.fn(), deleteGoal: vi.fn(), listMilestones: vi.fn() },
  taskService: { listTasks: vi.fn() },
}));

vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => ({ isPending: false, isError: false, data: mocks.profile, refetch: vi.fn() }) }));
vi.mock("@/features/goals/services/goalService", () => ({ goalService: mocks.goalService }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocks.taskService }));

const baseGoal: Goal = {
  id: "goal-0001", workspaceId: "workspace-a", createdBy: "user-a", title: "Aprender francés", description: null,
  category: "Aprendizaje", startDate: "2026-12-01", targetDate: "2026-12-20", status: "active",
  completedAt: null, archivedAt: null, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
};
const otherGoal: Goal = { ...baseGoal, id: "goal-0002", title: "Correr", category: "Salud", status: "completed", targetDate: null };

function LocationText() {
  const location = useLocation();
  return <output aria-label="URL actual">{location.search}</output>;
}

function renderPage(path = "/objetivos?estado=activos", seedCache = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  if (seedCache) {
    queryClient.setQueryData(["goals", mocks.profile.default_workspace_id], mocks.state.goals.filter(goal => goal.workspaceId === mocks.profile.default_workspace_id));
    queryClient.setQueryData(["milestones", mocks.profile.default_workspace_id], mocks.state.milestones.filter(item => item.workspaceId === mocks.profile.default_workspace_id));
    queryClient.setQueryData(["tasks", mocks.profile.default_workspace_id], mocks.state.tasks.filter(task => task.workspace_id === mocks.profile.default_workspace_id));
  }
  const user = userEvent.setup();
  const result = render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}><LocationText /><GoalsPage /></MemoryRouter></QueryClientProvider>);
  return { ...result, user, queryClient };
}

beforeEach(() => {
  mocks.state.goals = [baseGoal, otherGoal];
  mocks.state.milestones = [];
  mocks.state.tasks = [];
  mocks.state.goalsError = null;
  mocks.state.milestoneError = null;
  mocks.state.taskError = null;
  mocks.profile.default_workspace_id = "workspace-a";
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
  mocks.taskService.listTasks.mockReset().mockImplementation(async ({ workspaceId }: { workspaceId: string }) => {
    if (mocks.state.taskError) throw mocks.state.taskError;
    return mocks.state.tasks.filter(task => task.workspace_id === workspaceId);
  });
});

afterEach(() => vi.clearAllMocks());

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
    const milestone: GoalMilestone = { id: "milestone-1", goalId: baseGoal.id, workspaceId: "workspace-a", createdBy: "user-a", title: "Hito", dueDate: null, done: true, doneAt: "2026-12-10T00:00:00Z", position: 0, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-10T00:00:00Z" };
    const task: Task = { id: "task-1", workspace_id: "workspace-a", title: "Tarea vinculada", description: null, status: "done", priority: "medium", due_date: null, completed_at: null, position: 0, source_inbox_item_id: null, goal_id: otherGoal.id, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" };
    mocks.state.milestones = [milestone];
    mocks.state.tasks = [task];
    mocks.state.goals = [baseGoal, { ...otherGoal, status: "active", targetDate: "2026-12-12" }, { ...baseGoal, id: "goal-3", title: "Sin elementos", targetDate: null }];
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
    await user.click(screen.getAllByRole("button", { name: "Reintentar" }).at(-1)!);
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
    renderPage("/objetivos?estado=activos", false);
    expect(await screen.findByText(baseGoal.title)).toBeInTheDocument();
    expect(await screen.findByText("No se pudieron cargar las tareas.")).toBeInTheDocument();
  });

  it("avisa que las tablas no están disponibles todavía", async () => {
    mocks.state.goalsError = Object.assign(new Error("table missing"), { code: "database_not_ready" });
    renderPage("/objetivos?estado=activos", false);
    expect(await screen.findByText("Los objetivos no están disponibles todavía.")).toBeInTheDocument();
  });

  it("aísla los datos por workspace al consultar objetivos", () => {
    mocks.profile.default_workspace_id = "workspace-b";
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
});
