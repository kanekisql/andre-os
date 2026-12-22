import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InboxItem } from "@/features/inbox/types";

const mocks = vi.hoisted(() => ({ list: vi.fn(), count: vi.fn(), remove: vi.fn(), update: vi.fn(), listTasks: vi.fn(), createTask: vi.fn() }));
vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: { listInboxItems: mocks.list, countInboxItems: mocks.count, deleteInboxItem: mocks.remove, update: mocks.update } }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: { listTasks: mocks.listTasks, createTask: mocks.createTask } }));
import { InboxList } from "@/features/inbox/components/InboxList";
import type { Task } from "@/features/tasks/types";
import { TaskBoard } from "@/features/tasks/components/TaskBoard";
import { AppError } from "@/lib/errors/AppError";

const workspaceId = "550e8400-e29b-41d4-a716-446655440000";
const hidden = new Set<string>();
const rows: InboxItem[] = Array.from({ length: 45 }, (_, index) => ({ id: `00000000-0000-4000-8000-${index.toString().padStart(12, "0")}`, workspace_id: workspaceId, content: `Idea ${index}`, source: "text", created_at: new Date(Date.UTC(2026, 10, 22, 12, 0, 45 - index)).toISOString() }));
function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/bandeja"]}>
        <Routes>
          <Route path="/bandeja" element={<InboxList workspaceId={workspaceId} timezone="UTC" />} />
          <Route path="/tareas" element={<TaskBoard workspaceId={workspaceId} timezone="UTC" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}
function cursorPage({ cursor, limit = 20 }: { cursor?: { createdAt: string; id: string }; limit?: number }) {
  const available = rows.filter((row) => !hidden.has(row.id));
  let start = 0;
  if (cursor) start = available.findIndex((row) => row.created_at < cursor.createdAt || (row.created_at === cursor.createdAt && row.id < cursor.id));
  if (cursor && start < 0) start = available.length;
  const items = available.slice(start, start + limit);
  return { items, nextCursor: start + limit < available.length ? { createdAt: items.at(-1)!.created_at, id: items.at(-1)!.id } : null };
}

describe("InboxList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hidden.clear();
    rows.forEach((item, index) => { item.content = `Idea ${index}`; });
    mocks.list.mockImplementation(cursorPage);
    mocks.count.mockImplementation(async () => rows.length - hidden.size);
    mocks.remove.mockImplementation(async (id: string) => { hidden.add(id); });
    mocks.update.mockImplementation(async (id: string, content: string) => {
      const item = rows.find((row) => row.id === id)!;
      item.content = content;
      return { ...item };
    });
    mocks.listTasks.mockResolvedValue([]);
    mocks.createTask.mockImplementation(async (input: { title: string; description: string | null; status: Task["status"]; sourceInboxItemId: string }) => ({
      id: "created-task",
      workspace_id: workspaceId,
      title: input.title,
      description: input.description,
      status: input.status,
      priority: "medium",
      due_date: null,
      completed_at: null,
      position: 1024,
      source_inbox_item_id: input.sourceInboxItemId,
      created_at: "2026-11-22T12:00:00Z",
      updated_at: "2026-11-22T12:00:00Z",
    } satisfies Task));
  });

  it("muestra carga y permite reintentar un error de primera carga", async () => {
    mocks.list.mockRejectedValueOnce(new Error("fallo")).mockImplementation(cursorPage);
    const user = userEvent.setup();
    renderList();
    expect(screen.getByText("Cargando tu bandeja")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Idea 0")).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledTimes(2);
  });

  it("muestra estado vacío", async () => {
    mocks.list.mockResolvedValue({ items: [], nextCursor: null });
    mocks.count.mockResolvedValue(0);
    renderList();
    expect(await screen.findByText("Tu bandeja está vacía")).toBeInTheDocument();
  });

  it("carga 20, luego 20 y 5 con cursores y sin duplicados", async () => {
    const user = userEvent.setup();
    renderList();
    expect(await screen.findByText("Mostrando 20 de 45")).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ limit: 20 }));
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    expect(await screen.findByText("Mostrando 40 de 45")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    expect(await screen.findByText("Mostrando 45 de 45")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(45);
  });

  it("deduplica IDs repetidos entre páginas", async () => {
    const user = userEvent.setup();
    mocks.list.mockImplementationOnce(async () => ({ items: rows.slice(0, 20), nextCursor: { createdAt: rows[19].created_at, id: rows[19].id } })).mockImplementationOnce(async () => ({ items: [rows[19], ...rows.slice(20, 39)], nextCursor: null }));
    renderList();
    await screen.findByText("Mostrando 20 de 45");
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(39));
  });

  it("conserva ítems tras error de página y reintenta", async () => {
    const user = userEvent.setup();
    mocks.list.mockImplementationOnce(async () => cursorPage({})).mockRejectedValueOnce(new Error("fallo paginando")).mockImplementation(cursorPage);
    renderList();
    await screen.findByText("Idea 0");
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Mostrando 40 de 45")).toBeInTheDocument();
  });

  it("muestra el conteo cargado si el conteo total no está disponible", async () => {
    mocks.count.mockRejectedValue(new Error("sin conteo"));
    renderList();
    expect(await screen.findByText("Mostrando 20")).toBeInTheDocument();
  });

  it("borra con confirmación, actualiza total y muestra error de lista si falla", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findByText("Idea 0");
    await user.click(screen.getAllByRole("button", { name: "Eliminar idea" })[0]);
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith("00000000-0000-4000-8000-000000000000"));
    await waitFor(() => expect(screen.queryByText("Idea 0")).not.toBeInTheDocument());
    expect(screen.getByText("Mostrando 20 de 44")).toBeInTheDocument();

    mocks.remove.mockRejectedValueOnce(new Error("fallo al borrar"));
    await user.click(screen.getAllByRole("button", { name: "Eliminar idea" })[0]);
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("Ocurrió un error. Inténtalo de nuevo.")).toBeInTheDocument();
    expect(await screen.findByText("Idea 1")).toBeInTheDocument();
  });

  it("borra en la primera página y carga más sin duplicar ni saltar ideas", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findByText("Idea 0");
    await user.click(screen.getAllByRole("button", { name: "Eliminar idea" })[0]);
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(screen.queryByText("Idea 0")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await screen.findByText("Mostrando 40 de 44");
    const shown = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(shown).toHaveLength(40);
    expect(new Set(shown).size).toBe(40);
    expect(screen.getByText("Idea 20")).toBeInTheDocument();
    expect(screen.queryByText("Idea 41")).not.toBeInTheDocument();
  });

  it("persiste una edición en la lista", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findByText("Idea 0");
    const editButtons = screen.getAllByRole("button", { name: "Editar idea" });
    await user.click(editButtons[0]);
    const field = screen.getByRole("textbox", { name: "Editar idea" });
    await user.clear(field);
    await user.type(field, "actualizada");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(mocks.update).toHaveBeenCalledWith(rows[0].id, "actualizada");
    expect(await screen.findByText("actualizada")).toBeInTheDocument();
  });

  it("deshabilita solo la fila mientras su edición está en curso", async () => {
    const user = userEvent.setup();
    let finish!: (item: InboxItem) => void;
    mocks.update.mockImplementationOnce(() => new Promise<InboxItem>((resolve) => { finish = resolve; }));
    renderList();
    await screen.findByText("Idea 0");
    const rowsOnScreen = screen.getAllByRole("listitem");
    await user.click(screen.getAllByRole("button", { name: "Editar idea" })[0]);
    await user.type(screen.getByRole("textbox", { name: "Editar idea" }), " editada");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(rowsOnScreen[0]).toHaveAttribute("aria-busy", "true"));
    expect(rowsOnScreen[1]).toHaveAttribute("aria-busy", "false");
    expect(screen.getAllByRole("button", { name: "Editar idea" })[1]).toBeEnabled();
    await act(async () => finish({ ...rows[0], content: "actualizada" }));
  });

  it("abre el panel con primera línea recortada a 200 y la idea completa como descripción", async () => {
    const user = userEvent.setup();
    const longTitle = "x".repeat(205);
    rows[0].content = `  ${longTitle}  \nContexto de la idea`;
    renderList();
    await screen.findAllByRole("button", { name: "Convertir en tarea" });

    await user.click(screen.getAllByRole("button", { name: "Convertir en tarea" })[0]);

    expect(screen.getByLabelText("Título")).toHaveValue("x".repeat(200));
    expect(screen.getByLabelText("Título")).toHaveFocus();
    expect(screen.getByLabelText("Descripción")).toHaveValue(rows[0].content);
    expect(screen.getByLabelText("Prioridad")).toHaveValue("medium");
    expect(screen.getByLabelText("Columna inicial")).toHaveValue("todo");
    expect(screen.getByRole("button", { name: "Crear tarea" })).toBeInTheDocument();
  });

  it("usa descripción vacía para una idea de una línea y permite cancelar con botón o Escape", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findByText("Idea 0");
    await user.click(screen.getAllByRole("button", { name: "Convertir en tarea" })[0]);
    expect(screen.getByLabelText("Título")).toHaveValue("Idea 0");
    expect(screen.getByLabelText("Descripción")).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(mocks.createTask).not.toHaveBeenCalled();

    await user.click(screen.getAllByRole("button", { name: "Convertir en tarea" })[0]);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "Crear tarea" })).not.toBeInTheDocument();
    expect(mocks.createTask).not.toHaveBeenCalled();
  });

  it("convierte una vez, mantiene el conteo de ideas y refleja el vínculo en Bandeja y Tareas", async () => {
    const user = userEvent.setup();
    let finish!: (task: Task) => void;
    mocks.createTask.mockImplementationOnce(() => new Promise<Task>(resolve => { finish = resolve; }));
    const { client } = renderList();
    await screen.findByText("Mostrando 20 de 45");
    expect(client.getQueryData(["inbox-count", workspaceId])).toBe(45);
    await user.click(screen.getAllByRole("button", { name: "Convertir en tarea" })[0]);
    const createButton = screen.getByRole("button", { name: "Crear tarea" });
    fireEvent.click(createButton);
    fireEvent.click(createButton);
    await waitFor(() => expect(mocks.createTask).toHaveBeenCalledTimes(1));
    expect(mocks.createTask).toHaveBeenCalledWith(expect.objectContaining({
      title: "Idea 0",
      description: null,
      priority: "medium",
      status: "todo",
      sourceInboxItemId: rows[0].id,
    }));

    const linkedTask: Task = {
      id: "created-task",
      workspace_id: workspaceId,
      title: "Idea 0",
      description: null,
      status: "todo",
      priority: "medium",
      due_date: null,
      completed_at: null,
      position: 1024,
      source_inbox_item_id: rows[0].id,
      created_at: "2026-11-22T12:00:00Z",
      updated_at: "2026-11-22T12:00:00Z",
    };
    mocks.listTasks.mockResolvedValue([linkedTask]);
    await act(async () => finish(linkedTask));

    expect(await screen.findByText("Convertida · Pendientes")).toBeInTheDocument();
    expect(within(screen.getByText("Idea 0").closest("li")!).queryByRole("button", { name: "Convertir en tarea" })).not.toBeInTheDocument();
    expect(screen.getByText("Mostrando 20 de 45")).toBeInTheDocument();
    expect(client.getQueryData(["inbox-count", workspaceId])).toBe(45);
    await user.click(screen.getByRole("link", { name: "Ver en Tareas" }));
    expect(await screen.findByRole("heading", { name: "Idea 0" })).toBeInTheDocument();
    expect(client.getQueryData<Task[]>(["tasks", workspaceId])).toEqual([linkedTask]);
  });

  it("actualiza la columna derivada de caché y conserva la tarea al borrar la idea", async () => {
    const user = userEvent.setup();
    const linkedTask: Task = {
      id: "linked-task", workspace_id: workspaceId, title: "Idea 0", description: null, status: "todo", priority: "medium",
      due_date: null, completed_at: null, position: 1024, source_inbox_item_id: rows[0].id,
      created_at: "2026-11-22T12:00:00Z", updated_at: "2026-11-22T12:00:00Z",
    };
    mocks.listTasks.mockResolvedValue([linkedTask]);
    const { client } = renderList();
    expect(await screen.findByText("Convertida · Pendientes")).toBeInTheDocument();
    expect(within(screen.getByText("Idea 0").closest("li")!).queryByRole("button", { name: "Convertir en tarea" })).not.toBeInTheDocument();

    client.setQueryData<Task[]>(["tasks", workspaceId], [{ ...linkedTask, status: "in_progress" }]);
    expect(await screen.findByText("Convertida · En proceso")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Eliminar idea" })[0]);
    expect(screen.getByText("La tarea creada se conservará.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith(rows[0].id));
    expect(client.getQueryData<Task[]>(["tasks", workspaceId])).toEqual([{ ...linkedTask, status: "in_progress" }]);
  });

  it("conserva el panel, el texto y el error si el servicio falla tras la actualización optimista", async () => {
    const user = userEvent.setup();
    const duplicate = new AppError("task_already_exists", "Esta idea ya se convirtió en tarea.");
    let rejectCreate!: (reason: AppError) => void;
    mocks.createTask.mockImplementationOnce(() => new Promise<Task>((_resolve, reject) => { rejectCreate = reject; }));
    renderList();
    await screen.findByText("Idea 0");
    await user.click(screen.getAllByRole("button", { name: "Convertir en tarea" })[0]);
    const title = screen.getByLabelText("Título");
    const description = screen.getByLabelText("Descripción");
    await user.clear(title);
    await user.type(title, "Tarea editada");
    await user.type(description, "Descripción corregida por el usuario");
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    await waitFor(() => expect(mocks.createTask).toHaveBeenCalledTimes(1));

    expect(screen.getByRole("button", { name: "Guardando…" })).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveValue("Tarea editada");
    expect(screen.getByLabelText("Descripción")).toHaveValue("Descripción corregida por el usuario");
    expect(screen.queryByText(/Convertida/)).not.toBeInTheDocument();

    await act(async () => rejectCreate(duplicate));

    expect(await screen.findByText("Esta idea ya se convirtió en tarea.")).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveValue("Tarea editada");
    expect(screen.getByLabelText("Descripción")).toHaveValue("Descripción corregida por el usuario");
    expect(screen.getByRole("button", { name: "Crear tarea" })).toBeInTheDocument();
    expect(screen.queryByText(/Convertida/)).not.toBeInTheDocument();
  });

  it("sigue permitiendo editar ideas cuando la consulta de tareas falla o está cargando", async () => {
    const user = userEvent.setup();
    mocks.listTasks.mockRejectedValueOnce(new Error("fallo de tareas"));
    renderList();
    await screen.findByText("Idea 0");
    await user.click(screen.getAllByRole("button", { name: "Editar idea" })[0]);
    expect(screen.getByRole("textbox", { name: "Editar idea" })).toBeInTheDocument();
    expect(screen.queryByText("Convertida · Pendientes")).not.toBeInTheDocument();
  });

  it("no espera a la consulta de tareas para mostrar y editar la Bandeja", async () => {
    const user = userEvent.setup();
    let finish!: (tasks: Task[]) => void;
    mocks.listTasks.mockImplementationOnce(() => new Promise<Task[]>(resolve => { finish = resolve; }));
    renderList();
    await screen.findByText("Idea 0");
    await user.click(screen.getAllByRole("button", { name: "Editar idea" })[0]);
    expect(screen.getByRole("textbox", { name: "Editar idea" })).toBeInTheDocument();
    expect(screen.queryByText(/Convertida/)).not.toBeInTheDocument();
    await act(async () => finish([]));
  });
});
