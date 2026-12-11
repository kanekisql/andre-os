import { useQuery } from "@tanstack/react-query";
import { eventService } from "@/features/calendar/services/eventService";

export function useEvents(workspaceId: string, fromDate: string, toDate: string) {
  return useQuery({
    queryKey: ["events", workspaceId, fromDate, toDate],
    queryFn: () => eventService.listEvents(workspaceId, fromDate, toDate),
    enabled: Boolean(workspaceId && fromDate && toDate),
    staleTime: 30_000,
  });
}
