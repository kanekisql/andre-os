import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ profile: { isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000" as string | null, timezone: "UTC" } }, count: { isPending: false, isError: false, data: 12 as number | undefined }, listInboxItems: vi.fn(), taskService: { listTasks: vi.fn(), createTask: vi.fn(), updateTask: vi.fn(), moveTask: vi.fn(), deleteTask: vi.fn() }, priorityService: { listPriorities: vi.fn(), addPriority: vi.fn(), removePriority: vi.fn(), reorderPriorities: vi.fn() } }));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocks.profile }));
vi.mock("@/features/inbox/hooks/useInboxCount", () => ({ useInboxCount: () => mocks.count }));
vi.mock("@/features/inbox/hooks/useInboxItems", () => ({ useInboxItems: (...args: unknown[]) => { mocks.listInboxItems(...args); return { data: { pages: [{ items: [{ id: "idea", content: "Una idea" }] }] } }; } }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocks.taskService }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: mocks.priorityService }));
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { NextActionCard } from "@/features/dashboard/NextActionCard";

function renderDashboard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider>);
}

describe("DashboardPage", () => {
  beforeEach(() => { mocks.profile = { isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000", timezone: "UTC" } }; mocks.count = { isPending: false, isError: false, data: 12 }; mocks.listInboxItems.mockClear(); mocks.taskService.listTasks.mockResolvedValue([]); mocks.priorityService.listPriorities.mockResolvedValue([]); });
  it("muestra el conteo, conserva siguiente acción y no lista ideas recientes", () => {
    renderDashboard();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("ideas en tu bandeja")).toBeInTheDocument();
    expect(screen.queryByText("Ideas recientes")).not.toBeInTheDocument();
    expect(screen.getByText("Mi siguiente acci\u00f3n", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Todav\u00eda no hay una acci\u00f3n elegida", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Aqu\u00ed ver\u00e1s una tarea peque\u00f1a que puedas empezar ahora mismo. Se activa cuando existan tareas guardadas.", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver la bandeja" })).toHaveAttribute("href", "/bandeja");
    expect(screen.getByText("Completadas").parentElement).toHaveTextContent("—");
    expect(screen.getByText("Atrasadas").parentElement).toHaveTextContent("—");
    expect(screen.getByText("Racha actual").parentElement).toHaveTextContent("—");
  });
  it("usa el singular con una idea", () => { mocks.count = { isPending: false, isError: false, data: 1 }; renderDashboard(); expect(screen.getByText("idea en tu bandeja")).toBeInTheDocument(); });
  it("muestra cero ideas cuando el conteo es cero", () => { mocks.count = { isPending: false, isError: false, data: 0 }; renderDashboard(); expect(screen.getByText("0", { exact: true })).toBeInTheDocument(); expect(screen.getByText("ideas en tu bandeja")).toBeInTheDocument(); });
  it("muestra el estado de perfil sin espacio asignado", () => { mocks.profile = { isPending: false, isError: false, data: { default_workspace_id: null, timezone: "UTC" } }; renderDashboard(); expect(screen.getByText("Pendientes").parentElement).toHaveTextContent("—"); expect(screen.getByText("Perfil sin espacio asignado")).toBeInTheDocument(); });
  it("muestra los estados de carga y error sin cifras", () => {
    mocks.count = { isPending: true, isError: false, data: undefined };
    const view = renderDashboard();
    expect(screen.getByText("Pendientes").parentElement).toHaveTextContent("—");
    expect(screen.getByText("Cargando…")).toBeInTheDocument();
    view.unmount();
    mocks.count = { isPending: false, isError: true, data: undefined };
    renderDashboard();
    expect(screen.getByText("Pendientes").parentElement).toHaveTextContent("—");
    expect(screen.getByText("No se pudo cargar")).toBeInTheDocument();
  });
  it("no solicita la lista desde CaptureIdeaCard", () => { renderDashboard(); expect(mocks.listInboxItems).not.toHaveBeenCalled(); });
  it("mantiene el HTML de NextActionCard", () => { const { container } = render(<MemoryRouter><NextActionCard /></MemoryRouter>); expect(container.innerHTML).toMatchInlineSnapshot(`"<div class="rounded-card border border-line bg-surface p-5 animate-fade-up relative overflow-hidden border-brand/30 bg-gradient-to-br from-brand/15 via-surface to-surface"><div class="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-brand/20 blur-3xl" aria-hidden="true"></div><div class="relative"><div class="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sparkles lucide-stars size-3.5" aria-hidden="true"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"></path><path d="M20 2v4"></path><path d="M22 4h-4"></path><circle cx="4" cy="20" r="2"></circle></svg>Mi siguiente acción</div><h2 class="text-xl font-semibold text-ink sm:text-2xl">Todavía no hay una acción elegida</h2><p class="mt-2 max-w-md text-sm leading-relaxed text-muted">Aquí verás una tarea pequeña que puedas empezar ahora mismo. Se activa cuando existan tareas guardadas.</p><a class="mt-5 inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-sm font-medium text-ink transition-colors hover:border-brand/50" href="/bandeja" data-discover="true">Ver la bandeja<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right size-4" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg></a></div></div>"`); });
  it("aísla un error de daily_priorities y conserva el resto del Dashboard", async () => {
    mocks.priorityService.listPriorities.mockRejectedValueOnce(new Error("daily_priorities no disponible"));
    renderDashboard();
    expect(await screen.findByRole("alert")).toHaveTextContent("La tabla daily_priorities puede no estar disponible todavía");
    expect(screen.getByText("Mi siguiente acci\u00f3n", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("ideas en tu bandeja")).toBeInTheDocument();
  });
});
