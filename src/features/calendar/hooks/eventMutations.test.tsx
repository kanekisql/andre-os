import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ listEvents: vi.fn(), createEvent: vi.fn(), updateEvent: vi.fn(), deleteEvent: vi.fn() }));
vi.mock("@/features/calendar/services/eventService", () => ({ eventService: mocked }));
import { useCreateEvent } from "@/features/calendar/hooks/useCreateEvent";
import { useDeleteEvent } from "@/features/calendar/hooks/useDeleteEvent";
import { useEvents } from "@/features/calendar/hooks/useEvents";
import { useUpdateEvent } from "@/features/calendar/hooks/useUpdateEvent";
import type { CalendarEvent } from "@/features/calendar/types";

const workspaceA = "123e4567-e89b-42d3-a456-426614174000";
const workspaceB = "123e4567-e89b-42d3-a456-426614174001";
const row: CalendarEvent = {
  id: "123e4567-e89b-42d3-a456-426614174002", workspaceId: workspaceA, title: "Reunión", description: null, eventDate: "2026-12-10",
  startTime: "09:00:00", endTime: "10:00:00", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function harness() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

describe("hooks de eventos de calendario", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("usa una clave distinta por workspace y rango de fechas", async () => {
    mocked.listEvents.mockImplementation(async (workspaceId: string, fromDate: string) => [{ ...row, id: `${workspaceId}-${fromDate}` }]);
    const { wrapper } = harness();
    const { result } = renderHook(() => [
      useEvents(workspaceA, "2026-12-01", "2026-12-31"),
      useEvents(workspaceA, "2027-01-01", "2027-01-31"),
      useEvents(workspaceB, "2026-12-01", "2026-12-31"),
    ], { wrapper });
    await waitFor(() => expect(result.current.every(query => query.isSuccess)).toBe(true));
    expect(mocked.listEvents).toHaveBeenCalledWith(workspaceA, "2026-12-01", "2026-12-31");
    expect(mocked.listEvents).toHaveBeenCalledWith(workspaceA, "2027-01-01", "2027-01-31");
    expect(mocked.listEvents).toHaveBeenCalledWith(workspaceB, "2026-12-01", "2026-12-31");
  });

  it("crea optimistamente solo en rangos coincidentes y revierte el error", async () => {
    const pending = deferred<CalendarEvent>();
    mocked.createEvent.mockReturnValue(pending.promise);
    const { client, wrapper } = harness();
    const matchingKey = ["events", workspaceA, "2026-12-01", "2026-12-31"] as const;
    const distantKey = ["events", workspaceA, "2027-01-01", "2027-01-31"] as const;
    const otherWorkspaceKey = ["events", workspaceB, "2026-12-01", "2026-12-31"] as const;
    client.setQueryData<CalendarEvent[]>(matchingKey, []);
    client.setQueryData<CalendarEvent[]>(distantKey, []);
    client.setQueryData<CalendarEvent[]>(otherWorkspaceKey, []);
    const { result } = renderHook(() => useCreateEvent(workspaceA), { wrapper });
    let request!: Promise<CalendarEvent>;
    act(() => { request = result.current.mutateAsync({ title: "Nuevo", eventDate: "2026-12-10" }); });
    await waitFor(() => expect(client.getQueryData<CalendarEvent[]>(matchingKey)).toHaveLength(1));
    expect(client.getQueryData(distantKey)).toEqual([]);
    expect(client.getQueryData(otherWorkspaceKey)).toEqual([]);
    await act(async () => {
      pending.reject(new Error("No se pudo crear"));
      await expect(request).rejects.toThrow("No se pudo crear");
    });
    expect(client.getQueryData(matchingKey)).toEqual([]);
    expect(client.getQueryState(matchingKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(distantKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(otherWorkspaceKey)?.isInvalidated).toBe(false);
  });

  it("actualiza optimistamente y revierte un error conservando otras cachés", async () => {
    const pending = deferred<CalendarEvent>();
    mocked.updateEvent.mockReturnValue(pending.promise);
    const { client, wrapper } = harness();
    const eventKey = ["events", workspaceA, "2026-12-01", "2026-12-31"] as const;
    const otherKey = ["events", workspaceB, "2026-12-01", "2026-12-31"] as const;
    client.setQueryData<CalendarEvent[]>(eventKey, [row]);
    client.setQueryData<CalendarEvent[]>(otherKey, [row]);
    const { result } = renderHook(() => useUpdateEvent(workspaceA), { wrapper });
    let request!: Promise<CalendarEvent>;
    act(() => { request = result.current.mutateAsync({ id: row.id, title: "Editada" }); });
    await waitFor(() => expect(client.getQueryData<CalendarEvent[]>(eventKey)?.[0].title).toBe("Editada"));
    expect(client.getQueryData<CalendarEvent[]>(otherKey)?.[0].title).toBe("Reunión");
    await act(async () => {
      pending.reject(new Error("falló"));
      await expect(request).rejects.toThrow("falló");
    });
    expect(client.getQueryData(eventKey)).toEqual([row]);
    expect(client.getQueryState(eventKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(otherKey)?.isInvalidated).toBe(false);
  });

  it("elimina optimistamente y revierte cuando falla el borrado", async () => {
    const pending = deferred<void>();
    mocked.deleteEvent.mockReturnValue(pending.promise);
    const { client, wrapper } = harness();
    const key = ["events", workspaceA, "2026-12-01", "2026-12-31"] as const;
    client.setQueryData<CalendarEvent[]>(key, [row]);
    const { result } = renderHook(() => useDeleteEvent(workspaceA), { wrapper });
    let request!: Promise<void>;
    act(() => { request = result.current.mutateAsync(row.id); });
    await waitFor(() => expect(client.getQueryData(key)).toEqual([]));
    await act(async () => {
      pending.reject(new Error("falló"));
      await expect(request).rejects.toThrow("falló");
    });
    expect(client.getQueryData(key)).toEqual([row]);
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  });
});
