import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Goal, GoalMilestone } from "@/features/goals/types";
import type { Task } from "@/features/tasks/types";

const mocked = vi.hoisted(() => ({ createGoal: vi.fn(), updateGoal: vi.fn(), setGoalStatus: vi.fn(), deleteGoal: vi.fn(), createMilestone: vi.fn(), toggleMilestone: vi.fn(), deleteMilestone: vi.fn() }));
vi.mock("@/features/goals/services/goalService", () => ({ goalService: mocked }));
import { useCreateGoal, useCreateMilestone, useDeleteGoal, useDeleteMilestone, useSetGoalStatus, useToggleMilestone, useUpdateGoal } from "@/features/goals/hooks/useGoalMutations";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const goalId = "123e4567-e89b-42d3-a456-426614174001";
const milestoneId = "123e4567-e89b-42d3-a456-426614174002";
const goal: Goal = { id: goalId, workspaceId, createdBy: "user-1", title: "Meta", description: null, category: "Personal", startDate: "2026-12-01", targetDate: "2027-01-01", status: "active", completedAt: null, archivedAt: null, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" };
const milestone: GoalMilestone = { id: milestoneId, goalId, workspaceId, createdBy: "user-1", title: "Primer paso", dueDate: null, done: false, doneAt: null, position: 1, createdAt: goal.createdAt, updatedAt: goal.updatedAt };
const task: Task = { id: "123e4567-e89b-42d3-a456-426614174003", workspace_id: workspaceId, title: "Tarea vinculada", description: null, status: "todo", priority: "medium", due_date: null, completed_at: null, position: 1, source_inbox_item_id: null, goal_id: goalId, created_at: goal.createdAt, updated_at: goal.updatedAt };

function harness() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(["goals", workspaceId], [goal]);
  client.setQueryData(["milestones", workspaceId], [milestone]);
  client.setQueryData(["tasks", workspaceId], [task]);
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = renderHook(() => ({
    createGoal: useCreateGoal(workspaceId), updateGoal: useUpdateGoal(workspaceId), setStatus: useSetGoalStatus(workspaceId), deleteGoal: useDeleteGoal(workspaceId),
    createMilestone: useCreateMilestone(workspaceId), toggleMilestone: useToggleMilestone(workspaceId), deleteMilestone: useDeleteMilestone(workspaceId),
  }), { wrapper });
  return { client, hook };
}

function deferred<T>() {
  let resolve!: (value: T) => void; let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

describe("mutaciones de objetivos e hitos", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.useRealTimers());

  it("crea objetivo optimistamente y revierte fallo sin cambiar otros workspaces", async () => {
    const pending = deferred<Goal>(); mocked.createGoal.mockReturnValue(pending.promise);
    const { client, hook } = harness(); const otherKey = ["goals", "otro-workspace"] as const; client.setQueryData(otherKey, []);
    let request!: Promise<Goal>;
    act(() => { request = hook.result.current.createGoal.mutateAsync({ title: "Nuevo", startDate: "2026-12-12" }); });
    await waitFor(() => expect(client.getQueryData<Goal[]>(["goals", workspaceId])).toHaveLength(2));
    await act(async () => { pending.reject(new Error("sin conexión")); await expect(request).rejects.toThrow("sin conexión"); });
    expect(client.getQueryData(["goals", workspaceId])).toEqual([goal]); expect(client.getQueryData(otherKey)).toEqual([]);
  });

  it("usa el día local del cliente en el inicio optimista por defecto", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-12T02:00:00.000Z"));
    const local = new Date(); const expected = [local.getFullYear(), String(local.getMonth() + 1).padStart(2, "0"), String(local.getDate()).padStart(2, "0")].join("-");
    const pending = deferred<Goal>(); mocked.createGoal.mockReturnValue(pending.promise);
    const { client, hook } = harness(); let request!: Promise<Goal>;
    act(() => { request = hook.result.current.createGoal.mutateAsync({ title: "Fecha local" }); });
    await waitFor(() => expect(client.getQueryData<Goal[]>(["goals", workspaceId])?.[1].startDate).toBe(expected));
    await act(async () => { pending.reject(new Error("rollback")); await expect(request).rejects.toThrow("rollback"); });
  });

  it("actualiza datos y estado manual con marcas de tiempo optimistas", async () => {
    mocked.updateGoal.mockResolvedValue({ ...goal, title: "Meta editada" }); mocked.setGoalStatus.mockResolvedValue({ ...goal, status: "completed", completedAt: "2026-12-12T12:00:00Z" });
    const { client, hook } = harness();
    await act(async () => { await hook.result.current.updateGoal.mutateAsync({ id: goalId, title: "Meta editada" }); });
    expect(client.getQueryData<Goal[]>(["goals", workspaceId])?.[0].title).toBe("Meta editada");
    let request!: Promise<Goal>;
    act(() => { request = hook.result.current.setStatus.mutateAsync({ id: goalId, action: "complete" }); });
    await waitFor(() => expect(client.getQueryData<Goal[]>(["goals", workspaceId])?.[0]).toMatchObject({ status: "completed", completedAt: expect.any(String) }));
    await act(async () => { await request; });
  });

  it("crea, marca y elimina hitos con rollback e invalida progreso de objetivos", async () => {
    const created = { ...milestone, id: "123e4567-e89b-42d3-a456-426614174004", title: "Segundo paso" };
    mocked.createMilestone.mockResolvedValue(created);
    const pending = deferred<GoalMilestone>(); mocked.toggleMilestone.mockReturnValue(pending.promise);
    const { client, hook } = harness();
    await act(async () => { await hook.result.current.createMilestone.mutateAsync({ goalId, title: created.title }); });
    expect(client.getQueryData<GoalMilestone[]>(["milestones", workspaceId])).toHaveLength(2);
    let request!: Promise<GoalMilestone>;
    act(() => { request = hook.result.current.toggleMilestone.mutateAsync({ id: milestoneId, done: true }); });
    await waitFor(() => expect(client.getQueryData<GoalMilestone[]>(["milestones", workspaceId])?.[0]).toMatchObject({ done: true, doneAt: expect.any(String) }));
    await act(async () => { pending.reject(new Error("falló")); await expect(request).rejects.toThrow("falló"); });
    expect(client.getQueryData<GoalMilestone[]>(["milestones", workspaceId])?.[0]).toEqual(milestone);
    mocked.deleteMilestone.mockResolvedValue(undefined);
    await act(async () => { await hook.result.current.deleteMilestone.mutateAsync(milestoneId); });
    expect(client.getQueryData<GoalMilestone[]>(["milestones", workspaceId])?.some(item => item.id === milestoneId)).toBe(false);
    await waitFor(() => expect(client.getQueryState(["goals", workspaceId])?.isInvalidated).toBe(true));
  });

  it("al borrar objetivo limpia vínculos de tareas e hitos y revierte todas las cachés al fallar", async () => {
    const pending = deferred<void>(); mocked.deleteGoal.mockReturnValue(pending.promise);
    const { client, hook } = harness();
    let request!: Promise<void>;
    act(() => { request = hook.result.current.deleteGoal.mutateAsync(goalId); });
    await waitFor(() => {
      expect(client.getQueryData<Goal[]>(["goals", workspaceId])).toEqual([]);
      expect(client.getQueryData<GoalMilestone[]>(["milestones", workspaceId])).toEqual([]);
      expect(client.getQueryData<Task[]>(["tasks", workspaceId])?.[0].goal_id).toBeNull();
    });
    await act(async () => { pending.reject(new Error("rechazado")); await expect(request).rejects.toThrow("rechazado"); });
    expect(client.getQueryData(["goals", workspaceId])).toEqual([goal]);
    expect(client.getQueryData(["milestones", workspaceId])).toEqual([milestone]);
    expect(client.getQueryData(["tasks", workspaceId])).toEqual([task]);
  });

  it("al borrar objetivo exitosamente deja tareas desvinculadas en la caché compartida", async () => {
    mocked.deleteGoal.mockResolvedValue(undefined);
    const { client, hook } = harness();
    await act(async () => { await hook.result.current.deleteGoal.mutateAsync(goalId); });
    expect(client.getQueryData<Task[]>(["tasks", workspaceId])).toEqual([{ ...task, goal_id: null }]);
  });
});
