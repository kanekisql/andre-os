import { useQuery } from "@tanstack/react-query";
import { goalService } from "@/features/goals/services/goalService";

export function useMilestones(workspaceId: string) {
  return useQuery({
    queryKey: ["milestones", workspaceId],
    queryFn: () => goalService.listMilestones(workspaceId),
    enabled: Boolean(workspaceId),
    staleTime: 30_000,
  });
}
