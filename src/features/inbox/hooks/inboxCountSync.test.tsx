import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ count: 2, createInboxItem: vi.fn(), deleteInboxItem: vi.fn() }));
vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: {
  countInboxItems: vi.fn(async () => mocked.count),
  createInboxItem: vi.fn(async (input) => { mocked.count += 1; return { id: "new", workspace_id: input.workspaceId, content: input.content, source: input.source, created_at: "now" }; }),
  deleteInboxItem: mocked.deleteInboxItem,
} }));
import { useCreateInboxItem } from "@/features/inbox/hooks/useCreateInboxItem";
import { useDeleteInboxItem } from "@/features/inbox/hooks/useDeleteInboxItem";
import { useInboxCount } from "@/features/inbox/hooks/useInboxCount";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
describe("sincronización del conteo de bandeja", () => {
  beforeEach(() => {
    mocked.count = 2;
    vi.clearAllMocks();
    mocked.deleteInboxItem.mockImplementation(async () => { mocked.count -= 1; });
  });
  it("incrementa al guardar y decrementa al borrar sin recargar", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["inbox-count", workspaceId], 2);
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => ({ count: useInboxCount(workspaceId), create: useCreateInboxItem(workspaceId), remove: useDeleteInboxItem(workspaceId) }), { wrapper });
    await waitFor(() => expect(result.current.count.data).toBe(2));
    await act(async () => { await result.current.create.mutateAsync({ workspaceId, content: "idea", source: "text" }); });
    await waitFor(() => expect(result.current.count.data).toBe(3));
    await act(async () => { await result.current.remove.mutateAsync("new"); });
    await waitFor(() => expect(result.current.count.data).toBe(2));
  });

  it("mantiene el rechazo observable de mutateAsync al fallar el borrado", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useDeleteInboxItem(workspaceId), { wrapper });
    const failure = new Error("falló el borrado");
    mocked.deleteInboxItem.mockRejectedValueOnce(failure);

    await act(async () => {
      await expect(result.current.mutateAsync("item-id")).rejects.toBe(failure);
    });
  });
});
