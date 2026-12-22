import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyPriority } from "@/features/priorities/types";
import type { Task } from "@/features/tasks/types";
import { LEVEL_WEEK_TARGET, XP_PER_PRIORITY, XP_PER_SUCCESS_DAY, XP_PER_TASK } from "@/features/gamification/constants";
import { addDays, toLocalDate } from "@/features/gamification/lib/localDates";

const LIMA_TODAY = "2026-12-10";
const WORKSPACE_A = "550e8400-e29b-41d4-a716-446655440000";
const WORKSPACE_B = "550e8400-e29b-41d4-a716-446655440001";

const memory = vi.hoisted(() => ({
  tasks: [] as Task[],
  priorities: [] as Array<DailyPriority & { workspaceId: string }>,
  nextPriorityId: 0,
  failNextMove: false,
  profile: { isPending: false, isError: false, data: { default_workspace_id: "550e8400-e29b-41d4-a716-446655440000", timezone: "America/Lima" }, refetch: vi.fn() },
}));

vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => memory.profile }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: {
  listTasks: async ({ workspaceId }: { workspaceId: string }) => memory.tasks.filter(task => task.workspace_id === workspaceId).map(task => ({ ...task })),
  moveTask: async (input: { id: string; status: Task["status"]; position: number }) => {
    if (memory.failNextMove) {
      memory.failNextMove = false;
      throw new Error("Fallo de red al completar la tarea.");
    }
    const task = memory.tasks.find(item => item.id === input.id);
    if (!task) throw new Error("No existe la tarea.");
    Object.assign(task, {
      status: input.status,
      position: input.position,
      completed_at: input.status === "done" ? task.completed_at ?? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    });
    return { ...task };
  },
  createTask: vi.fn(), updateTask: vi.fn(), deleteTask: vi.fn(),
} }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: {
  listPriorities: async (workspaceId: string, fromDate: string, toDate: string) => memory.priorities
    .filter(priority => priority.workspaceId === workspaceId && priority.date >= fromDate && priority.date <= toDate)
    .map(priority => ({ id: priority.id, taskId: priority.taskId, date: priority.date, slot: priority.slot, createdAt: priority.createdAt })),
  addPriority: async (input: { workspaceId: string; taskId: string; date: string; slot: number }) => {
    const priority = { id: `priority-${++memory.nextPriorityId}`, taskId: input.taskId, date: input.date, slot: input.slot, createdAt: new Date().toISOString() };
    memory.priorities.push({ ...priority, workspaceId: input.workspaceId });
    return priority;
  },
  removePriority: async (id: string) => { memory.priorities = memory.priorities.filter(priority => priority.id !== id); },
  reorderPriorities: async (input: { workspaceId: string; date: string; orderedIds: string[] }) => {
    const slots = new Map(input.orderedIds.map((id, index) => [id, index + 1]));
    memory.priorities = memory.priorities.map(priority => priority.workspaceId === input.workspaceId && priority.date === input.date && slots.has(priority.id)
      ? { ...priority, slot: slots.get(priority.id)! } : priority);
    return memory.priorities.filter(priority => priority.workspaceId === input.workspaceId && priority.date === input.date)
      .map(priority => ({ id: priority.id, taskId: priority.taskId, date: priority.date, slot: priority.slot, createdAt: priority.createdAt }))
      .sort((a, b) => a.slot - b.slot);
  },
} }));
vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: {
  countInboxItems: async () => 0,
  listInboxItems: async () => ({ items: [], nextCursor: null }),
  createInboxItem: async () => { throw new Error("No se esperaba crear ideas en este flujo."); },
  updateInboxItem: async () => { throw new Error("No se esperaba editar ideas en este flujo."); },
  deleteInboxItem: async () => undefined,
} }));

import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { TaskBoard } from "@/features/tasks/components/TaskBoard";

function makeTask(input: {
  id: string;
  title: string;
  status: Task["status"];
  dueDate?: string | null;
  completedAt?: string | null;
  workspaceId?: string;
  position?: number;
}): Task {
  return {
    id: input.id,
    workspace_id: input.workspaceId ?? WORKSPACE_A,
    title: input.title,
    description: null,
    status: input.status,
    priority: input.status === "todo" ? "high" : "medium",
    due_date: input.dueDate ?? null,
    completed_at: input.completedAt ?? null,
    position: input.position ?? 1024,
    source_inbox_item_id: null,
    created_at: `${LIMA_TODAY}T12:00:00.000Z`,
    updated_at: `${LIMA_TODAY}T12:00:00.000Z`,
  };
}

function makePriority(id: string, taskId: string, date: string, slot: number, workspaceId = WORKSPACE_A) {
  return { id, taskId, date, slot, createdAt: `${date}T12:00:00.000Z`, workspaceId };
}

function renderFlow() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 5 * 60_000 }, mutations: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<><DashboardPage /><Link to="/tareas">Ir a Tareas</Link><Link to="/workspace-b">Ver otro workspace</Link></>} />
          <Route path="/tareas" element={<><Link to="/">Ir al Dashboard</Link><TaskBoard workspaceId={WORKSPACE_A} timezone="America/Lima" /></>} />
          <Route path="/workspace-b" element={<><Link to="/">Ir al Dashboard</Link><TaskBoard workspaceId={WORKSPACE_B} timezone="America/Lima" /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, ...view };
}

function statText(label: string): HTMLElement {
  const card = screen.getByText(label).closest(".rounded-card");
  if (!(card instanceof HTMLElement)) throw new Error(`No existe la tarjeta ${label}`);
  return card;
}

function priorityTitles(): string[] {
  const list = screen.getByRole("list", { name: "Prioridades ordenadas de hoy" });
  return Array.from(list.querySelectorAll(":scope > li"))
    .map(item => item.querySelector("span.break-words")?.textContent)
    .filter((title): title is string => Boolean(title));
}

async function choosePriority(user: ReturnType<typeof userEvent.setup>, slot: number, title: string) {
  const slotLabel = screen.getByLabelText(`Prioridad ${slot}`);
  const slotRow = slotLabel.closest("li");
  if (!slotRow) throw new Error(`No existe el espacio ${slot}`);
  await user.click(within(slotRow).getByRole("button", { name: "Elegir tarea" }));
  await user.click(screen.getByRole("button", { name: title }));
}

function taskCard(title: string): HTMLElement {
  const heading = screen.getByRole("heading", { name: title });
  const card = heading.closest("li");
  if (!card) throw new Error(`No existe la tarjeta ${title}`);
  return card;
}

describe("flujo completo de Dashboard de Fase 4", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 23:45 en Lima el 10 de diciembre; UTC ya está en el día 11.
    vi.setSystemTime(new Date("2026-12-11T04:45:00.000Z"));
    memory.tasks = [
      makeTask({ id: "task-overdue", title: "Tarea vencida", status: "todo", dueDate: addDays(LIMA_TODAY, -1), position: 1024 }),
      makeTask({ id: "task-progress", title: "Tarea en proceso", status: "in_progress", dueDate: LIMA_TODAY, position: 2048 }),
      makeTask({ id: "task-no-date", title: "Tarea sin fecha", status: "todo", position: 3072 }),
      makeTask({ id: "task-done-late", title: "Tarea hecha 23:30 Lima", status: "done", completedAt: "2026-12-11T04:30:00.000Z", position: 1024 }),
    ];
    memory.priorities = [];
    memory.nextPriorityId = 0;
    memory.failNextMove = false;
    memory.profile = { isPending: false, isError: false, data: { default_workspace_id: WORKSPACE_A, timezone: "America/Lima" }, refetch: vi.fn() };
  });

  afterEach(() => { vi.useRealTimers(); });

  it("recorre estadísticas, prioridades, Kanban, gamificación, rollback y aislamiento de workspace", async () => {
    const user = userEvent.setup();
    const { client } = renderFlow();

    await waitFor(() => expect(statText("Pendientes")).toHaveTextContent("3"));
    expect(statText("Completadas")).toHaveTextContent("1");
    expect(within(statText("Completadas")).getByText("1 en total")).toBeInTheDocument();
    expect(statText("Atrasadas")).toHaveTextContent("1");
    expect(statText("Racha actual")).toHaveTextContent("0");

    await choosePriority(user, 1, "Tarea vencida");
    await choosePriority(user, 2, "Tarea en proceso");
    await choosePriority(user, 3, "Tarea sin fecha");
    await waitFor(() => expect(priorityTitles()).toEqual(["Tarea vencida", "Tarea en proceso", "Tarea sin fecha"]));

    await user.click(screen.getByRole("button", { name: "Bajar Tarea en proceso" }));
    await waitFor(() => expect(priorityTitles()).toEqual(["Tarea vencida", "Tarea sin fecha", "Tarea en proceso"]));
    await user.click(screen.getByRole("button", { name: "Subir Tarea en proceso" }));
    await waitFor(() => expect(priorityTitles()).toEqual(["Tarea vencida", "Tarea en proceso", "Tarea sin fecha"]));

    await user.click(screen.getByRole("button", { name: "Quitar Tarea sin fecha" }));
    await waitFor(() => expect(memory.priorities.filter(priority => priority.date === LIMA_TODAY)).toHaveLength(2));
    await choosePriority(user, 3, "Tarea sin fecha");
    await waitFor(() => expect(priorityTitles()).toEqual(["Tarea vencida", "Tarea en proceso", "Tarea sin fecha"]));

    const historyTask = makeTask({ id: "task-history", title: "Historial exitoso ayer", status: "done", completedAt: "2026-12-10T04:30:00.000Z", position: 2048 });
    memory.tasks.push(historyTask);
    memory.priorities.push(makePriority("priority-yesterday", historyTask.id, addDays(LIMA_TODAY, -1), 1));
    await act(async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["tasks", WORKSPACE_A] }),
        client.invalidateQueries({ queryKey: ["priorities", WORKSPACE_A] }),
      ]);
    });
    await waitFor(() => expect(statText("Racha actual")).toHaveTextContent("1"));
    expect(within(statText("Racha actual")).getByText("Mejor: 1")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Completar Tarea vencida" }));
    await waitFor(() => {
      expect(statText("Pendientes")).toHaveTextContent("2");
      expect(statText("Atrasadas")).toHaveTextContent("0");
      expect(statText("Completadas")).toHaveTextContent("2");
    });

    await user.click(screen.getByRole("link", { name: "Ir a Tareas" }));
    const completedColumn = screen.getByRole("list", { name: "Tareas Completadas" });
    expect(await within(completedColumn).findByRole("heading", { name: "Tarea vencida" })).toBeInTheDocument();
    await user.selectOptions(within(taskCard("Tarea en proceso")).getByRole("combobox", { name: "Mover tarea a" }), "done");
    await waitFor(() => expect(screen.getByRole("list", { name: "Tareas Completadas" })).toContainElement(screen.getByRole("heading", { name: "Tarea en proceso" })));

    await user.click(screen.getByRole("link", { name: "Ir al Dashboard" }));
    expect(screen.getByText("Tarea en proceso").className).toContain("line-through");
    memory.failNextMove = true;
    const failedCompletion = screen.getByRole("checkbox", { name: "Completar Tarea sin fecha" });
    await user.click(failedCompletion);
    expect(await screen.findByRole("alert")).toHaveTextContent("Fallo de red al completar la tarea.");
    await waitFor(() => {
      expect(failedCompletion).not.toBeChecked();
      expect(statText("Pendientes")).toHaveTextContent("1");
    });

    await user.click(failedCompletion);
    await waitFor(() => expect(screen.getByText("¡Tres de tres! Día completado")).toBeInTheDocument());
    expect(statText("Pendientes")).toHaveTextContent("0");
    expect(statText("Atrasadas")).toHaveTextContent("0");
    expect(statText("Completadas")).toHaveTextContent("4");
    expect(within(statText("Completadas")).getByText("5 en total")).toBeInTheDocument();

    const todaySummary = screen.getByRole("listitem", { name: /jueves 10 de diciembre, Éxito, 3 de 3 prioridades completadas/ });
    expect(todaySummary).toHaveAttribute("aria-current", "date");
    expect(statText("Racha actual")).toHaveTextContent("2");
    expect(within(statText("Racha actual")).getByText("Mejor: 2")).toBeInTheDocument();

    const expectedXp = memory.tasks.filter(task => task.status === "done").length * XP_PER_TASK
      + memory.priorities.filter(priority => {
        const task = memory.tasks.find(item => item.id === priority.taskId);
        return task?.completed_at !== null && task?.completed_at !== undefined
          && toLocalDate(task.completed_at, "America/Lima") <= priority.date;
      }).length * XP_PER_PRIORITY
      + 2 * XP_PER_SUCCESS_DAY;
    expect(expectedXp).toBe(120);
    expect(screen.getByText(`${expectedXp} XP totales`)).toBeInTheDocument();
    expect(screen.getByText("2 de 5 días esta semana · faltan 3 días")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuemax", String(LEVEL_WEEK_TARGET));
    expect(screen.getByText("Nivel 1")).toBeInTheDocument();
    expect(screen.getByText("Semanas superadas: 0")).toBeInTheDocument();
    expect(LEVEL_WEEK_TARGET).toBe(5);

    memory.tasks.push(makeTask({ id: "workspace-b-task", title: "Solo workspace B", status: "todo", workspaceId: WORKSPACE_B }));
    await user.click(screen.getByRole("link", { name: "Ver otro workspace" }));
    expect(await screen.findByRole("heading", { name: "Solo workspace B" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tarea vencida" })).not.toBeInTheDocument();
    expect(client.getQueryData<Task[]>(["tasks", WORKSPACE_B])).toEqual(expect.arrayContaining([expect.objectContaining({ id: "workspace-b-task" })]));
    expect(client.getQueryData<Task[]>(["tasks", WORKSPACE_A])).not.toEqual(client.getQueryData<Task[]>(["tasks", WORKSPACE_B]));
  }, 20_000);
});
