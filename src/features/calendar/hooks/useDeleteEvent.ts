import { useMutation, useQueryClient } from "@tanstack/react-query";
import { eventService } from "@/features/calendar/services/eventService";
import { invalidateEventQueries, restoreEventQueries, snapshotEventQueries } from "@/features/calendar/hooks/eventCache";
import type { CalendarEvent } from "@/features/calendar/types";

export function useDeleteEvent(workspaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => eventService.deleteEvent(workspaceId, id),
    onMutate: async id => {
      await client.cancelQueries({ queryKey: ["events", workspaceId] });
      const snapshots = snapshotEventQueries(client, workspaceId);
      for (const [key, events] of snapshots) {
        if (events) client.setQueryData<CalendarEvent[]>(key, events.filter(event => event.id !== id));
      }
      return { snapshots };
    },
    onError: (_error, _id, context) => { if (context) restoreEventQueries(client, context.snapshots); },
    onSettled: () => invalidateEventQueries(client, workspaceId),
  });
}
