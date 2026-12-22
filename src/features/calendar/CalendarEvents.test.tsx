import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalendarEvent } from "@/features/calendar/types";

const mocks = vi.hoisted(() => ({
  profile: { isPending: false, isError: false, data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000", timezone: "UTC" }, refetch: vi.fn() },
  taskService: { listTasks: vi.fn() },
  eventService: { listEvents: vi.fn(), createEvent: vi.fn(), updateEvent: vi.fn(), deleteEvent: vi.fn() },
}));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocks.profile }));
vi.mock("@/features/tasks/services/taskService", () => ({ taskService: mocks.taskService }));
vi.mock("@/features/calendar/services/eventService", () => ({ eventService: mocks.eventService }));

import { CalendarPage } from "@/features/calendar/CalendarPage";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
let serverEvents: CalendarEvent[] = [];

function calendarEvent(id: string, title: string, date: string, startTime: string | null = null, endTime: string | null = null, eventWorkspaceId = workspaceId): CalendarEvent {
  return { id, workspaceId: eventWorkspaceId, title, description: null, eventDate: date, startTime, endTime, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" };
}

function renderCalendar(entry = "/calendario?vista=mes&fecha=2026-12-08") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[entry]}><CalendarPage /></MemoryRouter></QueryClientProvider>);
  return { client, ...view };
}

async function openNewEvent(user: ReturnType<typeof userEvent.setup>, entry?: string) {
  renderCalendar(entry);
  await user.click(await screen.findByRole("button", { name: "Nuevo evento" }));
  return screen.findByRole("form", { name: "Nuevo evento" });
}

describe("gestión de eventos del calendario", () => {
  beforeEach(() => {
    mocks.profile = { isPending: false, isError: false, data: { default_workspace_id: workspaceId, timezone: "UTC" }, refetch: vi.fn() };
    serverEvents = [];
    mocks.taskService.listTasks.mockReset().mockResolvedValue([]);
    mocks.eventService.listEvents.mockReset().mockImplementation(async (requestedWorkspace: string, from: string, to: string) => serverEvents.filter(item => item.workspaceId === requestedWorkspace && item.eventDate >= from && item.eventDate <= to));
    mocks.eventService.createEvent.mockReset().mockImplementation(async (input: { workspaceId: string; title: string; eventDate: string; startTime?: string | null; endTime?: string | null; description?: string | null }) => {
      const created = calendarEvent(`123e4567-e89b-42d3-a456-42661417409${serverEvents.length}`, input.title, input.eventDate, input.startTime ?? null, input.endTime ?? null, input.workspaceId);
      const saved = { ...created, description: input.description ?? null };
      serverEvents = [...serverEvents, saved];
      return saved;
    });
    mocks.eventService.updateEvent.mockReset().mockImplementation(async (requestedWorkspace: string, input: { id: string; title?: string; eventDate?: string; startTime?: string | null; endTime?: string | null; description?: string | null }) => {
      const current = serverEvents.find(item => item.id === input.id && item.workspaceId === requestedWorkspace)!;
      const saved = { ...current, ...("title" in input ? { title: input.title! } : {}), ...(input.eventDate ? { eventDate: input.eventDate } : {}), ...(input.startTime !== undefined ? { startTime: input.startTime } : {}), ...(input.endTime !== undefined ? { endTime: input.endTime } : {}), ...(input.description !== undefined ? { description: input.description } : {}) };
      serverEvents = serverEvents.map(item => item.id === saved.id ? saved : item);
      return saved;
    });
    mocks.eventService.deleteEvent.mockReset().mockImplementation(async (requestedWorkspace: string, id: string) => {
      serverEvents = serverEvents.filter(item => item.id !== id || item.workspaceId !== requestedWorkspace);
    });
  });
  afterEach(() => { vi.useRealTimers(); });

  it("deshabilita Nuevo evento mientras carga la primera consulta de eventos", async () => {
    let resolveEvents: ((events: CalendarEvent[]) => void) | undefined;
    mocks.eventService.listEvents.mockReturnValueOnce(new Promise(resolve => { resolveEvents = resolve; }));
    renderCalendar();
    const createButton = await screen.findByRole("button", { name: "Nuevo evento" });
    expect(createButton).toBeDisabled();
    resolveEvents?.([]);
    await waitFor(() => expect(createButton).toBeEnabled());
  });

  it("crea evento Todo el día por defecto, aparece en mes, semana y día y confirma el guardado", async () => {
    const user = userEvent.setup();
    await openNewEvent(user);
    expect(screen.getByRole("checkbox", { name: "Todo el día" })).toBeChecked();
    const title = screen.getByRole("textbox", { name: "Título" });
    expect(document.activeElement).toBe(title);
    await user.type(title, "Planificación anual");
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-08");
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByText("Evento creado.")).toBeInTheDocument();
    expect(await screen.findByText("Planificación anual")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar Planificación anual" })).not.toBeInTheDocument();
    expect(mocks.eventService.createEvent).toHaveBeenCalledWith(expect.objectContaining({ workspaceId, title: "Planificación anual", eventDate: "2026-12-08", startTime: null, endTime: null }));
    await user.click(screen.getByRole("radio", { name: "Semana" }));
    expect(screen.getByText("Planificación anual")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar Planificación anual" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Día" }));
    expect(screen.getByText("Planificación anual")).toBeInTheDocument();
  });

  it("crea evento con horas y descripción", async () => {
    const user = userEvent.setup();
    await openNewEvent(user, "/calendario?vista=dia&fecha=2026-12-08");
    await user.type(screen.getByRole("textbox", { name: "Título" }), "Revisión de proyecto");
    await user.click(screen.getByRole("checkbox", { name: "Todo el día" }));
    fireEvent.change(screen.getByLabelText("Hora de inicio"), { target: { value: "13:15" } });
    fireEvent.change(screen.getByLabelText("Hora de fin"), { target: { value: "14:45" } });
    await user.type(screen.getByRole("textbox", { name: "Descripción (opcional)" }), "Revisar hitos");
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    await screen.findByText("Evento creado.");
    expect(mocks.eventService.createEvent).toHaveBeenCalledWith(expect.objectContaining({ title: "Revisión de proyecto", startTime: "13:15", endTime: "14:45", description: "Revisar hitos" }));
    expect(await screen.findByText("13:15")).toBeInTheDocument();
  });

  it("valida título vacío y 201 caracteres, fecha irreal, fin anterior/igual e inicio ausente", async () => {
    const user = userEvent.setup();
    await openNewEvent(user);
    const title = screen.getByRole("textbox", { name: "Título" });
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByText("Escribe un título.")).toBeInTheDocument();
    expect(document.activeElement).toBe(title);
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title.getAttribute("aria-describedby")).toContain("calendar-event-title-error");

    fireEvent.change(title, { target: { value: "x".repeat(201) } });
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByText("Usa como máximo 200 caracteres.")).toBeInTheDocument();

    fireEvent.change(title, { target: { value: "Evento válido" } });
    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2026-02-30" } });
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByText("Ingresa una fecha válida (AAAA-MM-DD).")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2026-12-08" } });
    await user.click(screen.getByRole("checkbox", { name: "Todo el día" }));
    fireEvent.change(screen.getByLabelText("Hora de inicio"), { target: { value: "10:00" } });
    fireEvent.change(screen.getByLabelText("Hora de fin"), { target: { value: "10:00" } });
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByText("La hora de fin debe ser posterior a la hora de inicio.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Hora de inicio"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Hora de fin"), { target: { value: "11:00" } });
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByText("La hora de fin debe ser posterior a la hora de inicio.")).toBeInTheDocument();
    expect(screen.getByLabelText("Hora de fin")).toHaveAttribute("aria-invalid", "true");
    expect(mocks.eventService.createEvent).not.toHaveBeenCalled();
  });

  it("bloquea el doble envío mientras la creación sigue pendiente", async () => {
    const user = userEvent.setup();
    let resolveCreate: ((created: CalendarEvent) => void) | undefined;
    const delayed = new Promise<CalendarEvent>(resolve => { resolveCreate = resolve; });
    mocks.eventService.createEvent.mockReturnValueOnce(delayed);
    await openNewEvent(user);
    await user.type(screen.getByRole("textbox", { name: "Título" }), "Evento sin duplicados");
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    const pendingButton = await screen.findByRole("button", { name: "Guardando…" });
    expect(pendingButton).toBeDisabled();
    await user.click(pendingButton);
    expect(mocks.eventService.createEvent).toHaveBeenCalledTimes(1);
    const saved = calendarEvent("123e4567-e89b-42d3-a456-426614174030", "Evento sin duplicados", "2026-12-08");
    serverEvents = [saved];
    resolveCreate?.(saved);
    expect(await screen.findByText("Evento creado.")).toBeInTheDocument();
  });

  it("edita horas HH:MM:SS normalizadas, mueve el evento y lo convierte a Todo el día", async () => {
    const user = userEvent.setup();
    const saved = calendarEvent("123e4567-e89b-42d3-a456-426614174031", "Reunión", "2026-12-08", "09:30:00", "10:45:00");
    serverEvents = [saved];
    renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    await user.click(await screen.findByRole("button", { name: "Editar Reunión" }));
    expect(screen.getByLabelText("Hora de inicio")).toHaveValue("09:30");
    expect(screen.getByLabelText("Hora de fin")).toHaveValue("10:45");
    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2026-12-10" } });
    await user.click(screen.getByRole("checkbox", { name: "Todo el día" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Evento actualizado.")).toBeInTheDocument();
    expect(mocks.eventService.updateEvent).toHaveBeenCalledWith(workspaceId, expect.objectContaining({ id: saved.id, eventDate: "2026-12-10", startTime: null, endTime: null }));
    expect(screen.queryByText("Reunión")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("Reunión")).toBeInTheDocument();
  });

  it("confirma, cancela y cancela con Esc la eliminación; revierte error y permite reintentar", async () => {
    const user = userEvent.setup();
    const saved = calendarEvent("123e4567-e89b-42d3-a456-426614174032", "Evento eliminable", "2026-12-08");
    serverEvents = [saved];
    mocks.eventService.deleteEvent.mockRejectedValueOnce(new Error("No se pudo eliminar por permisos"));
    renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    await user.click(await screen.findByRole("button", { name: "Eliminar Evento eliminable" }));
    let confirmation = screen.getByRole("group", { name: "Confirmar eliminación de Evento eliminable" });
    await user.click(within(confirmation).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText("Evento eliminable")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Eliminar Evento eliminable" }));
    confirmation = screen.getByRole("group", { name: "Confirmar eliminación de Evento eliminable" });
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "Confirmar eliminación de Evento eliminable" })).not.toBeInTheDocument();
    expect(mocks.eventService.deleteEvent).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Eliminar Evento eliminable" }));
    confirmation = screen.getByRole("group", { name: "Confirmar eliminación de Evento eliminable" });
    await user.click(within(confirmation).getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo eliminar por permisos");
    expect(await screen.findByText("Evento eliminable")).toBeInTheDocument();
    confirmation = screen.getByRole("group", { name: "Confirmar eliminación de Evento eliminable" });
    await user.click(within(confirmation).getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(screen.queryByText("Evento eliminable")).not.toBeInTheDocument());
    expect(await screen.findByText("Evento eliminado.")).toBeInTheDocument();
  });

  it("muestra errores de servicio al crear y editar sin cerrar el formulario", async () => {
    const user = userEvent.setup();
    const saved = calendarEvent("123e4567-e89b-42d3-a456-426614174033", "Evento existente", "2026-12-08");
    serverEvents = [saved];
    mocks.eventService.createEvent.mockRejectedValueOnce(new Error("No se pudo crear el evento"));
    renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    await user.click(await screen.findByRole("button", { name: "Nuevo evento" }));
    await user.type(screen.getByRole("textbox", { name: "Título" }), "Evento con error");
    await user.click(screen.getByRole("button", { name: "Crear evento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo crear el evento");
    expect(screen.getByRole("form", { name: "Nuevo evento" })).toBeInTheDocument();

    mocks.eventService.updateEvent.mockRejectedValueOnce(new Error("No tienes permiso para editar este evento"));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await user.click(await screen.findByRole("button", { name: "Editar Evento existente" }));
    await user.clear(screen.getByRole("textbox", { name: "Título" }));
    await user.type(screen.getByRole("textbox", { name: "Título" }), "Cambio rechazado");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No tienes permiso para editar este evento");
    expect(screen.getByRole("textbox", { name: "Título" })).toHaveValue("Cambio rechazado");
    await waitFor(() => expect(screen.getByText("Evento existente")).toBeInTheDocument());
  });

  it("muestra aviso si calendar_events no está disponible y conserva las tareas", async () => {
    const user = userEvent.setup();
    mocks.taskService.listTasks.mockResolvedValue([{ id: "123e4567-e89b-42d3-a456-426614174034", workspace_id: workspaceId, title: "Tarea conservada", description: null, status: "todo", priority: "medium", due_date: "2026-12-08", completed_at: null, position: 0, source_inbox_item_id: null, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" }]);
    mocks.eventService.listEvents.mockRejectedValue(new Error("calendar_events no disponible"));
    renderCalendar("/calendario?vista=dia&fecha=2026-12-08");
    expect((await screen.findAllByText("Tarea conservada")).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Nuevo evento" }));
    expect(await screen.findByText("Los eventos no están disponibles todavía.")).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Nuevo evento" })).not.toBeInTheDocument();
  });

  it("cierra el formulario con Esc y valida workspace y rango de consulta", async () => {
    const user = userEvent.setup();
    const outsideWorkspace = "123e4567-e89b-42d3-a456-426614174099";
    serverEvents = [
      calendarEvent("123e4567-e89b-42d3-a456-426614174035", "Dentro del rango", "2026-12-08"),
      calendarEvent("123e4567-e89b-42d3-a456-426614174036", "Otro workspace", "2026-12-08", null, null, outsideWorkspace),
      calendarEvent("123e4567-e89b-42d3-a456-426614174037", "Fuera del rango", "2027-01-10"),
    ];
    const { client } = renderCalendar();
    expect(await screen.findByText("Dentro del rango")).toBeInTheDocument();
    expect(screen.queryByText("Otro workspace")).not.toBeInTheDocument();
    expect(screen.queryByText("Fuera del rango")).not.toBeInTheDocument();
    expect(mocks.eventService.listEvents).toHaveBeenCalledWith(workspaceId, "2026-11-30", "2027-01-03");
    expect(client.getQueryData<CalendarEvent[]>(["events", workspaceId, "2026-11-30", "2027-01-03"])).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Nuevo evento" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("form", { name: "Nuevo evento" })).not.toBeInTheDocument();
  });
});
