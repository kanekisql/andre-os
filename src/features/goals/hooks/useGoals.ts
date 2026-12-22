import { useQuery } from "@tanstack/react-query";
import { goalService } from "@/features/goals/services/goalService";

export function useGoals(workspaceId: string) {
  return useQuery({
    queryKey: ["goals", workspaceId],
    queryFn: () => goalService.listGoals(workspaceId, { includeArchived: true }),
    enabled: Boolean(workspaceId),
    staleTime: 30_000,
  });
}
