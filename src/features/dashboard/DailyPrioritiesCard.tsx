import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Flag, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, Card, CardHeader } from "@/components/ui";
import { useAddPriority } from "@/features/priorities/hooks/useAddPriority";
import { usePriorities } from "@/features/priorities/hooks/usePriorities";
import { useRemovePriority } from "@/features/priorities/hooks/useRemovePriority";
import { useReorderPriorities } from "@/features/priorities/hooks/useReorderPriorities";
import { eligibleTasks } from "@/features/priorities/lib/priorityRules";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useMoveTask } from "@/features/tasks/hooks/useMoveTask";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import { isTaskOverdue } from "@/features/tasks/lib/taskDates";
import { planColumnMove } from "@/features/tasks/lib/taskDrop";
import type { DailyPriority } from "@/features/priorities/types";
import type { Task } from "@/features/tasks/types";
import { AppError } from "@/lib/errors/AppError";
import { getTodayISO } from "@/lib/date";

const SLOTS = [1, 2, 3] as const;
const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

function getToday(timezone: string | undefined): string {
  try {
    return getTodayISO(timezone || FALLBACK_TIMEZONE);
  } catch {
    return getTodayISO(FALLBACK_TIMEZONE);
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof AppError) {
    if (error.code === "priorities_full") return "Ya tienes tres prioridades para hoy.";
    if (error.code === "priority_conflict" || error.code === "conflict") return "Ese lugar ya fue ocupado. Actualiza e inténtalo de nuevo.";
    if (error.code === "priority_duplicate" || error.code === "duplicate") return "Esa tarea ya es una prioridad de hoy.";
    if (error.code === "priority_task_done" || error.code === "task_done") return "No se puede priorizar una tarea completada.";
    return error.message;
  }
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

function LoadingSlots() {
  return (
    <div className="grid gap-2" aria-label="Cargando prioridades de hoy" role="status">
      {SLOTS.map(slot => <div key={slot} className="h-14 animate-pulse rounded-xl border border-line bg-surface-2 motion-reduce:animate-none" />)}
    </div>
  );
}

function PriorityPicker({
  tasks,
  onChoose,
  onClose,
}: {
  tasks: Task[];
  onChoose: (task: Task) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const visibleTasks = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("es");
    return tasks.filter(task => task.title.toLocaleLowerCase("es").includes(normalizedSearch)).slice(0, 8);
  }, [search, tasks]);

  useEffect(() => { searchInput.current?.focus(); }, []);

  return (
    <div
      className="mt-2 grid gap-2 rounded-xl border border-line bg-surface-2 p-3"
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="priority-task-search">Buscar tareas</label>
        <input
          ref={searchInput}
          id="priority-task-search"
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Buscar tarea"
          className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        />
        <Button type="button" variant="ghost" size="sm" aria-label="Cerrar selector" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </Button>
      </div>
      {visibleTasks.length > 0 ? (
        <ul aria-label="Tareas disponibles" className="grid gap-1">
          {visibleTasks.map(task => (
            <li key={task.id}>
              <button
                type="button"
                className="w-full rounded-lg px-3 py-2 text-left text-sm text-ink transition-colors duration-150 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none"
                onClick={() => onChoose(task)}
              >
                {task.title}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="px-2 py-2 text-sm text-muted">No hay tareas que coincidan.</p>}
    </div>
  );
}

function PriorityRow({
  slot,
  priority,
  task,
  isOverdue,
  isMoving,
  canMoveUp,
  canMoveDown,
  onComplete,
  onRemove,
  onMove,
}: {
  slot: number;
  priority: DailyPriority | undefined;
  task: Task | undefined;
  isOverdue: boolean;
  isMoving: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onComplete: (task: Task) => void;
  onRemove: (priority: DailyPriority) => void;
  onMove: (priority: DailyPriority, direction: -1 | 1) => void;
}) {
  const completed = task?.status === "done";
  return (
    <div className={`rounded-xl border px-3 py-2.5 transition-colors duration-200 motion-reduce:transition-none ${priority ? "border-line bg-surface-2" : "border-dashed border-line"}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface text-xs font-semibold text-muted" aria-label={`Prioridad ${slot}`}>
          {slot}
        </span>
        {priority ? (
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`break-words text-sm font-medium transition-colors duration-200 motion-reduce:transition-none ${completed ? "text-muted line-through decoration-ink/30" : "text-ink"}`}>
                {task?.title ?? "Tarea no disponible"}
              </span>
              {isOverdue && <span className="rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-[11px] font-medium text-danger">Vencida</span>}
              {completed && <span className="text-xs text-muted">Completada</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {task && <label className="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-xs text-ink focus-within:ring-2 focus-within:ring-brand/40">
                <input
                  type="checkbox"
                  checked={Boolean(completed)}
                  disabled={Boolean(completed) || isMoving}
                  onChange={() => onComplete(task)}
                  className="size-4 accent-brand focus-visible:outline-none"
                  aria-label={`Completar ${task.title}`}
                />
                Completar
              </label>}
              <Button type="button" variant="ghost" size="sm" disabled={isMoving || !canMoveUp} aria-label={`Subir ${task?.title ?? "prioridad"}`} onClick={() => priority && onMove(priority, -1)}>
                <ChevronUp size={15} aria-hidden="true" />
                Subir
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled={isMoving || !canMoveDown} aria-label={`Bajar ${task?.title ?? "prioridad"}`} onClick={() => priority && onMove(priority, 1)}>
                <ChevronDown size={15} aria-hidden="true" />
                Bajar
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled={isMoving} aria-label={`Quitar ${task?.title ?? "prioridad"}`} onClick={() => priority && onRemove(priority)}>
                <X size={14} aria-hidden="true" />
                Quitar
              </Button>
            </div>
          </div>
        ) : (
          <span className="flex-1 pt-1 text-sm text-muted">Espacio disponible</span>
        )}
      </div>
    </div>
  );
}

export function DailyPrioritiesCard() {
  const profile = useProfile();
  const workspaceId = profile.data?.default_workspace_id ?? "";
  const today = getToday(profile.data?.timezone);
  const tasksQuery = useTasks(workspaceId);
  const prioritiesQuery = usePriorities(workspaceId, today, today);
  const add = useAddPriority(workspaceId);
  const remove = useRemovePriority(workspaceId);
  const reorder = useReorderPriorities(workspaceId);
  const move = useMoveTask(workspaceId);
  const [openSlot, setOpenSlot] = useState<number | null>(null);

  const dataError = profile.isError || (!profile.isPending && !workspaceId)
    || (Boolean(workspaceId) && (tasksQuery.isError || prioritiesQuery.isError));

  if (profile.isPending || (!dataError && Boolean(workspaceId) && (tasksQuery.isPending || prioritiesQuery.isPending))) {
    return <Card><CardHeader title="Prioridades de hoy" icon={Flag} /><LoadingSlots /></Card>;
  }

  const mutationError = add.error ?? remove.error ?? reorder.error ?? move.error;
  const priorities = prioritiesQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const todayPriorities = priorities.filter(priority => priority.date === today).sort((a, b) => a.slot - b.slot);
  const tasksById = new Map(tasks.map(task => [task.id, task]));
  const eligible = eligibleTasks(tasks, todayPriorities, today);
  const completedCount = todayPriorities.filter(priority => tasksById.get(priority.taskId)?.status === "done").length;
  const allCompleted = todayPriorities.length > 0 && completedCount === todayPriorities.length;

  function resetErrors() {
    add.reset();
    remove.reset();
    reorder.reset();
    move.reset();
  }

  async function chooseTask(task: Task, slot: number) {
    resetErrors();
    await add.mutateAsync({ workspaceId, taskId: task.id, date: today, slot });
    setOpenSlot(null);
  }

  async function completeTask(task: Task) {
    resetErrors();
    const tasksInDone = tasks.filter(current => current.status === "done").length;
    const moves = planColumnMove({ tasks, movingId: task.id, toStatus: "done", targetIndex: tasksInDone });
    for (const input of moves) await move.mutateAsync(input);
  }

  function changeOrder(priority: DailyPriority, direction: -1 | 1) {
    resetErrors();
    const index = todayPriorities.findIndex(current => current.id === priority.id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= todayPriorities.length) return;
    const orderedIds = todayPriorities.map(current => current.id);
    [orderedIds[index], orderedIds[nextIndex]] = [orderedIds[nextIndex]!, orderedIds[index]!];
    void reorder.mutateAsync({ workspaceId, date: today, orderedIds }).catch(() => undefined);
  }

  return (
    <Card role="region" aria-label="Prioridades de hoy">
      <CardHeader title="Prioridades de hoy" icon={Flag} />
      {dataError ? (
        <div className="grid gap-3" role="alert">
          <p className="text-sm text-muted">No se pudieron cargar las prioridades de hoy. La tabla daily_priorities puede no estar disponible todavía; el resto del Dashboard sigue funcionando.</p>
          <Button type="button" variant="secondary" onClick={() => { void profile.refetch(); void tasksQuery.refetch(); void prioritiesQuery.refetch(); }}>Reintentar</Button>
        </div>
      ) : (
        <>
          {mutationError && <p className="mb-3 text-sm text-danger" role="alert">{errorMessage(mutationError)}</p>}
          {allCompleted && <p className="mb-3 text-sm font-medium text-brand" role="status" aria-live="polite">{todayPriorities.length === 3 ? "¡Tres de tres! Día completado" : "¡Día completado!"}</p>}
          {eligible.length === 0 && todayPriorities.length === 0 && !allCompleted && (
            <p className="mb-3 text-sm text-muted">
              No tienes tareas pendientes. Crea una en <Link className="rounded underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" to="/tareas">Tareas</Link>.
            </p>
          )}
          <ol className="grid gap-2" aria-label="Prioridades ordenadas de hoy">
            {SLOTS.map(slot => {
              const priority = todayPriorities.find(item => item.slot === slot);
              const priorityIndex = priority ? todayPriorities.findIndex(item => item.id === priority.id) : -1;
              const task = priority ? tasksById.get(priority.taskId) : undefined;
              return (
                <li key={slot}>
                  <PriorityRow
                    slot={slot}
                    priority={priority}
                    task={task}
                    isOverdue={Boolean(task && isTaskOverdue(task, today))}
                    isMoving={move.isPending || remove.isPending || reorder.isPending}
                    canMoveUp={priorityIndex > 0}
                    canMoveDown={priorityIndex >= 0 && priorityIndex < todayPriorities.length - 1}
                    onComplete={taskToComplete => { void completeTask(taskToComplete).catch(() => undefined); }}
                    onRemove={item => { resetErrors(); void remove.mutateAsync(item.id).catch(() => undefined); }}
                    onMove={changeOrder}
                  />
                  {!priority && eligible.length > 0 && (
                    openSlot === slot ? (
                      <PriorityPicker
                        tasks={eligible}
                        onChoose={taskToAdd => { void chooseTask(taskToAdd, slot).catch(() => undefined); }}
                        onClose={() => setOpenSlot(null)}
                      />
                    ) : (
                      <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={() => { resetErrors(); setOpenSlot(slot); }}>
                        Elegir tarea
                      </Button>
                    )
                  )}
                </li>
              );
            })}
          </ol>
          <p className="sr-only" aria-live="polite">{completedCount} de {todayPriorities.length} prioridades completadas.</p>
          {todayPriorities.length === 3 && <span className="sr-only">Las tres prioridades están asignadas.</span>}
        </>
      )}
    </Card>
  );
}
