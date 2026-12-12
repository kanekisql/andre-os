import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UpdateTaskInput } from "@/features/tasks/schemas/taskSchemas";
import { taskService } from "@/features/tasks/services/taskService";
import type { Task } from "@/features/tasks/types";

export function useUpdateTask(workspaceId: string) {
  const qc = useQueryClient();
  const key = ["tasks", workspaceId];
  return useMutation({
    mutationFn: (input: UpdateTaskInput) => taskService.updateTask(input),
    onMutate: async input => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Task[]>(key);
      qc.setQueryData<Task[]>(key, old => old?.map(task => task.id === input.id ? {
        ...task,
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.dueDate !== undefined ? { due_date: input.dueDate } : {}),
        ...(input.goalId !== undefined ? { goal_id: input.goalId } : {}),
      } : task));
      return { previous };
    },
    onError: (_error, _input, context) => { if (context?.previous) qc.setQueryData(key, context.previous); },
    onSuccess: task => qc.setQueryData<Task[]>(key, old => old?.map(current => current.id === task.id ? task : current)),
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: key }),
      qc.invalidateQueries({ queryKey: ["priorities", workspaceId] }),
    ]),
  });
}
