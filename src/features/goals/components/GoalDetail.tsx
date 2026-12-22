import { useState } from "react";
import { Button, FormError } from "@/components/ui";
import { GoalMilestoneForm } from "@/features/goals/components/GoalMilestoneForm";
import { GoalMilestoneRow } from "@/features/goals/components/GoalMilestoneRow";
import { GoalTaskSection } from "@/features/goals/components/GoalTaskSection";
import { useCreateMilestone, useDeleteMilestone, useReorderMilestones, useToggleMilestone, useUpdateMilestone } from "@/features/goals/hooks/useGoalMutations";
import { getGoalProgress } from "@/features/goals/lib/goalProgress";
import { needsRebalance, positionBetween, rebalance, POSITION_STEP } from "@/features/tasks/lib/taskPosition";
import type { Goal, GoalMilestone } from "@/features/goals/types";
import type { Task } from "@/features/tasks/types";

interface GoalDetailProps {
  goal: Goal;
  goals: Goal[];
  workspaceId: string;
  today: string;
  milestones: GoalMilestone[] | undefined;
  milestonesPending: boolean;
  milestonesError: unknown;
  retryMilestones: () => void;
  tasks: Task[] | undefined;
  tasksPending: boolean;
  tasksError: unknown;
  retryTasks: () => void;
}

function isTableUnavailable(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && ["database_not_ready", "PGRST205", "42P01"].includes(String(error.code));
}

export function GoalDetail({ goal, goals, workspaceId, today, milestones = [], milestonesPending, milestonesError, retryMilestones, tasks = [], tasksPending, tasksError, retryTasks }: GoalDetailProps) {
  const createMilestone = useCreateMilestone(workspaceId);
  const toggleMilestone = useToggleMilestone(workspaceId);
  const updateMilestone = useUpdateMilestone(workspaceId);
  const deleteMilestone = useDeleteMilestone(workspaceId);
  const reorderMilestones = useReorderMilestones(workspaceId);
  const [addingMilestone, setAddingMilestone] = useState(false);
  const readOnly = goal.status !== "active";
  const goalMilestones = milestones.filter(milestone => milestone.goalId === goal.id)
    .sort((first, second) => first.position - second.position || first.createdAt.localeCompare(second.createdAt) || first.id.localeCompare(second.id));
  const linkedTasks = tasks.filter(task => task.goal_id === goal.id);
  const progress = getGoalProgress({ milestones: goalMilestones, tasks: linkedTasks });
  const milestonePending = createMilestone.isPending || toggleMilestone.isPending || updateMilestone.isPending || deleteMilestone.isPending || reorderMilestones.isPending;
  const lastPosition = goalMilestones.at(-1)?.position ?? 0;
  const milestonesHasError = milestonesError !== null && milestonesError !== undefined;

  async function moveMilestone(id: string, direction: -1 | 1) {
    const currentIndex = goalMilestones.findIndex(item => item.id === id);
    const targetIndex = currentIndex + direction;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= goalMilestones.length) return;
    const moving = goalMilestones[currentIndex];
    const remaining = goalMilestones.filter(item => item.id !== id);
    const before = remaining[targetIndex - 1] ?? null;
    const after = remaining[targetIndex] ?? null;
    const nextOrder = [...remaining];
    nextOrder.splice(targetIndex, 0, moving);
    if (before && after && needsRebalance(before.position, after.position)) {
      const positions = rebalance(nextOrder.map(item => item.id));
      const updates = nextOrder.flatMap(item => {
        const position = positions.get(item.id);
        return position !== undefined && position !== item.position ? [{ id: item.id, position, previousPosition: item.position }] : [];
      });
      await reorderMilestones.mutateAsync(updates);
      return;
    }
    const position = positionBetween(before?.position ?? null, after?.position ?? null);
    await reorderMilestones.mutateAsync([{ id, position, previousPosition: moving.position }]);
  }

  const progressSourceText = milestonesPending || milestonesError
    ? "Carga los hitos para determinar la fuente del progreso."
    : goalMilestones.length > 0
      ? "El progreso se calcula con hitos."
      : tasksPending || tasksError
        ? "Carga las tareas vinculadas para calcular el progreso."
        : progress.source === "tasks"
          ? "El progreso se calcula con tareas vinculadas."
          : "Todavía no hay hitos ni tareas vinculadas para calcular progreso.";

  return <div className="grid gap-5 rounded-xl border border-line bg-surface-2 p-4" aria-label={`Detalle de ${goal.title}`}>
    {readOnly && <p className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-muted" role="status">Este objetivo está {goal.status === "completed" ? "completado" : "archivado"}; el detalle es solo lectura.</p>}
    <p className="text-xs text-muted">{progressSourceText}</p>

    <section className="grid gap-3" aria-labelledby={`goal-milestones-title-${goal.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`goal-milestones-title-${goal.id}`} className="text-sm font-semibold text-ink">Hitos</h3>
        {!readOnly && !milestonesPending && !milestonesHasError && <Button type="button" variant="secondary" disabled={milestonePending} onClick={() => setAddingMilestone(value => !value)}>Nuevo hito</Button>}
      </div>
      {milestonesPending && <p className="text-sm text-muted" role="status" aria-busy="true">Cargando hitos…</p>}
      {!milestonesPending && milestonesHasError && <div className="grid gap-2">
        <FormError>{isTableUnavailable(milestonesError) ? "Los hitos no están disponibles todavía." : milestonesError instanceof Error ? milestonesError.message : "No se pudieron cargar los hitos."}</FormError>
        <Button type="button" variant="secondary" onClick={retryMilestones}>Reintentar hitos</Button>
      </div>}
      {!milestonesPending && !milestonesHasError && goalMilestones.length === 0 && <p className="text-sm text-muted">Aún no hay hitos.</p>}
      {!milestonesPending && !milestonesHasError && goalMilestones.length > 0 && <ol className="grid gap-2">
        {goalMilestones.map((milestone, index) => <GoalMilestoneRow key={milestone.id} milestone={milestone} index={index} total={goalMilestones.length} today={today} readOnly={readOnly} pending={milestonePending} onToggle={async (id, done) => { await toggleMilestone.mutateAsync({ id, done }); }} onSave={async input => { await updateMilestone.mutateAsync(input); }} onDelete={async id => { await deleteMilestone.mutateAsync(id); }} onMove={moveMilestone} />)}
      </ol>}
      {addingMilestone && !readOnly && !milestonesHasError && <GoalMilestoneForm goalId={goal.id} workspaceId={workspaceId} position={lastPosition + POSITION_STEP} pending={milestonePending} onSave={async input => { await createMilestone.mutateAsync(input); setAddingMilestone(false); }} onCancel={() => setAddingMilestone(false)} />}
    </section>

    <GoalTaskSection goal={goal} goals={goals} workspaceId={workspaceId} today={today} tasks={tasks} readOnly={readOnly} isLoading={tasksPending} error={tasksError} unavailable={isTableUnavailable(tasksError)} onRetry={retryTasks} />
  </div>;
}
