import { useMutation, useQueryClient } from "@tanstack/react-query";
import { priorityService } from "@/features/priorities/services/priorityService";
import type { DailyPriority } from "@/features/priorities/types";

export function useRemovePriority(workspaceId: string) {
  const qc = useQueryClient();
  const prefix = ["priorities", workspaceId] as const;
  return useMutation({
    mutationFn: (id: string) => priorityService.removePriority(id),
    onMutate: async id => {
      await qc.cancelQueries({ queryKey: prefix });
      const previous = qc.getQueriesData<DailyPriority[]>({ queryKey: prefix });
      for (const [key, items] of previous) if (items) qc.setQueryData<DailyPriority[]>(key, items.filter(item => item.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => { context?.previous.forEach(([key, data]) => qc.setQueryData(key, data)); },
    onSettled: () => qc.invalidateQueries({ queryKey: prefix }),
  });
}
