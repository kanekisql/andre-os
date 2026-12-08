import { useMutation, useQueryClient } from "@tanstack/react-query";
import { priorityService } from "@/features/priorities/services/priorityService";
import type { ReorderPrioritiesInput } from "@/features/priorities/schemas/prioritySchemas";
import type { DailyPriority } from "@/features/priorities/types";

export function useReorderPriorities(workspaceId: string) {
  const qc = useQueryClient();
  const prefix = ["priorities", workspaceId] as const;
  return useMutation({
    mutationFn: (input: ReorderPrioritiesInput) => priorityService.reorderPriorities(input),
    onMutate: async input => {
      await qc.cancelQueries({ queryKey: prefix });
      const previous = qc.getQueriesData<DailyPriority[]>({ queryKey: prefix });
      const slots = new Map(input.orderedIds.map((id, index) => [id, index + 1]));
      for (const [key, items] of previous) if (items) qc.setQueryData<DailyPriority[]>(key, items.map(item =>
        item.date === input.date && slots.has(item.id) ? { ...item, slot: slots.get(item.id)! } : item,
      ).sort((a, b) => a.date.localeCompare(b.date) || a.slot - b.slot));
      return { previous };
    },
    onError: (_error, _input, context) => { context?.previous.forEach(([key, data]) => qc.setQueryData(key, data)); },
    onSettled: () => qc.invalidateQueries({ queryKey: prefix }),
  });
}
