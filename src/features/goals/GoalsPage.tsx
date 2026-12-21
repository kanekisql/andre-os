import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, FormError, Spinner } from "@/components/ui";
import { GOAL_CATEGORIES, type GoalCategory } from "@/features/goals/constants";
import { GoalCard } from "@/features/goals/components/GoalCard";
import { GoalDetail } from "@/features/goals/components/GoalDetail";
import { GoalForm } from "@/features/goals/components/GoalForm";
import { useDeleteGoal, useSetGoalStatus, useUpdateGoal, useCreateGoal } from "@/features/goals/hooks/useGoalMutations";
import { useGoals } from "@/features/goals/hooks/useGoals";
import { useMilestones } from "@/features/goals/hooks/useMilestones";
import { getGoalProgress, getGoalReminder } from "@/features/goals/lib/goalProgress";
import type { Goal } from "@/features/goals/types";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { getTodayISO } from "@/lib/date";

const statusTabs = [
  { value: "activos", label: "Activos", status: "active" },
  { value: "completados", label: "Completados", status: "completed" },
  { value: "archivados", label: "Archivados", status: "archived" },
  { value: "todos", label: "Todos", status: null },
] as const;
type StatusFilter = (typeof statusTabs)[number]["value"];

export function GoalsPage() {
  const profile = useProfile();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryStatus = searchParams.get("estado");
  const statusFilter: StatusFilter = statusTabs.some(tab => tab.value === queryStatus) ? queryStatus as StatusFilter : "activos";
  const [categoryFilter, setCategoryFilter] = useState<GoalCategory | "all">("all");
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (queryStatus !== statusFilter) setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.set("estado", statusFilter);
      return next;
    }, { replace: true });
  }, [queryStatus, setSearchParams, statusFilter]);

  if (profile.isPending) return <Spinner label="Cargando tu perfil" />;
  if (profile.isError || !profile.data?.default_workspace_id) {
    return <div className="grid gap-3"><FormError>{profile.error instanceof Error ? profile.error.message : "Tu perfil aún no está listo."}</FormError><Button variant="secondary" onClick={() => void profile.refetch()}>Reintentar</Button></div>;
  }

  const workspaceId = profile.data.default_workspace_id;
  const today = getTodayISO(profile.data.timezone);
  return <GoalsWorkspace key={workspaceId} workspaceId={workspaceId} today={today} statusFilter={statusFilter} setStatusFilter={value => setSearchParams(previous => { const next = new URLSearchParams(previous); next.set("estado", value); return next; })} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} editingGoal={editingGoal} setEditingGoal={setEditingGoal} formOpen={formOpen} setFormOpen={setFormOpen} formError={formError} setFormError={setFormError} announcement={announcement} setAnnouncement={setAnnouncement} />;
}

interface GoalsWorkspaceProps {
  workspaceId: string;
  today: string;
  statusFilter: StatusFilter;
  setStatusFilter: (value: StatusFilter) => void;
  categoryFilter: GoalCategory | "all";
  setCategoryFilter: (value: GoalCategory | "all") => void;
  editingGoal: Goal | null;
  setEditingGoal: (goal: Goal | null) => void;
  formOpen: boolean;
  setFormOpen: (open: boolean) => void;
  formError: string | null;
  setFormError: (error: string | null) => void;
  announcement: string;
  setAnnouncement: (message: string) => void;
}

function GoalsWorkspace(props: GoalsWorkspaceProps) {
  const { workspaceId, today, statusFilter, setStatusFilter, categoryFilter, setCategoryFilter, editingGoal, setEditingGoal, formOpen, setFormOpen, formError, setFormError, announcement, setAnnouncement } = props;
  const goalsQuery = useGoals(workspaceId);
  const milestonesQuery = useMilestones(workspaceId);
  const tasksQuery = useTasks(workspaceId);
  const milestones = milestonesQuery.data;
  const tasks = tasksQuery.data;
  const createGoal = useCreateGoal(workspaceId);
  const updateGoal = useUpdateGoal(workspaceId);
  const setGoalStatus = useSetGoalStatus(workspaceId);
  const deleteGoal = useDeleteGoal(workspaceId);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mutationPending = createGoal.isPending || updateGoal.isPending || setGoalStatus.isPending || deleteGoal.isPending;

  const filteredGoals = useMemo(() => (goalsQuery.data ?? []).filter(goal => {
    const tab = statusTabs.find(item => item.value === statusFilter);
    return (tab?.status === null || goal.status === tab?.status) && (categoryFilter === "all" || goal.category === categoryFilter);
  }), [categoryFilter, goalsQuery.data, statusFilter]);
  const milestoneByGoal = useMemo(() => {
    const result = new Map<string, NonNullable<typeof milestones>>();
    for (const milestone of milestones ?? []) {
      const grouped = result.get(milestone.goalId) ?? [];
      grouped.push(milestone);
      result.set(milestone.goalId, grouped);
    }
    return result;
  }, [milestones]);
  const taskByGoal = useMemo(() => {
    const result = new Map<string, NonNullable<typeof tasks>>();
    for (const task of tasks ?? []) {
      if (task.goal_id) {
        const grouped = result.get(task.goal_id) ?? [];
        grouped.push(task);
        result.set(task.goal_id, grouped);
      }
    }
    return result;
  }, [tasks]);

  async function saveGoal(values: Parameters<Parameters<typeof GoalForm>[0]["onSave"]>[0]) {
    setFormError(null);
    if (editingGoal) {
      await updateGoal.mutateAsync({ id: editingGoal.id, ...values });
      setAnnouncement("Objetivo actualizado.");
    } else {
      await createGoal.mutateAsync(values);
      setAnnouncement("Objetivo creado.");
    }
    setEditingGoal(null);
    setFormOpen(false);
  }

  function openCreate() {
    setEditingGoal(null);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(goal: Goal) {
    setEditingGoal(goal);
    setFormError(null);
    setFormOpen(true);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const current = statusTabs.findIndex(tab => tab.value === statusFilter);
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = (current + direction + statusTabs.length) % statusTabs.length;
    setStatusFilter(statusTabs[next].value);
    tabRefs.current[next]?.focus();
  }

  const tablesUnavailable = (error: unknown) => typeof error === "object" && error !== null && "code" in error && ["database_not_ready", "PGRST205", "42P01"].includes(String(error.code));
  const goalsUnavailable = goalsQuery.isError && tablesUnavailable(goalsQuery.error);

  return <>
    <PageHeader title="Objetivos" description="Define lo que quieres lograr y sigue tu progreso." />
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">El progreso se calcula a partir de hitos o tareas vinculadas.</p>
        <Button type="button" onClick={openCreate}>Nuevo objetivo</Button>
      </div>
      {announcement && <p role="status" aria-live="polite" className="text-sm text-brand">{announcement}</p>}

      {formOpen && <GoalForm key={editingGoal?.id ?? "new"} initialGoal={editingGoal ?? undefined} today={today} pending={mutationPending} error={formError} onSave={saveGoal} onCancel={() => { setFormOpen(false); setEditingGoal(null); setFormError(null); }} />}

      <div className="grid gap-3 sm:flex sm:items-end sm:justify-between">
        <div className="grid gap-2">
          <p className="text-sm font-medium text-ink" id="goal-status-label">Estado</p>
          <div role="tablist" aria-labelledby="goal-status-label" onKeyDown={onTabKeyDown} className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
            {statusTabs.map((tab, index) => <button ref={element => { tabRefs.current[index] = element; }} key={tab.value} type="button" role="tab" aria-selected={statusFilter === tab.value} aria-controls="goal-list-panel" tabIndex={statusFilter === tab.value ? 0 : -1} onClick={() => setStatusFilter(tab.value)} className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 aria-selected:bg-surface aria-selected:font-medium aria-selected:text-ink motion-reduce:transition-none">{tab.label}</button>)}
          </div>
        </div>
        <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="goal-category-filter">Categoría
          <select id="goal-category-filter" value={categoryFilter} onChange={event => setCategoryFilter(event.currentTarget.value as GoalCategory | "all")} className="h-10 min-w-44 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            <option value="all">Todas</option>{GOAL_CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
      </div>

      {goalsUnavailable && <FormError>Los objetivos no están disponibles todavía.</FormError>}
      {goalsQuery.isError && !goalsUnavailable && <div className="grid gap-2 rounded-xl border border-line bg-surface p-4" role="alert"><FormError>{goalsQuery.error instanceof Error ? goalsQuery.error.message : "No se pudieron cargar los objetivos."}</FormError><Button type="button" variant="secondary" onClick={() => void goalsQuery.refetch()}>Reintentar objetivos</Button></div>}

      {goalsQuery.isPending ? <div className="grid gap-3" aria-label="Cargando objetivos" aria-busy="true"><div className="h-36 animate-pulse rounded-2xl bg-surface-2 motion-reduce:animate-none" /><div className="h-36 animate-pulse rounded-2xl bg-surface-2 motion-reduce:animate-none" /></div> : null}
      {!goalsQuery.isError && !goalsQuery.isPending && <div id="goal-list-panel" role="tabpanel" aria-label="Lista de objetivos" className="grid gap-3">
        {filteredGoals.length === 0 ? <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">{statusFilter === "activos" && categoryFilter === "all" ? "Aún no tienes objetivos activos. Crea el primero." : "No hay objetivos para estos filtros."}</p> : filteredGoals.map(goal => {
          const progress = getGoalProgress({ milestones: milestoneByGoal.get(goal.id) ?? [], tasks: taskByGoal.get(goal.id) ?? [] });
          const goalMilestones = milestoneByGoal.get(goal.id) ?? [];
          const progressUnavailable = milestonesQuery.isPending || milestonesQuery.isError || (goalMilestones.length === 0 && (tasksQuery.isPending || tasksQuery.isError));
          const reminder = goal.status === "active" ? getGoalReminder({ goal, today, progress }) : null;
          return <GoalCard key={goal.id} goal={goal} progress={progress} progressUnavailable={progressUnavailable} reminder={reminder} pending={mutationPending} actionError={deleteGoal.isError && deleteGoal.variables === goal.id ? deleteGoal.error.message : setGoalStatus.isError && setGoalStatus.variables?.id === goal.id ? setGoalStatus.error.message : null} onEdit={() => openEdit(goal)} onComplete={() => setGoalStatus.mutateAsync({ id: goal.id, action: "complete" }).then(() => { setAnnouncement("Objetivo marcado como completado."); })} onArchive={() => setGoalStatus.mutateAsync({ id: goal.id, action: "archive" }).then(() => { setAnnouncement("Objetivo archivado."); })} onReopen={() => setGoalStatus.mutateAsync({ id: goal.id, action: "reopen" }).then(() => { setAnnouncement("Objetivo reabierto."); })} onDelete={() => deleteGoal.mutateAsync(goal.id).then(() => { setAnnouncement("Objetivo eliminado."); })} renderDetail={() => <GoalDetail goal={goal} goals={goalsQuery.data ?? []} workspaceId={workspaceId} today={today} milestones={milestonesQuery.data} milestonesPending={milestonesQuery.isPending} milestonesError={milestonesQuery.error} retryMilestones={() => void milestonesQuery.refetch()} tasks={tasksQuery.data} tasksPending={tasksQuery.isPending} tasksError={tasksQuery.error} retryTasks={() => void tasksQuery.refetch()} />} />;
        })}
      </div>}
    </div>
  </>;
}
