import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateEventSchema, type UpdateEventInput } from "@/features/calendar/schemas/eventSchemas";
import { eventService } from "@/features/calendar/services/eventService";
import { invalidateEventQueries, queryIncludesDate, restoreEventQueries, snapshotEventQueries } from "@/features/calendar/hooks/eventCache";
import type { CalendarEvent } from "@/features/calendar/types";

export function useUpdateEvent(workspaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateEventInput) => eventService.updateEvent(workspaceId, input),
    onMutate: async input => {
      await client.cancelQueries({ queryKey: ["events", workspaceId] });
      const snapshots = snapshotEventQueries(client, workspaceId);
      const parsed = updateEventSchema.parse(input);
      const previousEvent = snapshots.flatMap(([, events]) => events ?? []).find(event => event.id === parsed.id);
      const eventDate = parsed.eventDate ?? previousEvent?.eventDate;
      for (const [key, events] of snapshots) {
        if (!events) continue;
        const present = events.some(event => event.id === parsed.id);
        const next = events.filter(event => event.id !== parsed.id);
        if (eventDate && queryIncludesDate(key, eventDate)) {
          const current = previousEvent ?? events.find(event => event.id === parsed.id);
          if (current) next.push({
            ...current,
            ...(parsed.title !== undefined ? { title: parsed.title } : {}),
            ...(parsed.description !== undefined ? { description: parsed.description } : {}),
            ...(parsed.eventDate !== undefined ? { eventDate: parsed.eventDate } : {}),
            ...(parsed.startTime !== undefined ? { startTime: parsed.startTime } : {}),
            ...(parsed.endTime !== undefined ? { endTime: parsed.endTime } : {}),
          });
        } else if (present && eventDate === undefined) {
          next.push(...events.filter(event => event.id === parsed.id));
        }
        client.setQueryData<CalendarEvent[]>(key, next);
      }
      return { snapshots };
    },
    onError: (_error, _input, context) => { if (context) restoreEventQueries(client, context.snapshots); },
    onSuccess: saved => {
      const snapshots = snapshotEventQueries(client, workspaceId);
      for (const [key, events] of snapshots) {
        if (!events) continue;
        const next = events.filter(event => event.id !== saved.id);
        if (queryIncludesDate(key, saved.eventDate)) next.push(saved);
        client.setQueryData<CalendarEvent[]>(key, next);
      }
    },
    onSettled: () => invalidateEventQueries(client, workspaceId),
  });
}
