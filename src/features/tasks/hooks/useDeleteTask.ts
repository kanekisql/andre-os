import { useMutation, useQueryClient } from "@tanstack/react-query";
import { taskService } from "@/features/tasks/services/taskService";
import type { Task } from "@/features/tasks/types";

export function useDeleteTask(workspaceId: string) {
  const qc = useQueryClient();
  const key = ["tasks", workspaceId];
  return useMutation({
    mutationFn: (id: string) => taskService.deleteTask(id),
    onMutate: async id => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Task[]>(key);
      qc.setQueryData<Task[]>(key, old => old?.filter(task => task.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => { if (context?.previous) qc.setQueryData(key, context.previous); },
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: key }),
      qc.invalidateQueries({ queryKey: ["priorities", workspaceId] }),
    ]),
  });
}
