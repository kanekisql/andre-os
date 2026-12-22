import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: mocked }));
import { eventService, eventColumns } from "@/features/calendar/services/eventService";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const eventRow = {
  id: "event-1", workspace_id: workspaceId, title: "Reunión", description: null, event_date: "2026-12-10",
  start_time: "09:30:00", end_time: "10:30:00", created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
};
let result: { data: unknown; error: unknown };
let calls: Array<[string, unknown[]]>;

function setup() {
  calls = [];
  const query: Record<string, unknown> = {};
  for (const name of ["select", "eq", "gte", "lte", "order", "limit", "insert", "update", "delete"]) {
    query[name] = vi.fn((...args: unknown[]) => { calls.push([name, args]); return query; });
  }
  query.single = vi.fn(async () => result);
  query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  mocked.from.mockReturnValue(query);
  return query;
}

describe("servicio de eventos", () => {
  beforeEach(() => { result = { data: [eventRow], error: null }; mocked.from.mockReset(); });

  it("lista y mapea filas por workspace y rango inclusivo de fecha", async () => {
    const query = setup();
    await expect(eventService.listEvents(workspaceId, "2026-12-01", "2026-12-31")).resolves.toMatchObject([{
      id: "event-1", workspaceId, eventDate: "2026-12-10", startTime: "09:30:00", endTime: "10:30:00",
    }]);
    expect(mocked.from).toHaveBeenCalledWith("calendar_events");
    expect(query.select).toHaveBeenCalledWith(eventColumns);
    expect(query.eq).toHaveBeenCalledWith("workspace_id", workspaceId);
    expect(query.gte).toHaveBeenCalledWith("event_date", "2026-12-01");
    expect(query.lte).toHaveBeenCalledWith("event_date", "2026-12-31");
  });

  it("inserta campos normalizados sin escribir autor ni timestamps", async () => {
    const query = setup();
    await eventService.createEvent({ workspaceId, title: " Reunión ", eventDate: "2026-12-10", startTime: "09:30", endTime: "10:30" });
    expect(query.insert).toHaveBeenCalledWith({
      workspace_id: workspaceId, title: "Reunión", description: null, event_date: "2026-12-10", start_time: "09:30", end_time: "10:30",
    });
    expect(query.select).toHaveBeenCalledWith(eventColumns);
  });

  it("actualiza únicamente columnas editables y transforma nombres a snake_case", async () => {
    const query = setup();
    await eventService.updateEvent(workspaceId, { id: workspaceId, title: " Nuevo ", eventDate: "2026-12-11", startTime: null, endTime: null });
    expect(query.update).toHaveBeenCalledWith({ title: "Nuevo", event_date: "2026-12-11", start_time: null, end_time: null });
    expect(query.eq).toHaveBeenNthCalledWith(1, "workspace_id", workspaceId);
    expect(query.eq).toHaveBeenCalledWith("id", workspaceId);
  });

  it("traduce fila inaccesible en error de actualización en español", async () => {
    result = { data: null, error: { code: "PGRST116" } };
    setup();
    await expect(eventService.updateEvent(workspaceId, { id: workspaceId, title: "Nuevo" })).rejects.toMatchObject({
      code: "update_not_allowed", message: "No se pudo guardar el evento. Puede que ya no exista o no tengas permiso.",
    });
  });

  it("traduce errores comunes de esquema y de tabla no disponible", async () => {
    result = { data: null, error: { code: "23514" } };
    setup();
    await expect(eventService.createEvent({ workspaceId, title: "Evento", eventDate: "2026-12-10" }))
      .rejects.toMatchObject({ code: "event_invalid", message: "Revisa el título, la fecha y las horas del evento." });
    result = { data: null, error: { code: "PGRST205" } };
    setup();
    await expect(eventService.listEvents(workspaceId, "2026-12-01", "2026-12-31"))
      .rejects.toMatchObject({ code: "database_not_ready" });
  });

  it("rechaza un borrado sin filas afectadas", async () => {
    result = { data: [], error: null };
    setup();
    await expect(eventService.deleteEvent(workspaceId, workspaceId)).rejects.toMatchObject({
      code: "delete_not_allowed", message: "No se pudo eliminar el evento. Puede que ya no exista o no tengas permiso.",
    });
  });
});
