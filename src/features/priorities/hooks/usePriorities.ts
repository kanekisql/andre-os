import { useQuery } from "@tanstack/react-query";
import { priorityService } from "@/features/priorities/services/priorityService";

export function usePriorities(workspaceId: string, fromDate: string, toDate: string) {
  return useQuery({
    queryKey: ["priorities", workspaceId, fromDate, toDate],
    queryFn: () => priorityService.listPriorities(workspaceId, fromDate, toDate),
    enabled: Boolean(workspaceId && fromDate && toDate),
    staleTime: 30_000,
  });
}
