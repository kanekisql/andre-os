import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useSearchParams } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalendarEvent } from "@/features/calendar/types";
import type { Task } from "@/features/tasks/types";
import { TaskBoard } from "@/features/tasks/components/TaskBoard";

const mocks = vi.hoisted(() => ({
  profile: { isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000", timezone: "UTC" }, refetch: vi.fn() },
  taskService: { listTasks: vi.fn(), createTask: vi.fn(), updateTask: vi.fn(), moveTask: vi.fn() },
  eventService: { listEvents: vi.fn() },
}));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocks.profile }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocks.taskService }));
vi.mock("@/features/calendar/services/eventService", () => ({ eventService: mocks.eventService }));
import { CalendarPage } from "@/features/calendar/CalendarPage";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";

function task(id: string, dueDate: string | null, status: Task["status"] = "todo", taskWorkspaceId = workspaceId, title = id): Task {
  return {
    id, workspace_id: taskWorkspaceId, title, description: null, status, priority: "medium", due_date: dueDate,
    completed_at: status === "done" ? "2026-12-06T12:00:00Z" : null, position: 0,
    source_inbox_item_id: null, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
  };
}

function event(id: string, date: string, startTime: string | null): CalendarEvent {
  return {
    id, workspaceId, title: id, description: null, eventDate: date, startTime, endTime: null,
    createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
  };
}

function LocationProbe() {
  const [params] = useSearchParams();
  return <output aria-label="Ubicación del calendario">{params.toString()}</output>;
}

let serverTasks: Task[] = [];

function renderCalendar(entry = "/calendario?vista=mes&fecha=2026-12-07", withTaskBoard = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <CalendarPage />
        {withTaskBoard && <TaskBoard workspaceId={workspaceId} timezone="UTC" />}
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, ...view };
}

function location(): string {
  return screen.getByLabelText("Ubicación del calendario").textContent ?? "";
}

describe("página del calendario", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T02:30:00.000Z"));
    mocks.profile = { isPending: false, isError: false, data: { default_workspace_id: workspaceId, timezone: "UTC" }, refetch: vi.fn() };
    serverTasks = [];
    mocks.taskService.listTasks.mockReset().mockImplementation(async ({ workspaceId: requestedWorkspace }: { workspaceId: string }) => serverTasks.filter(item => item.workspace_id === requestedWorkspace));
    mocks.taskService.createTask.mockReset().mockImplementation(async (input: { workspaceId: string; title: string; dueDate?: string | null; status?: Task["status"]; priority?: Task["priority"]; position?: number }) => {
      const created = { ...task("123e4567-e89b-42d3-a456-426614174099", input.dueDate ?? null, input.status ?? "todo", input.workspaceId, input.title), priority: input.priority ?? "medium", position: input.position ?? 1024 };
      serverTasks = [...serverTasks, created];
      return created;
    });
    mocks.taskService.updateTask.mockReset().mockImplementation(async (input: { id: string; dueDate?: string | null }) => {
      const current = serverTasks.find(item => item.id === input.id)!;
      const updated = { ...current, ...(input.dueDate !== undefined ? { due_date: input.dueDate } : {}) };
      serverTasks = serverTasks.map(item => item.id === updated.id ? updated : item);
      return updated;
    });
    mocks.taskService.moveTask.mockReset().mockImplementation(async (input: { id: string; status: Task["status"]; position: number }) => {
      const current = serverTasks.find(item => item.id === input.id)!;
      const updated = { ...current, status: input.status, position: input.position, completed_at: input.status === "done" ? current.completed_at ?? "2026-12-08T12:00:00Z" : null };
      serverTasks = serverTasks.map(item => item.id === updated.id ? updated : item);
      return updated;
    });
    mocks.eventService.listEvents.mockReset().mockResolvedValue([]);
  });
  afterEach(() => { vi.useRealTimers(); });

  it("navega anterior, siguiente y hoy en las tres vistas y guarda vista/fecha en URL", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderCalendar();
    expect(await screen.findByRole("heading", { name: "diciembre de 2026" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByRole("heading", { name: "enero de 2027" })).toBeInTheDocument();
    expect(location()).toBe("vista=mes&fecha=2027-01-07");
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(screen.getByRole("heading", { name: "diciembre de 2026" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hoy" }));
    expect(location()).toBe("vista=mes&fecha=2026-12-08");

    await user.click(screen.getByRole("radio", { name: "Semana" }));
    expect(screen.getByRole("heading", { name: "7–13 dic 2026" })).toBeInTheDocument();
    expect(location()).toBe("vista=semana&fecha=2026-12-08");
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(screen.getByRole("heading", { name: "30 nov–6 dic 2026" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(screen.getByRole("button", { name: "Hoy" }));
    expect(location()).toBe("vista=semana&fecha=2026-12-08");

    await user.click(screen.getByRole("radio", { name: "Día" }));
    expect(screen.getByRole("heading", { name: "martes 8 de diciembre" })).toBeInTheDocument();
    expect(location()).toBe("vista=dia&fecha=2026-12-08");
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(screen.getByRole("heading", { name: "lunes 7 de diciembre" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(screen.getByRole("button", { name: "Hoy" }));
    expect(location()).toBe("vista=dia&fecha=2026-12-08");
  });

  it("normaliza valores inválidos de URL a mes actual y actualiza el ancla", async () => {
    renderCalendar("/calendario?vista=trimestre&fecha=no-es-fecha");
    expect(await screen.findByRole("heading", { name: "diciembre de 2026" })).toBeInTheDocument();
    await waitFor(() => expect(location()).toBe("vista=mes&fecha=2026-12-08"));
    expect(screen.getByRole("radio", { name: "Mes" })).toHaveAttribute("aria-checked", "true");
  });

  it("muestra tareas con vencimiento y eventos ordenados, con atraso y completadas diferenciados", async () => {
    mocks.taskService.listTasks.mockResolvedValue([
      task("Tarea de hoy A", "2026-12-07"), task("Tarea de hoy B", "2026-12-07"), task("Tarea de hoy C", "2026-12-07"),
      task("Tarea vencida", "2026-12-06"), task("Tarea hecha", "2026-12-06", "done"), task("Sin vencimiento", null),
    ]);
    mocks.eventService.listEvents.mockResolvedValue([event("Evento temprano", "2026-12-07", "09:30:00"), event("Evento todo el día", "2026-12-07", null)]);
    renderCalendar();
    expect(await screen.findByText("Evento temprano")).toBeInTheDocument();
    expect(screen.getByText("Evento todo el día")).toBeInTheDocument();
    expect(screen.getByText("Tarea vencida")).toBeInTheDocument();
    expect(screen.getAllByText("Vencida")).toHaveLength(2);
    expect(screen.getByText("Tarea hecha").className).toContain("line-through");
    expect(screen.queryByText("Sin vencimiento")).not.toBeInTheDocument();
    expect(mocks.eventService.listEvents).toHaveBeenCalledWith(workspaceId, "2026-11-30", "2027-01-03");
  });

  it("abre vista día desde +N más y presenta todos los elementos", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.taskService.listTasks.mockResolvedValue([
      task("Tarea A", "2026-12-07"), task("Tarea B", "2026-12-07"), task("Tarea C", "2026-12-07"),
    ]);
    mocks.eventService.listEvents.mockResolvedValue([
      event("Evento A", "2026-12-07", "08:00:00"), event("Evento B", "2026-12-07", null),
    ]);
    renderCalendar();
    const more = await screen.findByRole("button", { name: "+2 más" });
    await user.click(more);
    expect(screen.getByRole("heading", { name: "lunes 7 de diciembre" })).toBeInTheDocument();
    expect(screen.getAllByText("Tarea A").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Tarea C").length).toBeGreaterThan(0);
    expect(screen.getByText("Evento A")).toBeInTheDocument();
    expect(screen.getByText("Evento B")).toBeInTheDocument();
    expect(location()).toBe("vista=dia&fecha=2026-12-07");
  });

  it("muestra un estado vacío en día sin tareas ni eventos", async () => {
    renderCalendar("/calendario?vista=dia&fecha=2026-12-07");
    expect(await screen.findByText("Nada programado para este día")).toBeInTheDocument();
  });

  it("aísla el error de eventos y conserva tareas; reintentar vuelve a consultar", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.taskService.listTasks.mockResolvedValue([task("Tarea visible", "2026-12-07")]);
    mocks.eventService.listEvents.mockRejectedValueOnce(new Error("calendar_events no disponible"))
      .mockResolvedValue([event("Evento recuperado", "2026-12-07", "10:00:00")]);
    renderCalendar();
    expect(await screen.findByText("No se pudieron cargar los eventos.")).toBeInTheDocument();
    expect(screen.getByText("Tarea visible")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reintentar eventos" }));
    expect(await screen.findByText("Evento recuperado")).toBeInTheDocument();
    expect(mocks.eventService.listEvents).toHaveBeenCalledTimes(2);
  });

  it("resalta aria-current según la zona horaria del perfil", async () => {
    mocks.profile = { isPending: false, isError: false, data: { default_workspace_id: workspaceId, timezone: "America/Lima" }, refetch: vi.fn() };
    const view = renderCalendar("/calendario");
    const limaToday = await screen.findByRole("button", { name: /Ir al lunes 7 de diciembre/ });
    expect(limaToday).toHaveAttribute("aria-current", "date");
    view.unmount();
    mocks.profile = { isPending: false, isError: false, data: { default_workspace_id: workspaceId, timezone: "UTC" }, refetch: vi.fn() };
    renderCalendar("/calendario");
    expect(await screen.findByRole("button", { name: /Ir al martes 8 de diciembre/ })).toHaveAttribute("aria-current", "date");
  });

  it("usa teclado para cambiar tabs y conserva el estado accesible de selección", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderCalendar();
    const month = await screen.findByRole("radio", { name: "Mes" });
    month.focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Semana" })).toHaveAttribute("aria-checked", "true");
    expect(location()).toBe("vista=semana&fecha=2026-12-07");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Día" })).toHaveAttribute("aria-checked", "true");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Mes" })).toHaveAttribute("aria-checked", "true");
  });

  it("permite activar por teclado el día accesible del mes", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderCalendar();
    const dateButton = await screen.findByRole("button", { name: /Ir al lunes 7 de diciembre/ });
    dateButton.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("heading", { name: "lunes 7 de diciembre" })).toBeInTheDocument();
    expect(location()).toBe("vista=dia&fecha=2026-12-07");
  });

  it("completa y reabre con rollback visible cuando falla el servicio", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const taskId = "123e4567-e89b-42d3-a456-426614174010";
    serverTasks = [task(taskId, "2026-12-08", "todo", workspaceId, "Tarea reversible")];
    mocks.taskService.moveTask.mockRejectedValueOnce(new Error("No se pudo guardar el cambio"));
    const { client } = renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    await waitFor(() => expect(mocks.taskService.listTasks).toHaveBeenCalledWith({ workspaceId }));
    expect(client.getQueryData<Task[]>(["tasks", workspaceId])).toEqual(serverTasks);
    await waitFor(() => expect(client.getQueryState(["events", workspaceId, "2026-12-08", "2026-12-08"])?.status).toBe("success"));
    const checkbox = await screen.findByRole("checkbox");
    await user.click(checkbox);
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar el cambio");
    await waitFor(() => expect(screen.getByRole("checkbox")).not.toBeChecked());

    await user.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(screen.getByRole("checkbox")).toBeChecked());
    await user.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(screen.getByRole("checkbox")).not.toBeChecked());
    expect(mocks.taskService.moveTask).toHaveBeenCalledWith(expect.objectContaining({ id: taskId, status: "done" }));
    expect(mocks.taskService.moveTask).toHaveBeenCalledWith(expect.objectContaining({ id: taskId, status: "todo" }));
  });

  it("reprograma a mañana y la tarea aparece al abrir el nuevo día", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const taskId = "123e4567-e89b-42d3-a456-426614174011";
    serverTasks = [task(taskId, "2026-12-08", "todo", workspaceId, "Tarea para mañana")];
    const { client } = renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    await screen.findByRole("checkbox");
    await user.click(screen.getByRole("button", { name: "Pasar Tarea para mañana a mañana" }));
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", workspaceId])?.find(item => item.id === taskId)?.due_date).toBe("2026-12-09"));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByRole("checkbox")).toBeInTheDocument();
  });

  it("reprograma al siguiente lunes y a una fecha manual válida", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const mondayTaskId = "123e4567-e89b-42d3-a456-426614174012";
    const manualTaskId = "123e4567-e89b-42d3-a456-426614174013";
    serverTasks = [
      task(mondayTaskId, "2026-12-07", "todo", workspaceId, "Tarea del lunes"),
      task(manualTaskId, "2026-12-08", "todo", workspaceId, "Tarea manual"),
    ];
    const { client } = renderCalendar("/calendario?vista=dia&fecha=2026-12-07");
    await user.click(await screen.findByRole("button", { name: "Pasar Tarea del lunes al siguiente lunes" }));
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", workspaceId])?.find(item => item.id === mondayTaskId)?.due_date).toBe("2026-12-14"));
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    const dateInput = await screen.findByLabelText("Reprogramar Tarea manual");
    fireEvent.change(dateInput, { target: { value: "2026-12-11" } });
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", workspaceId])?.find(item => item.id === manualTaskId)?.due_date).toBe("2026-12-11"));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByRole("checkbox")).toBeInTheDocument();
  });

  it("revierte la fecha cuando falla la reprogramación", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const taskId = "123e4567-e89b-42d3-a456-426614174014";
    serverTasks = [task(taskId, "2026-12-08", "todo", workspaceId, "Tarea con error")];
    mocks.taskService.updateTask.mockRejectedValueOnce(new Error("No se pudo actualizar la fecha"));
    const { client } = renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    await user.click(await screen.findByRole("button", { name: "Pasar Tarea con error a mañana" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo actualizar la fecha");
    await waitFor(() => expect(client.getQueryData<Task[]>(["tasks", workspaceId])?.find(item => item.id === taskId)?.due_date).toBe("2026-12-08"));
  });

  it("muestra atrasadas fuera del rango y permite pasarlas a hoy o completarlas", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serverTasks = [
      task("123e4567-e89b-42d3-a456-426614174015", "2026-12-01", "todo", workspaceId, "Atrasada a hoy"),
      task("123e4567-e89b-42d3-a456-426614174016", "2026-12-02", "in_progress", workspaceId, "Atrasada completada"),
    ];
    renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    const panel = await screen.findByRole("region", { name: "Atrasadas" });
    expect(within(panel).getByRole("status", { name: "Atrasadas: 2 tareas" })).toBeInTheDocument();
    await user.click(within(panel).getAllByRole("button", { name: /Pasar a hoy/ })[0]);
    expect(await screen.findByRole("checkbox")).toBeInTheDocument();
    await user.click(within(screen.getByRole("region", { name: "Atrasadas" })).getByRole("button", { name: /Completar/ }));
    await waitFor(() => expect(within(panel).getByRole("status", { name: "Atrasadas: 0 tareas" })).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    await user.click(screen.getByRole("radio", { name: "Semana" }));
    expect(location()).toBe("vista=semana&fecha=2026-12-07");
    expect(screen.getByRole("region", { name: "Atrasadas" })).toBeInTheDocument();
  });

  it("crea tarea rápida con fecha, valida título vacío y presenta error de servicio", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.taskService.createTask.mockRejectedValueOnce(new Error("Servicio de tareas no disponible"));
    renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    const title = await screen.findByRole("textbox", { name: "Nueva tarea para este día" });
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Escribe un título.");
    await user.type(title, "Tarea rápida");
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Servicio de tareas no disponible");
    await user.click(screen.getByRole("button", { name: "Crear tarea" }));
    await waitFor(() => expect(title).toHaveValue(""));
    expect((await screen.findAllByText("Tarea rápida")).length).toBeGreaterThan(0);
    expect(mocks.taskService.createTask).toHaveBeenLastCalledWith(expect.objectContaining({ dueDate: "2026-12-08", status: "todo", title: "Tarea rápida" }));
  });

  it("sincroniza Kanban con la caché compartida al completar desde calendario", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serverTasks = [task("123e4567-e89b-42d3-a456-426614174017", "2026-12-08", "todo", workspaceId, "Tarea sincronizada")];
    renderCalendar("/calendario?vista=dia&fecha=2026-12-08", true);
    await user.click(await screen.findByRole("checkbox"));
    const doneColumn = screen.getByRole("list", { name: "Tareas Completadas" });
    expect(await within(doneColumn).findByText("Tarea sincronizada")).toBeInTheDocument();
  });

  it("omite tareas sin fecha y las de otros workspaces", async () => {
    const otherWorkspace = "123e4567-e89b-42d3-a456-426614174099";
    serverTasks = [
      task("123e4567-e89b-42d3-a456-426614174018", null, "todo", workspaceId, "Tarea sin fecha"),
      task("123e4567-e89b-42d3-a456-426614174019", "2026-12-08", "todo", otherWorkspace, "Tarea de otro espacio"),
    ];
    renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    await screen.findByText("Nada programado para este día");
    expect(screen.queryByText("Tarea sin fecha")).not.toBeInTheDocument();
    expect(screen.queryByText("Tarea de otro espacio")).not.toBeInTheDocument();
    expect(mocks.taskService.listTasks).toHaveBeenCalledWith({ workspaceId });
  });

  it("mantiene el mes de solo lectura y habilita completar en la semana", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serverTasks = [task("123e4567-e89b-42d3-a456-426614174020", "2026-12-08", "todo", workspaceId, "Tarea de semana")];
    renderCalendar("/calendario?vista=mes&fecha=2026-12-08");
    await screen.findByText("Tarea de semana");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Semana" }));
    expect(await screen.findByRole("checkbox")).toBeInTheDocument();
  });

  it("calcula Mañana desde hoy para atrasadas y desde la fecha de una tarea futura", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const overdueId = "123e4567-e89b-42d3-a456-426614174021";
    serverTasks = [task(overdueId, "2026-12-06", "todo", workspaceId, "Tarea atrasada")];
    const overdue = renderCalendar("/calendario?vista=dia&fecha=2026-12-06");
    await user.click(await screen.findByRole("button", { name: "Pasar Tarea atrasada a mañana" }));
    await waitFor(() => expect(overdue.client.getQueryData<Task[]>(["tasks", workspaceId])?.find(item => item.id === overdueId)?.due_date).toBe("2026-12-09"));
    overdue.unmount();

    const futureId = "123e4567-e89b-42d3-a456-426614174022";
    serverTasks = [task(futureId, "2026-12-10", "todo", workspaceId, "Tarea futura")];
    const future = renderCalendar("/calendario?vista=dia&fecha=2026-12-10");
    await user.click(await screen.findByRole("button", { name: "Pasar Tarea futura a mañana" }));
    await waitFor(() => expect(future.client.getQueryData<Task[]>(["tasks", workspaceId])?.find(item => item.id === futureId)?.due_date).toBe("2026-12-11"));
  });

  it("calcula Siguiente lunes desde miércoles, lunes y domingo como lunes estrictamente posterior", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const cases = [
      { id: "123e4567-e89b-42d3-a456-426614174023", date: "2026-12-09", expected: "2026-12-14", title: "Tarea del miércoles" },
      { id: "123e4567-e89b-42d3-a456-426614174024", date: "2026-12-14", expected: "2026-12-21", title: "Tarea del lunes" },
      { id: "123e4567-e89b-42d3-a456-426614174025", date: "2026-12-13", expected: "2026-12-14", title: "Tarea del domingo" },
    ];
    for (const testCase of cases) {
      serverTasks = [task(testCase.id, testCase.date, "todo", workspaceId, testCase.title)];
      const view = renderCalendar(`/calendario?vista=dia&fecha=${testCase.date}`);
      await user.click(await screen.findByRole("button", { name: `Pasar ${testCase.title} al siguiente lunes` }));
      await waitFor(() => expect(view.client.getQueryData<Task[]>(["tasks", workspaceId])?.find(item => item.id === testCase.id)?.due_date).toBe(testCase.expected));
      view.unmount();
    }
  });
});
