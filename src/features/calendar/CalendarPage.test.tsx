import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useSearchParams } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalendarEvent } from "@/features/calendar/types";
import type { Task } from "@/features/tasks/types";

const mocks = vi.hoisted(() => ({
  profile: { isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000", timezone: "UTC" }, refetch: vi.fn() },
  taskService: { listTasks: vi.fn() },
  eventService: { listEvents: vi.fn() },
}));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocks.profile }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocks.taskService }));
vi.mock("@/features/calendar/services/eventService", () => ({ eventService: mocks.eventService }));
import { CalendarPage } from "@/features/calendar/CalendarPage";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";

function task(id: string, dueDate: string | null, status: Task["status"] = "todo"): Task {
  return {
    id, workspace_id: workspaceId, title: id, description: null, status, priority: "medium", due_date: dueDate,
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

function renderCalendar(entry = "/calendario?vista=mes&fecha=2026-12-07") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <CalendarPage />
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
    mocks.taskService.listTasks.mockResolvedValue([]);
    mocks.eventService.listEvents.mockResolvedValue([]);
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
    expect(screen.getByText("Tarea A")).toBeInTheDocument();
    expect(screen.getByText("Tarea C")).toBeInTheDocument();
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
});
