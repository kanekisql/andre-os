import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createTaskSchema, type CreateTaskInput } from "@/features/tasks/schemas/taskSchemas";
import { taskService } from "@/features/tasks/services/taskService";
import { POSITION_STEP, sortTasks } from "@/features/tasks/lib/taskPosition";
import type { Task } from "@/features/tasks/types";

export function useCreateTask(workspaceId: string) {
  const qc = useQueryClient();
  const key = ["tasks", workspaceId];
  return useMutation({
    mutationFn: (input: CreateTaskInput) => taskService.createTask(input),
    onMutate: async input => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Task[]>(key);
      const parsed = createTaskSchema.parse(input);
      const now = new Date().toISOString();
      const sameColumn = (previous ?? []).filter(task => task.status === parsed.status);
      const optimistic: Task = {
        id: crypto.randomUUID(), workspace_id: parsed.workspaceId, title: parsed.title,
        description: parsed.description ?? null, status: parsed.status, priority: parsed.priority,
        due_date: parsed.dueDate ?? null, completed_at: parsed.status === "done" ? now : null,
        goal_id: parsed.goalId ?? null,
        position: parsed.position ?? ((sameColumn.reduce((max, task) => Math.max(max, task.position), 0)) + POSITION_STEP),
        source_inbox_item_id: parsed.sourceInboxItemId ?? null, created_at: now, updated_at: now,
      };
      qc.setQueryData<Task[]>(key, old => sortTasks([...(old ?? []), optimistic]));
      return { previous, optimisticId: optimistic.id };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) qc.setQueryData(key, context.previous);
      else qc.removeQueries({ queryKey: key, exact: true });
    },
    onSuccess: (task, _input, context) => qc.setQueryData<Task[]>(key, old => old
      ? sortTasks(old.map(current => current.id === context?.optimisticId ? task : current))
      : [task]),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}
