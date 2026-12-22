import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MoveTaskInput } from "@/features/tasks/schemas/taskSchemas";
import { taskService } from "@/features/tasks/services/taskService";
import { sortTasks } from "@/features/tasks/lib/taskPosition";
import type { Task } from "@/features/tasks/types";

export function useMoveTask(workspaceId: string) {
  const qc = useQueryClient();
  const key = ["tasks", workspaceId];
  return useMutation({
    mutationFn: (input: MoveTaskInput) => taskService.moveTask(input),
    onMutate: async input => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Task[]>(key);
      const movedAt = new Date().toISOString();
      qc.setQueryData<Task[]>(key, old => old ? sortTasks(old.map(task => task.id === input.id ? {
        ...task, status: input.status, position: input.position,
        completed_at: input.status === "done" ? (task.status === "done" ? task.completed_at : movedAt) : null,
      } : task)) : old);
      return { previous };
    },
    onError: (_error, _input, context) => { if (context?.previous) qc.setQueryData(key, context.previous); },
    onSuccess: task => qc.setQueryData<Task[]>(key, old => old ? sortTasks(old.map(current => current.id === task.id ? task : current)) : [task]),
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: key }),
      qc.invalidateQueries({ queryKey: ["priorities", workspaceId] }),
    ]),
  });
}
