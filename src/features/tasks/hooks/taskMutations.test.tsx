import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ createTask: vi.fn(), updateTask: vi.fn(), deleteTask: vi.fn(), moveTask: vi.fn() }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocked }));
import { useCreateTask } from "@/features/tasks/hooks/useCreateTask";
import { useUpdateTask } from "@/features/tasks/hooks/useUpdateTask";
import { useDeleteTask } from "@/features/tasks/hooks/useDeleteTask";
import { useMoveTask } from "@/features/tasks/hooks/useMoveTask";
import type { Task } from "@/features/tasks/types";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const row: Task = {
  id: "task-1", workspace_id: workspaceId, title: "Original", description: null, status: "todo", priority: "medium",
  due_date: null, completed_at: null, position: 1024, source_inbox_item_id: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function harness(initial: Task[] = [row]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(["tasks", workspaceId], initial);
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = renderHook(() => ({ create: useCreateTask(workspaceId), update: useUpdateTask(workspaceId), remove: useDeleteTask(workspaceId), move: useMoveTask(workspaceId) }), { wrapper });
  return { client, hook, key: ["tasks", workspaceId] };
}

describe("mutaciones optimistas de tareas", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("crea optimistamente y revierte si create falla; mutateAsync rechaza", async () => {
    const pending = deferred<Task>();
    mocked.createTask.mockReturnValue(pending.promise);
    const { client, hook, key } = harness();
    let request!: Promise<Task>;
    act(() => { request = hook.result.current.create.mutateAsync({ workspaceId, title: "Nueva" }); });
    await waitFor(() => expect(client.getQueryData<Task[]>(key)).toHaveLength(2));
    expect(client.getQueryData<Task[]>(key)?.some(item => item.title === "Nueva")).toBe(true);
    const failure = new Error("create falló");
    await act(async () => { pending.reject(failure); await expect(request).rejects.toBe(failure); });
    await waitFor(() => expect(client.getQueryData(key)).toEqual([row]));
  });

  it("actualiza optimistamente y revierte si update falla", async () => {
    const pending = deferred<Task>();
    mocked.updateTask.mockReturnValue(pending.promise);
    const { client, hook, key } = harness();
    let request!: Promise<Task>;
    act(() => { request = hook.result.current.update.mutateAsync({ id: row.id, title: "Editada" }); });
    await waitFor(() => expect(client.getQueryData<Task[]>(key)?.[0].title).toBe("Editada"));
    await act(async () => { pending.reject(new Error("update falló")); await expect(request).rejects.toThrow("update falló"); });
    await waitFor(() => expect(client.getQueryData(key)).toEqual([row]));
  });

  it("borra optimistamente y revierte si delete falla", async () => {
    const pending = deferred<void>();
    mocked.deleteTask.mockReturnValue(pending.promise);
    const { client, hook, key } = harness();
    let request!: Promise<void>;
    act(() => { request = hook.result.current.remove.mutateAsync(row.id); });
    await waitFor(() => expect(client.getQueryData<Task[]>(key)).toEqual([]));
    await act(async () => { pending.reject(new Error("delete falló")); await expect(request).rejects.toThrow("delete falló"); });
    await waitFor(() => expect(client.getQueryData(key)).toEqual([row]));
  });

  it("mueve optimistamente, ajusta completed_at y revierte si move falla", async () => {
    const pending = deferred<Task>();
    mocked.moveTask.mockReturnValue(pending.promise);
    const { client, hook, key } = harness();
    let request!: Promise<Task>;
    act(() => { request = hook.result.current.move.mutateAsync({ id: row.id, status: "done", position: 77 }); });
    await waitFor(() => expect(client.getQueryData<Task[]>(key)?.[0].status).toBe("done"));
    expect(client.getQueryData<Task[]>(key)?.[0].completed_at).toEqual(expect.any(String));
    await act(async () => { pending.reject(new Error("move falló")); await expect(request).rejects.toThrow("move falló"); });
    await waitFor(() => expect(client.getQueryData(key)).toEqual([row]));
  });

  it("limpia completed_at al salir de done y conserva mutateAsync rechazado", async () => {
    const doneTask = { ...row, status: "done" as const, completed_at: "2026-02-01T00:00:00Z" };
    const pending = deferred<Task>();
    mocked.moveTask.mockReturnValue(pending.promise);
    const { client, hook, key } = harness([doneTask]);
    let request!: Promise<Task>;
    act(() => { request = hook.result.current.move.mutateAsync({ id: row.id, status: "in_progress", position: 2048 }); });
    await waitFor(() => expect(client.getQueryData<Task[]>(key)?.[0]).toMatchObject({ status: "in_progress", completed_at: null }));
    pending.resolve({ ...doneTask, status: "in_progress", position: 2048, completed_at: null });
    await act(async () => { await request; });
    await waitFor(() => expect(client.getQueryData<Task[]>(key)?.[0].completed_at).toBeNull());
  });

  it("vincula y desvincula una tarea con goal_id y actualiza la caché compartida", async () => {
    const goalId = "123e4567-e89b-42d3-a456-426614174099";
    mocked.updateTask.mockResolvedValue({ ...row, goal_id: goalId });
    const { client, hook, key } = harness();
    await act(async () => { await hook.result.current.update.mutateAsync({ id: row.id, goalId }); });
    expect(client.getQueryData<Task[]>(key)?.[0].goal_id).toBe(goalId);
    expect(mocked.updateTask).toHaveBeenCalledWith({ id: row.id, goalId });
    mocked.updateTask.mockResolvedValue({ ...row, goal_id: null });
    await act(async () => { await hook.result.current.update.mutateAsync({ id: row.id, goalId: null }); });
    expect(client.getQueryData<Task[]>(key)?.[0].goal_id).toBeNull();
  });

  it("invalida prioridades al completar una tarea y al eliminarla", async () => {
    const doneTask = { ...row, status: "done" as const, completed_at: "2026-12-08T12:00:00Z" };
    mocked.moveTask.mockResolvedValue(doneTask);
    mocked.deleteTask.mockResolvedValue(undefined);
    const { client, hook } = harness();
    const priorityKey = ["priorities", workspaceId, "2026-12-08", "2026-12-08"];
    client.setQueryData(priorityKey, []);
    await act(async () => { await hook.result.current.move.mutateAsync({ id: row.id, status: "done", position: row.position }); });
    await waitFor(() => expect(client.getQueryState(priorityKey)?.isInvalidated).toBe(true));
    client.getQueryCache().find({ queryKey: priorityKey })?.setState({ isInvalidated: false });
    await act(async () => { await hook.result.current.remove.mutateAsync(row.id); });
    await waitFor(() => expect(client.getQueryState(priorityKey)?.isInvalidated).toBe(true));
  });
});
