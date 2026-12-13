import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Goal, GoalMilestone } from "@/features/goals/types";
import type { Task } from "@/features/tasks/types";
import { getTodayISO } from "@/lib/date";

const mocked = vi.hoisted(() => ({
  listGoals: vi.fn(), listMilestones: vi.fn(), listTasks: vi.fn(),
  profile: { isPending: false, isError: false, data: { default_workspace_id: "workspace-1", timezone: "UTC" }, refetch: vi.fn() },
}));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocked.profile }));
vi.mock("@/features/goals/services/goalService", () => ({ goalService: mocked }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocked }));

import { GoalsCard } from "@/features/dashboard/GoalsCard";

const workspaceId = "workspace-1";
const today = getTodayISO("UTC");
const addDays = (days: number) => {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const goal = (id: string, title: string, targetDate: string | null = null, status: Goal["status"] = "active", startDate = addDays(-10)): Goal => ({
  id, workspaceId, createdBy: "user-1", title, description: null, category: "Personal", startDate, targetDate,
  status, completedAt: null, archivedAt: null, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
});
const milestone = (id: string, goalId: string, done: boolean): GoalMilestone => ({
  id, goalId, workspaceId, createdBy: "user-1", title: id, dueDate: null, done, doneAt: null, position: 1024,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
});
const task = (id: string, goalId: string): Task => ({
  id, workspace_id: workspaceId, goal_id: goalId, title: id, description: null, status: "todo", priority: "medium",
  due_date: null, completed_at: null, position: 1024, source_inbox_item_id: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
});

function renderCard(goals: Goal[] = [], milestones: GoalMilestone[] = [], tasks: Task[] = [], client?: QueryClient) {
  const queryClient = client ?? new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(["goals", workspaceId], goals);
  queryClient.setQueryData(["milestones", workspaceId], milestones);
  queryClient.setQueryData(["tasks", workspaceId], tasks);
  const result = render(<QueryClientProvider client={queryClient}><MemoryRouter><GoalsCard /></MemoryRouter></QueryClientProvider>);
  return { ...result, client: queryClient };
}

describe("GoalsCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocked.profile = { isPending: false, isError: false, data: { default_workspace_id: workspaceId, timezone: "UTC" }, refetch: vi.fn() };
    mocked.listGoals.mockResolvedValue([]);
    mocked.listMilestones.mockResolvedValue([]);
    mocked.listTasks.mockResolvedValue([]);
  });

  it("ordena por aviso y fecha, limita a tres y enlaza todos", () => {
    const goals = [goal("g1", "Sin fecha"), goal("g2", "Próximo", addDays(20)), goal("g3", "Vence pronto", addDays(3)), goal("g4", "Vencido", addDays(-2)), goal("g5", "Vence hoy", today)];
    renderCard(goals);
    const rows = screen.getByRole("list", { name: "Objetivos activos" });
    expect(rows.textContent?.indexOf("Vencido")).toBeLessThan(rows.textContent?.indexOf("Vence hoy") ?? Infinity);
    expect(rows.textContent?.indexOf("Vence hoy")).toBeLessThan(rows.textContent?.indexOf("Vence pronto") ?? Infinity);
    expect(screen.getAllByRole("progressbar")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Ver todos (5)" })).toHaveAttribute("href", "/objetivos");
  });

  it("muestra enlace de creación cuando no hay objetivos activos y excluye completados y archivados", () => {
    renderCard([goal("g1", "Completado", null, "completed"), goal("g2", "Archivado", null, "archived")]);
    expect(screen.getByRole("link", { name: "Crear objetivo" })).toHaveAttribute("href", "/objetivos");
    expect(screen.queryByText("Completado")).not.toBeInTheDocument();
    expect(screen.queryByText("Archivado")).not.toBeInTheDocument();
  });

  it("muestra progreso por hitos, por tareas o sin elementos", () => {
    renderCard([goal("g1", "Con hitos"), goal("g2", "Con tareas"), goal("g3", "Vacío")], [milestone("m1", "g1", true), milestone("m2", "g1", false)], [task("t1", "g2")]);
    expect(screen.getByText("1 de 2 hitos · 50%" )).toBeInTheDocument();
    expect(screen.getByText("0 de 1 tareas · 0%" )).toBeInTheDocument();
    expect(screen.getByText("Sin hitos ni tareas todavía · 0%" )).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Progreso de Con hitos" })).toHaveAttribute("aria-valuenow", "50");
  });

  it("muestra los recordatorios de vencimiento y el contador accesible", () => {
    renderCard([goal("g1", "Atrasado", addDays(-2)), goal("g2", "Hoy", today), goal("g3", "Mañana", addDays(1))]);
    expect(screen.getByText("Vencido hace 2 días")).toBeInTheDocument();
    expect(screen.getByText("Vence hoy")).toBeInTheDocument();
    expect(screen.getByText("Vence mañana")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("3 con aviso");
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });

  it("muestra el aviso próximo de fecha objetivo", () => {
    renderCard([goal("g1", "Próximo", addDays(5))]);
    expect(screen.getByText("Vence en 5 días")).toBeInTheDocument();
  });

  it("avisa falta de avance tras siete días, no a los seis ni con fecha objetivo lejana", () => {
    renderCard([goal("g1", "Seis días", addDays(30), "active", addDays(-6)), goal("g2", "Siete días", addDays(60), "active", addDays(-7))]);
    const rows = screen.getByRole("list", { name: "Objetivos activos" });
    expect(rows.textContent).toContain("Sin avance");
    expect(rows.textContent?.match(/Sin avance/g)).toHaveLength(1);
  });

  it("muestra progreso parcial si falla una consulta de progreso", async () => {
    mocked.listMilestones.mockRejectedValueOnce(new Error("Sin tabla de hitos"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["goals", workspaceId], [goal("g1", "Parcial")]);
    client.setQueryData(["tasks", workspaceId], []);
    client.removeQueries({ queryKey: ["milestones", workspaceId] });
    render(<QueryClientProvider client={client}><MemoryRouter><GoalsCard /></MemoryRouter></QueryClientProvider>);
    expect((await screen.findAllByText(/Progreso parcial/)).length).toBeGreaterThan(0);
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar los hitos.");
  });

  it("muestra progreso parcial también cuando falla la consulta de tareas", async () => {
    mocked.listTasks.mockRejectedValueOnce(new Error("Fallo temporal de tareas"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["goals", workspaceId], [goal("g1", "Parcial por tareas")]);
    client.setQueryData(["milestones", workspaceId], []);
    render(<QueryClientProvider client={client}><MemoryRouter><GoalsCard /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron cargar las tareas.");
    expect(screen.getAllByText("Progreso parcial").length).toBeGreaterThan(0);
  });

  it("refleja cambios de hitos desde la caché compartida sin recargar", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderCard([goal("g1", "Objetivo")], [milestone("m1", "g1", false)], [], client);
    expect(screen.getByText("0 de 1 hitos · 0%")).toBeInTheDocument();
    client.setQueryData(["milestones", workspaceId], [milestone("m1", "g1", true)]);
    await waitFor(() => expect(screen.getByText("1 de 1 hitos · 100%")).toBeInTheDocument());
  });

  it("aisla las consultas por espacio de trabajo", async () => {
    mocked.profile = { isPending: false, isError: false, data: { default_workspace_id: "workspace-2", timezone: "UTC" }, refetch: vi.fn() };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><GoalsCard /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(mocked.listGoals).toHaveBeenCalledWith("workspace-2", { includeArchived: true }));
    expect(client.getQueryData(["goals", "workspace-1"])).toBeUndefined();
  });

  it("muestra el aviso de tabla no disponible sin afectar el resto del dashboard", async () => {
    mocked.listGoals.mockRejectedValueOnce({ code: "42P01" });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><GoalsCard /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText("Los objetivos no están disponibles todavía.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });

  it("reintenta un error de consulta de objetivos", async () => {
    mocked.listGoals.mockRejectedValueOnce(new Error("Fallo temporal")).mockResolvedValueOnce([goal("g1", "Recuperado")]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><GoalsCard /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText("Fallo temporal")).toBeInTheDocument();
    screen.getByRole("button", { name: "Reintentar" }).click();
    expect(await screen.findByText("Recuperado")).toBeInTheDocument();
  });
});
