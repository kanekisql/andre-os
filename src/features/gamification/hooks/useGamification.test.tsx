import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyPriority } from "@/features/priorities/types";
import type { Task } from "@/features/tasks/types";

const mocked = vi.hoisted(() => ({
  listTasks: vi.fn(),
  listPriorities: vi.fn(),
  moveTask: vi.fn(),
  profile: { isPending: false, isError: false, data: { default_workspace_id: "workspace-1", timezone: "America/Lima" } },
}));

vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocked.profile }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: { listTasks: mocked.listTasks, moveTask: mocked.moveTask } }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: { listPriorities: mocked.listPriorities } }));

import { useGamification } from "@/features/gamification/hooks/useGamification";
import { useMoveTask } from "@/features/tasks/hooks/useMoveTask";

const workspaceId = "workspace-1";
const today = "2026-12-10";

function makeTask(id: string, status: Task["status"], dueDate: string | null = null, completedAt: string | null = null): Task {
  return {
    id, workspace_id: workspaceId, title: id, description: null, status, priority: "medium", due_date: dueDate,
    completed_at: completedAt, position: 1024, source_inbox_item_id: null,
    created_at: `${today}T00:00:00.000Z`, updated_at: `${today}T00:00:00.000Z`,
  };
}

function makePriority(id: string, taskId: string, date: string): DailyPriority {
  return { id, taskId, date, slot: 1, createdAt: `${date}T00:00:00.000Z` };
}

function createClient(tasks: Task[] = [], priorities: DailyPriority[] = [], seedPriorityQuery = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(["tasks", workspaceId], tasks);
  if (seedPriorityQuery) client.setQueryData(["priorities", workspaceId, "2026-06-14", today], priorities);
  return client;
}

function wrapperFor(client: QueryClient) {
  return ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useGamification", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00.000Z"));
    mocked.profile = { isPending: false, isError: false, data: { default_workspace_id: workspaceId, timezone: "America/Lima" } };
    mocked.listTasks.mockResolvedValue([]);
    mocked.listPriorities.mockResolvedValue([]);
    mocked.moveTask.mockImplementation(async (input: { id: string; status: Task["status"]; position: number }) => ({
      ...makeTask(input.id, input.status, null, "2026-12-10T12:00:00.000Z"), position: input.position,
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("calcula pendientes, completadas de hoy, completadas totales y atrasadas", async () => {
    const tasks = [
      makeTask("todo-vencida", "todo", "2026-12-09"),
      makeTask("en-progreso", "in_progress", today),
      makeTask("todo-sin-fecha", "todo"),
      makeTask("hecha-hoy", "done", null, "2026-12-10T18:00:00.000Z"),
      makeTask("hecha-antes", "done", null, "2026-12-09T18:00:00.000Z"),
    ];
    const client = createClient(tasks);
    const { result } = renderHook(() => useGamification(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.stats).toEqual({ pending: 3, completedToday: 1, completedTotal: 2, overdue: 1 });
  });

  it("usa la fecha local del perfil para today y completedToday", async () => {
    vi.setSystemTime(new Date("2026-12-11T06:00:00.000Z"));
    const task = makeTask("hecha-cerca-de-medianoche", "done", null, "2026-12-11T04:30:00.000Z");
    const client = createClient([task]);
    const { result, rerender } = renderHook(() => useGamification(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.today).toBe("2026-12-11");
    expect(result.current.stats.completedToday).toBe(0);

    mocked.profile = { isPending: false, isError: false, data: { default_workspace_id: workspaceId, timezone: "UTC" } };
    rerender();
    await waitFor(() => expect(result.current.today).toBe("2026-12-11"));
    expect(result.current.stats.completedToday).toBe(1);
  });

  it("deriva racha, semana, nivel y XP de prioridades mockeadas", async () => {
    const dates = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-09", today];
    const tasks = dates.map((date, index) => makeTask(`done-${index}`, "done", null, `${date}T18:00:00.000Z`));
    const priorities = dates.map((date, index) => makePriority(`priority-${index}`, `done-${index}`, date));
    const client = createClient(tasks, priorities);
    const { result } = renderHook(() => useGamification(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.streak).toEqual({ current: 2, longest: 5 });
    expect(result.current.week.successCount).toBe(2);
    expect(result.current.level.level).toBe(2);
    expect(result.current.xp).toBe(280);
  });

  it("conserva estadísticas de tareas y neutraliza gamificación si falla prioridades", async () => {
    mocked.listPriorities.mockRejectedValueOnce(new Error("sin tabla de prioridades"));
    const client = createClient([makeTask("abierta", "todo", "2026-12-09")], [], false);
    const { result } = renderHook(() => useGamification(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.prioritiesError).toBe(true));
    expect(result.current.stats).toEqual({ pending: 1, completedToday: 0, completedTotal: 0, overdue: 1 });
    expect(result.current.tasksError).toBe(false);
    expect(result.current.isError).toBe(true);
    expect(result.current.streak).toEqual({ current: 0, longest: 0 });
    expect(result.current.level.level).toBe(1);
    expect(result.current.xp).toBe(0);
  });

  it("refleja una tarea completada a través de la caché compartida de QueryClient", async () => {
    const client = createClient([makeTask("task-1", "todo")]);
    const done = makeTask("task-1", "done", null, "2026-12-10T12:00:00.000Z");
    mocked.listTasks.mockResolvedValue([done]);
    mocked.moveTask.mockResolvedValue(done);
    const wrapper = wrapperFor(client);
    const hook = renderHook(() => useGamification(), { wrapper });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    const controls = renderHook(() => useMoveTask(workspaceId), { wrapper });
    await act(async () => {
      await controls.result.current.mutateAsync({ id: "task-1", status: "done", position: 1024 });
    });
    await waitFor(() => expect(hook.result.current.stats.completedTotal).toBe(1));
    expect(hook.result.current.stats.pending).toBe(0);
  });

  it("consulta prioridades en la ventana de 180 días con una clave distinta a la tarjeta diaria", async () => {
    const client = createClient([], [], false);
    const { result } = renderHook(() => useGamification(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mocked.listPriorities).toHaveBeenCalledWith(workspaceId, "2026-06-14", today);
    expect(client.getQueryData(["priorities", workspaceId, today, today])).toBeUndefined();
  });
});
