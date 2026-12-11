import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createEventFieldsSchema, type CreateEventFields } from "@/features/calendar/schemas/eventSchemas";
import { eventService } from "@/features/calendar/services/eventService";
import { invalidateEventQueries, queryIncludesDate, restoreEventQueries, snapshotEventQueries } from "@/features/calendar/hooks/eventCache";
import type { CalendarEvent } from "@/features/calendar/types";

export function useCreateEvent(workspaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEventFields) => eventService.createEvent({ ...input, workspaceId }),
    onMutate: async input => {
      await client.cancelQueries({ queryKey: ["events", workspaceId] });
      const snapshots = snapshotEventQueries(client, workspaceId);
      const parsed = createEventFieldsSchema.parse(input);
      const now = new Date().toISOString();
      const event: CalendarEvent = {
        id: crypto.randomUUID(), workspaceId, title: parsed.title, description: parsed.description ?? null,
        eventDate: parsed.eventDate, startTime: parsed.startTime ?? null, endTime: parsed.endTime ?? null,
        createdAt: now, updatedAt: now,
      };
      for (const [key, events] of snapshots) {
        if (events && queryIncludesDate(key, event.eventDate)) client.setQueryData<CalendarEvent[]>(key, [...events, event]);
      }
      return { snapshots, optimisticId: event.id };
    },
    onError: (_error, _input, context) => { if (context) restoreEventQueries(client, context.snapshots); },
    onSuccess: (saved, _input, context) => {
      if (!context) return;
      for (const [key, events] of context.snapshots) {
        if (events && queryIncludesDate(key, saved.eventDate)) {
          client.setQueryData<CalendarEvent[]>(key, current => current?.map(event => event.id === context.optimisticId ? saved : event));
        }
      }
    },
    onSettled: () => invalidateEventQueries(client, workspaceId),
  });
}
