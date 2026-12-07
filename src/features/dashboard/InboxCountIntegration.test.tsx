import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  count: 4,
  nextId: 0,
  countInboxItems: vi.fn(async () => mocks.count),
  createInboxItem: vi.fn(async (input: { workspaceId: string; content: string; source: "text" | "voice" }) => {
    mocks.count += 1;
    mocks.nextId += 1;
    return { id: `idea-${mocks.nextId}`, workspace_id: input.workspaceId, content: input.content, source: input.source, created_at: new Date().toISOString() };
  }),
  deleteInboxItem: vi.fn(async () => { mocks.count -= 1; }),
}));
vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: {
  countInboxItems: () => mocks.countInboxItems(),
  createInboxItem: (input: { workspaceId: string; content: string; source: "text" | "voice" }) => mocks.createInboxItem(input),
  deleteInboxItem: () => mocks.deleteInboxItem(),
} }));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => ({ isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000" } }) }));
import { CaptureIdeaCard } from "@/features/dashboard/CaptureIdeaCard";
import { PendingIdeasStat } from "@/features/dashboard/PendingIdeasStat";
import { useDeleteInboxItem } from "@/features/inbox/hooks/useDeleteInboxItem";

function DeleteIdeaButton() {
  const remove = useDeleteInboxItem("123e4567-e89b-42d3-a456-426614174000");
  return <button type="button" onClick={() => remove.mutate("idea-existing")}>Borrar idea</button>;
}

function renderWithClient(children: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>);
}

describe("integración del conteo de ideas", () => {
  beforeEach(() => { mocks.count = 4; mocks.nextId = 0; vi.clearAllMocks(); });

  it("actualiza Pendientes al guardar desde CaptureIdeaCard sin recargar", async () => {
    const user = userEvent.setup();
    renderWithClient(<><CaptureIdeaCard /><PendingIdeasStat /></>);
    await waitFor(() => expect(screen.getByText("4", { exact: true })).toBeInTheDocument());
    await user.type(screen.getByLabelText("Idea o pendiente"), "Preparar propuesta");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.getByText("5", { exact: true })).toBeInTheDocument());
    expect(screen.getByText("Guardado en tu bandeja.")).toBeInTheDocument();
    expect(mocks.createInboxItem).toHaveBeenCalledOnce();
  });

  it("actualiza Pendientes al borrar con useDeleteInboxItem sin recargar", async () => {
    const user = userEvent.setup();
    renderWithClient(<><PendingIdeasStat /><DeleteIdeaButton /></>);
    await waitFor(() => expect(screen.getByText("4", { exact: true })).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Borrar idea" }));
    await waitFor(() => expect(screen.getByText("3", { exact: true })).toBeInTheDocument());
    expect(mocks.deleteInboxItem).toHaveBeenCalledOnce();
  });
});
