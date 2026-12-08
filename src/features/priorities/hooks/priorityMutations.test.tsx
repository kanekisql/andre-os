import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ addPriority: vi.fn(), removePriority: vi.fn(), reorderPriorities: vi.fn() }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: mocked }));
import { useAddPriority } from "@/features/priorities/hooks/useAddPriority";
import { useRemovePriority } from "@/features/priorities/hooks/useRemovePriority";
import { useReorderPriorities } from "@/features/priorities/hooks/useReorderPriorities";
import type { DailyPriority } from "@/features/priorities/types";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const taskId = "123e4567-e89b-42d3-a456-426614174001";
const item: DailyPriority = { id: "p1", taskId, date: "2026-12-08", slot: 1, createdAt: "2026-12-08T00:00:00Z" };
const key = ["priorities", workspaceId, "2026-12-08", "2026-12-08"];
function deferred<T>() { let resolve!: (value: T) => void; let reject!: (reason?: unknown) => void; const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
function harness() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData<DailyPriority[]>(key, [item]);
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = renderHook(() => ({ add: useAddPriority(workspaceId), remove: useRemovePriority(workspaceId), reorder: useReorderPriorities(workspaceId) }), { wrapper });
  return { client, hook };
}

describe("mutaciones optimistas de prioridades", () => {
  beforeEach(() => vi.clearAllMocks());
  it("agrega optimistamente y revierte al fallar", async () => {
    const pending = deferred<DailyPriority>(); mocked.addPriority.mockReturnValue(pending.promise);
    const { client, hook } = harness(); let request!: Promise<DailyPriority>;
    act(() => { request = hook.result.current.add.mutateAsync({ workspaceId, taskId: "123e4567-e89b-42d3-a456-426614174002", date: "2026-12-08" }); });
    await waitFor(() => expect(client.getQueryData<DailyPriority[]>(key)).toHaveLength(2));
    await act(async () => { pending.reject(new Error("falló")); await expect(request).rejects.toThrow("falló"); });
    await waitFor(() => expect(client.getQueryData(key)).toEqual([item]));
  });
  it("elimina optimistamente y revierte al fallar", async () => {
    const pending = deferred<void>(); mocked.removePriority.mockReturnValue(pending.promise);
    const { client, hook } = harness(); let request!: Promise<void>;
    act(() => { request = hook.result.current.remove.mutateAsync(item.id); });
    await waitFor(() => expect(client.getQueryData(key)).toEqual([]));
    await act(async () => { pending.reject(new Error("falló")); await expect(request).rejects.toThrow("falló"); });
    await waitFor(() => expect(client.getQueryData(key)).toEqual([item]));
  });
  it("reordena optimistamente y revierte al fallar", async () => {
    const other: DailyPriority = { ...item, id: "p2", taskId: "123e4567-e89b-42d3-a456-426614174002", slot: 2 };
    const { client, hook } = harness(); client.setQueryData<DailyPriority[]>(key, [item, other]);
    const pending = deferred<DailyPriority[]>(); mocked.reorderPriorities.mockReturnValue(pending.promise); let request!: Promise<DailyPriority[]>;
    act(() => { request = hook.result.current.reorder.mutateAsync({ workspaceId, date: item.date, orderedIds: [other.id, item.id] }); });
    await waitFor(() => expect(client.getQueryData<DailyPriority[]>(key)?.map(priority => priority.id)).toEqual([other.id, item.id]));
    await act(async () => { pending.reject(new Error("falló")); await expect(request).rejects.toThrow("falló"); });
    await waitFor(() => expect(client.getQueryData<DailyPriority[]>(key)?.map(priority => priority.id)).toEqual([item.id, other.id]));
  });
});
