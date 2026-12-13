import { useMutation, useQueryClient } from "@tanstack/react-query";
import { goalService } from "@/features/goals/services/goalService";
import type { CreateGoalInput, CreateMilestoneInput, SetGoalStatusInput, UpdateGoalInput, UpdateMilestoneInput } from "@/features/goals/schemas/goalSchemas";
import type { Goal, GoalMilestone } from "@/features/goals/types";
import type { Task } from "@/features/tasks/types";

type GoalContext = { previous?: Goal[] };
type MilestoneContext = { previous?: GoalMilestone[] };
type DeleteGoalContext = { goals?: Goal[]; milestones?: GoalMilestone[]; tasks?: Task[] };
const now = () => new Date().toISOString();
const clientToday = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

export function useCreateGoal(workspaceId: string) {
  const client = useQueryClient();
  const key = ["goals", workspaceId] as const;
  return useMutation({
    mutationFn: (input: Omit<CreateGoalInput, "workspaceId">) => goalService.createGoal({ ...input, workspaceId }),
    onMutate: async input => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Goal[]>(key);
      const timestamp = now();
      const optimistic: Goal = {
        id: crypto.randomUUID(), workspaceId, createdBy: "", title: input.title.trim(), description: input.description?.trim() || null,
        category: input.category ?? "Otro", startDate: input.startDate ?? clientToday(), targetDate: input.targetDate ?? null,
        status: "active", completedAt: null, archivedAt: null, createdAt: timestamp, updatedAt: timestamp,
      };
      client.setQueryData<Goal[]>(key, old => [...(old ?? []), optimistic]);
      return { previous, optimisticId: optimistic.id };
    },
    onError: (_error, _input, context) => context?.previous ? client.setQueryData(key, context.previous) : client.removeQueries({ queryKey: key, exact: true }),
    onSuccess: (saved, _input, context) => client.setQueryData<Goal[]>(key, old => old?.map(goal => goal.id === context?.optimisticId ? saved : goal) ?? [saved]),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useUpdateGoal(workspaceId: string) {
  const client = useQueryClient();
  const key = ["goals", workspaceId] as const;
  return useMutation({
    mutationFn: (input: Omit<UpdateGoalInput, "workspaceId">) => goalService.updateGoal(workspaceId, input),
    onMutate: async input => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Goal[]>(key);
      client.setQueryData<Goal[]>(key, old => old?.map(goal => goal.id === input.id ? {
        ...goal,
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
        ...(input.targetDate !== undefined ? { targetDate: input.targetDate } : {}),
        updatedAt: now(),
      } : goal));
      return { previous } satisfies GoalContext;
    },
    onError: (_error, _input, context) => { if (context?.previous) client.setQueryData(key, context.previous); },
    onSuccess: saved => client.setQueryData<Goal[]>(key, old => old?.map(goal => goal.id === saved.id ? saved : goal)),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useSetGoalStatus(workspaceId: string) {
  const client = useQueryClient();
  const key = ["goals", workspaceId] as const;
  return useMutation({
    mutationFn: (input: SetGoalStatusInput) => goalService.setGoalStatus(workspaceId, input),
    onMutate: async input => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Goal[]>(key);
      const updatedAt = now();
      const status = input.action === "complete" ? "completed" : input.action === "archive" ? "archived" : "active";
      client.setQueryData<Goal[]>(key, old => old?.map(goal => goal.id === input.id ? {
        ...goal, status, updatedAt,
        completedAt: status === "completed" ? goal.completedAt ?? updatedAt : null,
        archivedAt: status === "archived" ? goal.archivedAt ?? updatedAt : null,
      } : goal));
      return { previous } satisfies GoalContext;
    },
    onError: (_error, _input, context) => { if (context?.previous) client.setQueryData(key, context.previous); },
    onSuccess: saved => client.setQueryData<Goal[]>(key, old => old?.map(goal => goal.id === saved.id ? saved : goal)),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useDeleteGoal(workspaceId: string) {
  const client = useQueryClient();
  const goalsKey = ["goals", workspaceId] as const;
  const milestonesKey = ["milestones", workspaceId] as const;
  const tasksKey = ["tasks", workspaceId] as const;
  return useMutation({
    mutationFn: (id: string) => goalService.deleteGoal(workspaceId, id),
    onMutate: async id => {
      await Promise.all([client.cancelQueries({ queryKey: goalsKey }), client.cancelQueries({ queryKey: milestonesKey }), client.cancelQueries({ queryKey: tasksKey })]);
      const context: DeleteGoalContext = {
        goals: client.getQueryData<Goal[]>(goalsKey), milestones: client.getQueryData<GoalMilestone[]>(milestonesKey), tasks: client.getQueryData<Task[]>(tasksKey),
      };
      client.setQueryData<Goal[]>(goalsKey, old => old?.filter(goal => goal.id !== id));
      client.setQueryData<GoalMilestone[]>(milestonesKey, old => old?.filter(milestone => milestone.goalId !== id));
      client.setQueryData<Task[]>(tasksKey, old => old?.map(task => task.goal_id === id ? { ...task, goal_id: null } : task));
      return context;
    },
    onError: (_error, _id, context) => {
      if (context?.goals) client.setQueryData(goalsKey, context.goals);
      if (context?.milestones) client.setQueryData(milestonesKey, context.milestones);
      if (context?.tasks) client.setQueryData(tasksKey, context.tasks);
    },
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: goalsKey }), client.invalidateQueries({ queryKey: milestonesKey }), client.invalidateQueries({ queryKey: tasksKey })]),
  });
}

export function useCreateMilestone(workspaceId: string) {
  const client = useQueryClient();
  const key = ["milestones", workspaceId] as const;
  return useMutation({
    mutationFn: (input: Omit<CreateMilestoneInput, "workspaceId">) => goalService.createMilestone({ ...input, workspaceId }),
    onMutate: async input => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<GoalMilestone[]>(key);
      const timestamp = now();
      const optimistic: GoalMilestone = {
        id: crypto.randomUUID(), goalId: input.goalId, workspaceId, createdBy: "", title: input.title.trim(),
        dueDate: input.dueDate ?? null, done: false, doneAt: null, position: input.position ?? 0, createdAt: timestamp, updatedAt: timestamp,
      };
      client.setQueryData<GoalMilestone[]>(key, old => [...(old ?? []), optimistic]);
      return { previous, optimisticId: optimistic.id };
    },
    onError: (_error, _input, context) => context?.previous ? client.setQueryData(key, context.previous) : client.removeQueries({ queryKey: key, exact: true }),
    onSuccess: (saved, _input, context) => client.setQueryData<GoalMilestone[]>(key, old => old?.map(item => item.id === context?.optimisticId ? saved : item) ?? [saved]),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useToggleMilestone(workspaceId: string) {
  const client = useQueryClient();
  const key = ["milestones", workspaceId] as const;
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => goalService.toggleMilestone(workspaceId, id, done),
    onMutate: async input => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<GoalMilestone[]>(key);
      const updatedAt = now();
      client.setQueryData<GoalMilestone[]>(key, old => old?.map(item => item.id === input.id ? {
        ...item, done: input.done, doneAt: input.done ? item.doneAt ?? updatedAt : null, updatedAt,
      } : item));
      return { previous } satisfies MilestoneContext;
    },
    onError: (_error, _input, context) => { if (context?.previous) client.setQueryData(key, context.previous); },
    onSuccess: saved => client.setQueryData<GoalMilestone[]>(key, old => old?.map(item => item.id === saved.id ? saved : item)),
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: key }), client.invalidateQueries({ queryKey: ["goals", workspaceId] })]),
  });
}

export function useUpdateMilestone(workspaceId: string) {
  const client = useQueryClient();
  const key = ["milestones", workspaceId] as const;
  return useMutation({
    mutationFn: (input: UpdateMilestoneInput) => goalService.updateMilestone(workspaceId, input),
    onMutate: async input => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<GoalMilestone[]>(key);
      const updatedAt = now();
      client.setQueryData<GoalMilestone[]>(key, old => old?.map(item => item.id === input.id ? {
        ...item,
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        updatedAt,
      } : item));
      return { previous } satisfies MilestoneContext;
    },
    onError: (_error, _input, context) => { if (context?.previous) client.setQueryData(key, context.previous); },
    onSuccess: saved => client.setQueryData<GoalMilestone[]>(key, old => old?.map(item => item.id === saved.id ? saved : item)),
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: key }), client.invalidateQueries({ queryKey: ["goals", workspaceId] })]),
  });
}

export interface MilestonePositionUpdate {
  id: string;
  position: number;
  previousPosition: number;
}

export function useReorderMilestones(workspaceId: string) {
  const client = useQueryClient();
  const key = ["milestones", workspaceId] as const;
  return useMutation({
    mutationFn: async (updates: MilestonePositionUpdate[]) => {
      const persisted: MilestonePositionUpdate[] = [];
      try {
        for (const update of updates) {
          await goalService.updateMilestone(workspaceId, { id: update.id, position: update.position });
          persisted.push(update);
        }
      } catch (error) {
        for (const update of persisted.reverse()) {
          try {
            await goalService.updateMilestone(workspaceId, { id: update.id, position: update.previousPosition });
          } catch {
            // La caché siempre se revierte en onError; la compensación remota es de mejor esfuerzo.
          }
        }
        throw error;
      }
      return updates;
    },
    onMutate: async updates => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<GoalMilestone[]>(key);
      const positions = new Map(updates.map(update => [update.id, update.position]));
      client.setQueryData<GoalMilestone[]>(key, old => old?.map(item => positions.has(item.id)
        ? { ...item, position: positions.get(item.id)!, updatedAt: now() }
        : item));
      return { previous } satisfies MilestoneContext;
    },
    onError: (_error, _updates, context) => { if (context?.previous) client.setQueryData(key, context.previous); },
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: key }), client.invalidateQueries({ queryKey: ["goals", workspaceId] })]),
  });
}

export function useDeleteMilestone(workspaceId: string) {
  const client = useQueryClient();
  const key = ["milestones", workspaceId] as const;
  return useMutation({
    mutationFn: (id: string) => goalService.deleteMilestone(workspaceId, id),
    onMutate: async id => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<GoalMilestone[]>(key);
      client.setQueryData<GoalMilestone[]>(key, old => old?.filter(item => item.id !== id));
      return { previous } satisfies MilestoneContext;
    },
    onError: (_error, _id, context) => { if (context?.previous) client.setQueryData(key, context.previous); },
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: key }), client.invalidateQueries({ queryKey: ["goals", workspaceId] })]),
  });
}
