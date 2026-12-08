import { useMutation, useQueryClient } from "@tanstack/react-query";
import { nextFreeSlot } from "@/features/priorities/lib/priorityRules";
import { priorityService } from "@/features/priorities/services/priorityService";
import type { AddPriorityInput } from "@/features/priorities/schemas/prioritySchemas";
import type { DailyPriority } from "@/features/priorities/types";

export function useAddPriority(workspaceId: string) {
  const qc = useQueryClient();
  const prefix = ["priorities", workspaceId] as const;
  return useMutation({
    mutationFn: (input: AddPriorityInput) => priorityService.addPriority(input),
    onMutate: async input => {
      await qc.cancelQueries({ queryKey: prefix });
      const previous = qc.getQueriesData<DailyPriority[]>({ queryKey: prefix });
      for (const [key, items] of previous) {
        if (!items || input.date < String(key[2]) || input.date > String(key[3])) continue;
        const slot = input.slot ?? nextFreeSlot(items.filter(item => item.date === input.date));
        if (slot === null || items.some(item => item.date === input.date && item.taskId === input.taskId)) continue;
        qc.setQueryData<DailyPriority[]>(key, [...items, {
          id: crypto.randomUUID(), taskId: input.taskId, date: input.date, slot, createdAt: new Date().toISOString(),
        }].sort((a, b) => a.date.localeCompare(b.date) || a.slot - b.slot));
      }
      return { previous };
    },
    onError: (_error, _input, context) => { context?.previous.forEach(([key, data]) => qc.setQueryData(key, data)); },
    onSettled: () => qc.invalidateQueries({ queryKey: prefix }),
  });
}
