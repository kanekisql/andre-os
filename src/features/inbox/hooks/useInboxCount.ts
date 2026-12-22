import { useQuery } from "@tanstack/react-query";
import { inboxService } from "@/features/inbox/services/inboxService";

export function useInboxCount(workspaceId: string) {
  return useQuery({
    queryKey: ["inbox-count", workspaceId],
    queryFn: () => inboxService.countInboxItems({ workspaceId }),
    enabled: Boolean(workspaceId),
    staleTime: 30_000,
  });
}
