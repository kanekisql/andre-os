import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ listGoals: vi.fn(), listMilestones: vi.fn() }));
vi.mock("@/features/goals/services/goalService", () => ({ goalService: mocked }));
import { useGoals } from "@/features/goals/hooks/useGoals";
import { useMilestones } from "@/features/goals/hooks/useMilestones";

const workspaceA = "123e4567-e89b-42d3-a456-426614174000";
const workspaceB = "123e4567-e89b-42d3-a456-426614174001";

describe("consultas de objetivos", () => {
  it("usa una consulta de objetivos con todos los estados y claves aisladas por workspace", async () => {
    mocked.listGoals.mockImplementation(async (workspaceId: string) => [{ id: workspaceId }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => [useGoals(workspaceA), useGoals(workspaceB)], { wrapper });
    await waitFor(() => expect(result.current.every(query => query.isSuccess)).toBe(true));
    expect(mocked.listGoals).toHaveBeenCalledWith(workspaceA, { includeArchived: true });
    expect(client.getQueryData(["goals", workspaceA])).toEqual([{ id: workspaceA }]);
    expect(client.getQueryData(["goals", workspaceB])).toEqual([{ id: workspaceB }]);
  });

  it("consulta hitos una vez por workspace y usa la clave exigida", async () => {
    mocked.listMilestones.mockImplementation(async (workspaceId: string) => [{ workspaceId }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useMilestones(workspaceA), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocked.listMilestones).toHaveBeenCalledTimes(1);
    expect(mocked.listMilestones).toHaveBeenCalledWith(workspaceA);
    expect(client.getQueryData(["milestones", workspaceA])).toEqual([{ workspaceId: workspaceA }]);
  });
});
