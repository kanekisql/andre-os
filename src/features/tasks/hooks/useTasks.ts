import { useQuery } from "@tanstack/react-query";
import { taskService } from "@/features/tasks/services/taskService";

export function useTasks(workspaceId: string) {
  return useQuery({
    queryKey: ["tasks", workspaceId],
    queryFn: () => taskService.listTasks({ workspaceId }),
    enabled: Boolean(workspaceId),
    staleTime: 30_000,
  });
}
