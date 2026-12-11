import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  count: 4,
  nextId: 0,
  items: [] as Array<{ id: string; workspace_id: string; content: string; source: "text" | "voice"; created_at: string }>,
  countInboxItems: vi.fn(async () => mocks.count),
  createInboxItem: vi.fn(async (input: { workspaceId: string; content: string; source: "text" | "voice" }) => {
    mocks.count += 1;
    mocks.nextId += 1;
    const item = { id: `00000000-0000-4000-8000-${String(mocks.nextId).padStart(12, "0")}`, workspace_id: input.workspaceId, content: input.content, source: input.source, created_at: new Date(Date.now() + mocks.nextId).toISOString() };
    mocks.items.push(item);
    return item;
  }),
  listInboxItems: vi.fn(async ({ workspaceId }: { workspaceId: string }) => ({ items: mocks.items.filter((item) => item.workspace_id === workspaceId), nextCursor: null })),
  updateInboxItem: vi.fn(async (id: string, content: string) => { const item = mocks.items.find((row) => row.id === id)!; item.content = content; return item; }),
  deleteInboxItem: vi.fn(async (id: string) => { mocks.count -= 1; mocks.items = mocks.items.filter((item) => item.id !== id); }),
  listTasks: vi.fn(async () => []),
  listPriorities: vi.fn(async () => []),
}));
vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: {
  countInboxItems: () => mocks.countInboxItems(),
  listInboxItems: (input: { workspaceId: string }) => mocks.listInboxItems(input),
  createInboxItem: (input: { workspaceId: string; content: string; source: "text" | "voice" }) => mocks.createInboxItem(input),
  update: (id: string, content: string) => mocks.updateInboxItem(id, content),
  deleteInboxItem: (id: string) => mocks.deleteInboxItem(id),
} }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: { listTasks: () => mocks.listTasks(), createTask: vi.fn(), updateTask: vi.fn(), moveTask: vi.fn(), deleteTask: vi.fn() } }));
vi.mock("@/features/priorities/services/priorityService", () => ({ priorityService: { listPriorities: () => mocks.listPriorities(), addPriority: vi.fn(), removePriority: vi.fn(), reorderPriorities: vi.fn() } }));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => ({ isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000" } }) }));
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { useDeleteInboxItem } from "@/features/inbox/hooks/useDeleteInboxItem";
import { useInboxItems } from "@/features/inbox/hooks/useInboxItems";
import { useInboxCount } from "@/features/inbox/hooks/useInboxCount";
import { InboxList } from "@/features/inbox/components/InboxList";

function DeleteIdeaButton() {
  const remove = useDeleteInboxItem("123e4567-e89b-42d3-a456-426614174000");
  return <button type="button" onClick={() => remove.mutate("idea-existing")}>Borrar idea</button>;
}

function WorkspacePanel({ workspaceId }: { workspaceId: string }) {
  const list = useInboxItems(workspaceId);
  const count = useInboxCount(workspaceId);
  return <section aria-label={workspaceId}><span>{count.data}</span>{list.data?.pages.flatMap((page) => page.items).map((item) => <p key={item.id}>{item.content}</p>)}</section>;
}

function renderWithClient(children: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { ...render(<QueryClientProvider client={queryClient}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>), queryClient };
}

describe("integración del conteo de ideas", () => {
  beforeEach(() => { mocks.count = 4; mocks.nextId = 0; mocks.items = []; vi.clearAllMocks(); });

  it("actualiza Pendientes al guardar desde CaptureIdeaCard sin recargar", async () => {
    const user = userEvent.setup();
    renderWithClient(<DashboardPage />);
    await waitFor(() => expect(screen.getByText("4 ideas en la Bandeja", { exact: true })).toBeInTheDocument());
    await user.type(screen.getByLabelText("Idea o pendiente"), "Preparar propuesta");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.getByText("5 ideas en la Bandeja", { exact: true })).toBeInTheDocument());
    expect(screen.getByText("Guardado en tu bandeja.")).toBeInTheDocument();
    expect(mocks.createInboxItem).toHaveBeenCalledOnce();
  });

  it("actualiza Pendientes al borrar con useDeleteInboxItem sin recargar", async () => {
    const user = userEvent.setup();
    renderWithClient(<><DashboardPage /><DeleteIdeaButton /></>);
    await waitFor(() => expect(screen.getByText("4 ideas en la Bandeja", { exact: true })).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Borrar idea" }));
    await waitFor(() => expect(screen.getByText("3 ideas en la Bandeja", { exact: true })).toBeInTheDocument());
    expect(mocks.deleteInboxItem).toHaveBeenCalledOnce();
  });

  it("separa listas y claves de conteo por espacio de trabajo", async () => {
    const a = "workspace-a";
    const b = "workspace-b";
    mocks.items = [
      { id: "a-1", workspace_id: a, content: "Dato A", source: "text", created_at: "2026-01-02T00:00:00Z" },
      { id: "b-1", workspace_id: b, content: "Dato B", source: "text", created_at: "2026-01-01T00:00:00Z" },
    ];
    const view = renderWithClient(<><WorkspacePanel workspaceId={a} /><WorkspacePanel workspaceId={b} /></>);
    expect(await screen.findByText("Dato B")).toBeInTheDocument();
    expect(screen.getByLabelText(b)).toHaveTextContent("Dato B");
    expect(screen.getByLabelText(b)).not.toHaveTextContent("Dato A");
    await waitFor(() => {
      expect(view.queryClient.getQueryData(["inbox", a])).toBeDefined();
      expect(view.queryClient.getQueryData(["inbox", b])).toBeDefined();
      expect(view.queryClient.getQueryData(["inbox-count", a])).toBe(4);
      expect(view.queryClient.getQueryData(["inbox-count", b])).toBe(4);
    });
  });

  it("captura, vuelve a montar la Bandeja, edita y elimina con el conteo sincronizado", async () => {
    const user = userEvent.setup();
    const dashboard = renderWithClient(<DashboardPage />);
    await waitFor(() => expect(screen.getByText("4 ideas en la Bandeja", { exact: true })).toBeInTheDocument());
    await user.type(screen.getByLabelText("Idea o pendiente"), "Revisar presupuesto");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.getByText("5 ideas en la Bandeja", { exact: true })).toBeInTheDocument());
    dashboard.unmount();

    render(<QueryClientProvider client={dashboard.queryClient}><MemoryRouter><DashboardPage /><InboxList workspaceId="123e4567-e89b-42d3-a456-426614174000" timezone="UTC" /></MemoryRouter></QueryClientProvider>);
    await screen.findByText("Revisar presupuesto");
    await user.click(screen.getByRole("button", { name: "Editar idea" }));
    const field = screen.getByRole("textbox", { name: "Editar idea" });
    await user.clear(field);
    await user.type(field, "Presupuesto actualizado");
    await user.click(screen.getAllByRole("button", { name: "Guardar" })[1]!);
    await screen.findByText("Presupuesto actualizado");
    await user.click(screen.getByRole("button", { name: "Eliminar idea" }));
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(screen.getByText("4 ideas en la Bandeja", { exact: true })).toBeInTheDocument());
    expect(screen.queryByText("Ideas recientes")).not.toBeInTheDocument();
  });
});
