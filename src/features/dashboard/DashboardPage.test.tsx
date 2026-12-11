import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "@/features/tasks/types";
import type { DailyPriority } from "@/features/priorities/types";
import { getTodayISO } from "@/lib/date";
import { addDays } from "@/features/gamification/lib/localDates";

const mocks = vi.hoisted(() => ({ profile: { isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000" as string | null, timezone: "UTC" } }, count: { isPending: false, isError: false, data: 12 as number | undefined }, listInboxItems: vi.fn(), taskService: { listTasks: vi.fn(), createTask: vi.fn(), updateTask: vi.fn(), moveTask: vi.fn(), deleteTask: vi.fn() }, priorityService: { listPriorities: vi.fn(), addPriority: vi.fn(), removePriority: vi.fn(), reorderPriorities: vi.fn() } }));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocks.profile }));
vi.mock("@/features/inbox/hooks/useInboxCount", () => ({ useInboxCount: () => mocks.count }));
vi.mock("@/features/inbox/hooks/useInboxItems", () => ({ useInboxItems: (...args: unknown[]) => { mocks.listInboxItems(...args); return { data: { pages: [{ items: [{ id: "idea", content: "Una idea" }] }] } }; } }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocks.taskService }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: mocks.priorityService }));
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { NextActionCard } from "@/features/dashboard/NextActionCard";

function renderDashboard(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  return render(<QueryClientProvider client={queryClient}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider>);
}

function statCard(label: string) {
  return screen.getByText(label).closest(".rounded-card");
}

describe("DashboardPage", () => {
  beforeEach(() => { mocks.profile = { isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000", timezone: "UTC" } }; mocks.count = { isPending: false, isError: false, data: 12 }; mocks.listInboxItems.mockClear(); mocks.taskService.listTasks.mockResolvedValue([]); mocks.priorityService.listPriorities.mockResolvedValue([]); });
  it("muestra el conteo de ideas, conserva siguiente acción y no lista ideas recientes", async () => {
    renderDashboard();
    expect(await screen.findByText("12 ideas en la Bandeja")).toBeInTheDocument();
    expect(screen.queryByText("Ideas recientes")).not.toBeInTheDocument();
    expect(screen.getByText("Mi siguiente acci\u00f3n", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Todav\u00eda no hay una acci\u00f3n elegida", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Aqu\u00ed ver\u00e1s una tarea peque\u00f1a que puedas empezar ahora mismo. Se activa cuando existan tareas guardadas.", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver la bandeja" })).toHaveAttribute("href", "/bandeja");
    await waitFor(() => expect(mocks.taskService.listTasks).toHaveBeenCalled());
    await waitFor(() => expect(statCard("Pendientes")).toHaveTextContent("0"));
    expect(statCard("Pendientes")).toHaveTextContent("0");
    expect(statCard("Completadas")).toHaveTextContent("0");
    expect(screen.getByText("0 en total")).toBeInTheDocument();
    expect(statCard("Atrasadas")).toHaveTextContent("0");
    expect(statCard("Racha actual")).toHaveTextContent("0");
  });
  it("usa el singular con una idea", () => { mocks.count = { isPending: false, isError: false, data: 1 }; renderDashboard(); expect(screen.getByText("1 idea en la Bandeja")).toBeInTheDocument(); });
  it("muestra cero ideas cuando el conteo es cero", () => { mocks.count = { isPending: false, isError: false, data: 0 }; renderDashboard(); expect(screen.getByText("0 ideas en la Bandeja")).toBeInTheDocument(); });
  it("muestra cero tareas y el aviso de Bandeja sin espacio asignado", () => { mocks.profile = { isPending: false, isError: false, data: { default_workspace_id: null, timezone: "UTC" } }; renderDashboard(); expect(statCard("Pendientes")).toHaveTextContent("0"); expect(screen.getByText("Bandeja sin espacio asignado")).toBeInTheDocument(); });
  it("aísla la carga y el error del conteo de ideas de las cifras de tareas", async () => {
    mocks.count = { isPending: true, isError: false, data: undefined };
    const view = renderDashboard();
    expect(within(statCard("Pendientes") as HTMLElement).getByRole("status", { name: "Pendientes: cargando" })).toBeInTheDocument();
    expect(screen.getByText("Cargando ideas de la Bandeja…")).toBeInTheDocument();
    view.unmount();
    mocks.count = { isPending: false, isError: true, data: undefined };
    renderDashboard();
    await waitFor(() => expect(statCard("Pendientes")).toHaveTextContent("0"));
    await waitFor(() => expect(statCard("Pendientes")).toHaveTextContent("0"));
    expect(screen.getByText("No se pudo cargar el conteo de la Bandeja.")).toBeInTheDocument();
  });
  it("no solicita la lista desde CaptureIdeaCard", () => { renderDashboard(); expect(mocks.listInboxItems).not.toHaveBeenCalled(); });
  it("mantiene el HTML de NextActionCard", () => { const { container } = render(<MemoryRouter><NextActionCard /></MemoryRouter>); expect(container.innerHTML).toMatchInlineSnapshot(`"<div class="rounded-card border border-line bg-surface p-5 animate-fade-up relative overflow-hidden border-brand/30 bg-gradient-to-br from-brand/15 via-surface to-surface"><div class="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-brand/20 blur-3xl" aria-hidden="true"></div><div class="relative"><div class="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sparkles lucide-stars size-3.5" aria-hidden="true"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"></path><path d="M20 2v4"></path><path d="M22 4h-4"></path><circle cx="4" cy="20" r="2"></circle></svg>Mi siguiente acción</div><h2 class="text-xl font-semibold text-ink sm:text-2xl">Todavía no hay una acción elegida</h2><p class="mt-2 max-w-md text-sm leading-relaxed text-muted">Aquí verás una tarea pequeña que puedas empezar ahora mismo. Se activa cuando existan tareas guardadas.</p><a class="mt-5 inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-sm font-medium text-ink transition-colors hover:border-brand/50" href="/bandeja" data-discover="true">Ver la bandeja<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right size-4" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg></a></div></div>"`); });
  it("aísla un error de daily_priorities y conserva el resto del Dashboard", async () => {
    mocks.priorityService.listPriorities.mockRejectedValue(new Error("daily_priorities no disponible"));
    renderDashboard();
    expect(await screen.findByText(/La tabla daily_priorities puede no estar disponible todavía/)).toBeInTheDocument();
    expect(screen.getByText("Mi siguiente acci\u00f3n", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("12 ideas en la Bandeja")).toBeInTheDocument();
    expect(statCard("Pendientes")).toHaveTextContent("0");
    expect(statCard("Atrasadas")).toHaveTextContent("0");
    expect(statCard("Racha actual")).toHaveTextContent("—");
    expect(screen.getByText("No se pudieron cargar las prioridades para el progreso semanal.")).toBeInTheDocument();
    expect(screen.getByText("No se pudieron cargar las prioridades para calcular el nivel y el XP.")).toBeInTheDocument();
  });

  it("muestra estadísticas reales de tareas y pistas independientes de Bandeja", async () => {
    const today = getTodayISO("UTC");
    const task = (id: string, status: Task["status"], dueDate: string | null, completedAt: string | null): Task => ({
      id, workspace_id: "123e4567-e89b-42d3-a456-426614174000", title: id, description: null, status, priority: "medium", due_date: dueDate,
      completed_at: completedAt, position: 1024, source_inbox_item_id: null, created_at: `${today}T00:00:00.000Z`, updated_at: `${today}T00:00:00.000Z`,
    });
    mocks.count = { isPending: false, isError: false, data: 7 };
    mocks.taskService.listTasks.mockResolvedValue([
      task("vencida", "todo", addDays(today, -1), null),
      task("en-progreso", "in_progress", null, null),
      task("hecha-hoy", "done", null, `${today}T12:00:00.000Z`),
      task("hecha-antes", "done", null, `${addDays(today, -1)}T12:00:00.000Z`),
    ]);
    renderDashboard();
    expect(await screen.findByText("7 ideas en la Bandeja")).toBeInTheDocument();
    await waitFor(() => expect(statCard("Pendientes")).toHaveTextContent("2"));
    expect(statCard("Pendientes")).toHaveTextContent("2");
    expect(statCard("Completadas")).toHaveTextContent("1");
    expect(screen.getByText("2 en total")).toBeInTheDocument();
    expect(screen.getByText("Atrasadas").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Racha actual").parentElement).toHaveTextContent("0");
  });

  it("sincroniza Pendientes, Completadas y Atrasadas al completar desde Prioridades", async () => {
    const today = getTodayISO("UTC");
    const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
    const current: Task = {
      id: "task-vencida", workspace_id: workspaceId, title: "Informe vencido", description: null, status: "todo", priority: "high",
      due_date: addDays(today, -1), completed_at: null, position: 1024, source_inbox_item_id: null,
      created_at: `${today}T00:00:00.000Z`, updated_at: `${today}T00:00:00.000Z`,
    };
    const done: Task = { ...current, status: "done", completed_at: new Date().toISOString() };
    const priority: DailyPriority = { id: "priority-1", taskId: current.id, date: today, slot: 1, createdAt: `${today}T00:00:00.000Z` };
    let completed = false;
    mocks.taskService.listTasks.mockImplementation(async () => [completed ? done : current]);
    mocks.taskService.moveTask.mockImplementation(async () => { completed = true; return done; });
    mocks.priorityService.listPriorities.mockResolvedValue([priority]);
    renderDashboard();
    const pending = statCard("Pendientes")!;
    const completedCard = statCard("Completadas")!;
    const overdue = statCard("Atrasadas")!;
    await waitFor(() => expect(pending).toHaveTextContent("1"));
    await waitFor(() => expect(overdue).toHaveTextContent("1"));
    await waitFor(() => expect(completedCard).toHaveTextContent("0"));
    await userEvent.setup().click(await screen.findByRole("checkbox", { name: "Completar Informe vencido" }));
    await waitFor(() => {
      expect(pending).toHaveTextContent("0");
      expect(overdue).toHaveTextContent("0");
      expect(completedCard).toHaveTextContent("1");
    });
  });
});
