import { AlertTriangle, CalendarDays, Target } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, Card, CardHeader, EmptyState } from "@/components/ui";
import { useGoals } from "@/features/goals/hooks/useGoals";
import { useMilestones } from "@/features/goals/hooks/useMilestones";
import { getGoalProgress, getGoalReminder, daysRemaining, type GoalProgress, type GoalReminder } from "@/features/goals/lib/goalProgress";
import type { Goal } from "@/features/goals/types";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { getTodayISO } from "@/lib/date";

interface GoalSummary {
  goal: Goal;
  progress: GoalProgress;
  reminder: GoalReminder | null;
}

function isTableUnavailable(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && ["database_not_ready", "PGRST205", "42P01"].includes(String(error.code));
}

function reminderText(reminder: GoalReminder, goal: Goal, today: string): string {
  if (reminder.type === "no_progress") return "Sin avance";
  const remaining = daysRemaining(goal.targetDate, today) ?? reminder.daysRemaining ?? 0;
  if (reminder.type === "overdue") {
    const overdueDays = Math.abs(remaining);
    return `Vencido hace ${overdueDays} ${overdueDays === 1 ? "día" : "días"}`;
  }
  if (remaining === 0) return "Vence hoy";
  if (remaining === 1) return "Vence mañana";
  return `Vence en ${remaining} días`;
}

function compareGoals(first: GoalSummary, second: GoalSummary, today: string): number {
  const rank = (reminder: GoalReminder | null) => reminder?.type === "overdue" ? 0 : reminder?.type === "due_soon" ? 1 : 2;
  const rankDifference = rank(first.reminder) - rank(second.reminder);
  if (rankDifference !== 0) return rankDifference;
  const firstRank = rank(first.reminder);
  if (firstRank < 2) {
    const firstDays = daysRemaining(first.goal.targetDate, today) ?? Number.MAX_SAFE_INTEGER;
    const secondDays = daysRemaining(second.goal.targetDate, today) ?? Number.MAX_SAFE_INTEGER;
    if (firstDays !== secondDays) return firstDays - secondDays;
  }
  if (firstRank === 2) {
    if (first.goal.targetDate === null && second.goal.targetDate !== null) return 1;
    if (first.goal.targetDate !== null && second.goal.targetDate === null) return -1;
    if (first.goal.targetDate && second.goal.targetDate && first.goal.targetDate !== second.goal.targetDate) {
      return first.goal.targetDate.localeCompare(second.goal.targetDate);
    }
  }
  return first.goal.createdAt.localeCompare(second.goal.createdAt) || first.goal.id.localeCompare(second.goal.id);
}

function progressCount(progress: GoalProgress): string {
  if (progress.source === "none") return "Sin hitos ni tareas todavía";
  const noun = progress.source === "milestones" ? "hitos" : "tareas";
  return `${progress.done} de ${progress.total} ${noun}`;
}

function LoadingGoals() {
  return <div className="grid gap-3" role="status" aria-label="Cargando objetivos activos" aria-busy="true">
    {[1, 2].map(item => <div key={item} className="grid gap-3 rounded-xl border border-line p-3 motion-reduce:animate-none">
      <div className="h-4 w-2/3 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
      <div className="h-2 w-full animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
      <div className="h-3 w-1/2 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
    </div>)}
  </div>;
}

export function GoalsCard() {
  const queryClient = useQueryClient();
  const profile = useProfile();
  const workspaceId = profile.data?.default_workspace_id ?? "";
  const timezone = profile.data?.timezone ?? "UTC";
  const today = getTodayISO(timezone);
  const goalsQuery = useGoals(workspaceId);
  const milestonesQuery = useMilestones(workspaceId);
  const tasksQuery = useTasks(workspaceId);
  const milestoneData = milestonesQuery.data;
  const taskData = tasksQuery.data;
  const goals = useMemo(() => (goalsQuery.data ?? []).filter(goal => goal.status === "active"), [goalsQuery.data]);
  const milestonesByGoal = useMemo(() => {
    const grouped = new Map<string, NonNullable<typeof milestoneData>>();
    for (const milestone of milestoneData ?? []) {
      const items = grouped.get(milestone.goalId) ?? [];
      items.push(milestone);
      grouped.set(milestone.goalId, items);
    }
    return grouped;
  }, [milestoneData]);
  const tasksByGoal = useMemo(() => {
    const grouped = new Map<string, NonNullable<typeof taskData>>();
    for (const task of taskData ?? []) {
      if (!task.goal_id) continue;
      const items = grouped.get(task.goal_id) ?? [];
      items.push(task);
      grouped.set(task.goal_id, items);
    }
    return grouped;
  }, [taskData]);
  const partialProgress = milestonesQuery.isError || tasksQuery.isError;
  const summaries = useMemo(() => goals.map(goal => {
    const progress = getGoalProgress({ milestones: milestonesByGoal.get(goal.id) ?? [], tasks: tasksByGoal.get(goal.id) ?? [] });
    const reminder = getGoalReminder({ goal, today, progress: partialProgress ? undefined : progress });
    return { goal, progress, reminder };
  }).sort((first, second) => compareGoals(first, second, today)), [goals, milestonesByGoal, partialProgress, tasksByGoal, today]);
  const remindersCount = summaries.filter(summary => summary.reminder !== null).length;

  function retryGoals() {
    void Promise.all([queryClient.invalidateQueries({ queryKey: ["profile"] }), goalsQuery.refetch()]);
  }

  function retryProgress() {
    const requests: Promise<unknown>[] = [];
    if (milestonesQuery.isError) requests.push(milestonesQuery.refetch());
    if (tasksQuery.isError) requests.push(tasksQuery.refetch());
    void Promise.all(requests);
  }

  if (profile.isError) {
    return <Card className="motion-reduce:animate-none"><CardHeader title="Objetivos activos" icon={Target} /><div className="grid gap-3" role="status"><p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">No se pudo cargar tu perfil para consultar los objetivos.</p><Button type="button" variant="secondary" onClick={() => void profile.refetch()}>Reintentar</Button></div></Card>;
  }
  if (!profile.isPending && !workspaceId) {
    return <Card className="motion-reduce:animate-none"><CardHeader title="Objetivos activos" icon={Target} /><EmptyState icon={Target} title="No hay un espacio disponible" description="Asigna un espacio a tu perfil para ver tus objetivos." /></Card>;
  }
  if (goalsQuery.isError) {
    const unavailable = isTableUnavailable(goalsQuery.error);
    return <Card className="motion-reduce:animate-none"><CardHeader title="Objetivos activos" icon={Target} /><div className="grid gap-3" role="status"><p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{unavailable ? "Los objetivos no están disponibles todavía." : goalsQuery.error instanceof Error ? goalsQuery.error.message : "No se pudieron cargar los objetivos."}</p><Button type="button" variant="secondary" onClick={retryGoals}>Reintentar</Button></div></Card>;
  }
  if (profile.isPending || goalsQuery.isPending || milestonesQuery.isPending || tasksQuery.isPending) {
    return <Card className="motion-reduce:animate-none"><CardHeader title="Objetivos activos" icon={Target} /><LoadingGoals /></Card>;
  }

  const partialMessages = [
    milestonesQuery.isError ? (isTableUnavailable(milestonesQuery.error) ? "Los hitos no están disponibles." : "No se pudieron cargar los hitos.") : null,
    tasksQuery.isError ? (isTableUnavailable(tasksQuery.error) ? "Las tareas no están disponibles." : "No se pudieron cargar las tareas.") : null,
  ].filter((message): message is string => message !== null);

  return <Card className="motion-reduce:animate-none">
    <CardHeader title="Objetivos activos" icon={Target} action={remindersCount > 0 ? <span className="text-xs text-muted" role="status" aria-live="polite">{remindersCount} con aviso</span> : undefined} />
    {partialProgress && <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2" role="status">
      <p className="text-xs text-muted">Progreso parcial: {partialMessages.join(" ")}</p>
      <Button type="button" size="sm" variant="secondary" onClick={retryProgress}>Reintentar</Button>
    </div>}
    {summaries.length === 0 ? <EmptyState icon={Target} title="Sin objetivos activos" description="Crea tu primer objetivo y sigue su avance desde aquí." action={<Link to="/objetivos" className="inline-flex h-9 items-center rounded-xl bg-brand px-3 text-sm font-medium text-white hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">Crear objetivo</Link>} /> : <>
      <ul className="grid gap-3" aria-label="Objetivos activos">
        {summaries.slice(0, 3).map(({ goal, progress, reminder }) => <li key={goal.id} className="grid gap-2 rounded-xl border border-line bg-canvas p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="grid min-w-0 gap-1">
              <Link to="/objetivos" className="break-words text-sm font-semibold text-ink hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{goal.title}</Link>
              <span className="text-xs text-muted">{goal.category}</span>
            </div>
            {reminder && <span className={`inline-flex items-center gap-1 text-xs ${reminder.type === "no_progress" ? "text-muted" : "text-warning"}`}>
              <span aria-hidden="true">{reminder.type === "no_progress" ? <CalendarDays className="size-3.5" /> : <AlertTriangle className="size-3.5" />}</span>
              <span>{reminderText(reminder, goal, today)}</span>
            </span>}
          </div>
          <div className="grid gap-1">
            <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={`Progreso de ${goal.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent}>
              <div className="h-full rounded-full bg-brand transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${progress.percent}%` }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted">
              <span>{progressCount(progress)} · {progress.percent}%</span>
              {partialProgress && <span className="font-medium">Progreso parcial</span>}
            </div>
          </div>
        </li>)}
      </ul>
      {summaries.length > 3 && <Link to="/objetivos" className="mt-3 inline-flex text-sm font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">Ver todos ({summaries.length})</Link>}
    </>}
  </Card>;
}
