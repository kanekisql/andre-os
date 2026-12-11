import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { CalendarEvent } from "@/features/calendar/types";

export type EventCacheSnapshot = Array<[QueryKey, CalendarEvent[] | undefined]>;

export function snapshotEventQueries(client: QueryClient, workspaceId: string): EventCacheSnapshot {
  return client.getQueriesData<CalendarEvent[]>({ queryKey: ["events", workspaceId] });
}

export function restoreEventQueries(client: QueryClient, snapshots: EventCacheSnapshot): void {
  for (const [key, events] of snapshots) {
    if (events === undefined) client.removeQueries({ queryKey: key, exact: true });
    else client.setQueryData(key, events);
  }
}

export function queryIncludesDate(key: QueryKey, date: string): boolean {
  const fromDate = key[2];
  const toDate = key[3];
  return typeof fromDate === "string" && typeof toDate === "string" && fromDate <= date && date <= toDate;
}

export function invalidateEventQueries(client: QueryClient, workspaceId: string): Promise<void> {
  return client.invalidateQueries({ queryKey: ["events", workspaceId] });
}
