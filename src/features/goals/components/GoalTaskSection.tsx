import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button, FormError } from "@/components/ui";
import { useCreateTask } from "@/features/tasks/hooks/useCreateTask";
import { useMoveTask } from "@/features/tasks/hooks/useMoveTask";
import { useUpdateTask } from "@/features/tasks/hooks/useUpdateTask";
import { POSITION_STEP } from "@/features/tasks/lib/taskPosition";
import { planColumnMove } from "@/features/tasks/lib/taskDrop";
import { TASK_TITLE_MAX } from "@/features/tasks/constants";
import { createTaskSchema } from "@/features/tasks/schemas/taskSchemas";
import type { Task, TaskStatus } from "@/features/tasks/types";
import type { Goal } from "@/features/goals/types";

interface GoalTaskSectionProps {
  goal: Goal;
  goals: Goal[];
  workspaceId: string;
  today: string;
  tasks: Task[];
  readOnly: boolean;
  isLoading: boolean;
  error: unknown;
  unavailable: boolean;
  onRetry: () => void;
}

export function GoalTaskSection({ goal, goals, workspaceId, today, tasks, readOnly, isLoading, error, unavailable, onRetry }: GoalTaskSectionProps) {
  const createTask = useCreateTask(workspaceId);
  const updateTask = useUpdateTask(workspaceId);
  const moveTask = useMoveTask(workspaceId);
  const [linking, setLinking] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const linkedTasks = tasks.filter(task => task.goal_id === goal.id)
    .sort((first, second) => first.position - second.position || first.created_at.localeCompare(second.created_at) || first.id.localeCompare(second.id));
  const candidates = tasks.filter(task => task.status !== "done" && task.goal_id !== goal.id)
    .filter(task => task.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
    .sort((first, second) => first.title.localeCompare(second.title))
    .slice(0, 8);
  const selectedTask = tasks.find(task => task.id === selectedId);
  const previousGoal = selectedTask?.goal_id ? goals.find(item => item.id === selectedTask.goal_id) : undefined;
  const pending = createTask.isPending || updateTask.isPending || moveTask.isPending;
  const hasError = error !== null && error !== undefined;

  async function toggleTask(task: Task) {
    setActionError(null);
    const status: TaskStatus = task.status === "done" ? "todo" : "done";
    const targetIndex = tasks.filter(item => item.status === status).length;
    const moves = planColumnMove({ tasks, movingId: task.id, toStatus: status, targetIndex });
    try {
      for (const move of moves) await moveTask.mutateAsync(move);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "No se pudo actualizar la tarea.");
    }
  }

  async function setTaskGoal(taskId: string, goalId: string | null) {
    setActionError(null);
    try {
      await updateTask.mutateAsync({ id: taskId, goalId });
      setLinking(false);
      setSelectedId("");
      setSearch("");
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "No se pudo actualizar el vínculo de la tarea.");
    }
  }

  async function submitNewTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || inFlight.current || pending) return;
    const lastTodoPosition = tasks.filter(task => task.status === "todo").reduce((maximum, task) => Math.max(maximum, task.position), 0);
    const parsed = createTaskSchema.safeParse({
      workspaceId,
      title: newTitle,
      status: "todo",
      priority: "medium",
      position: lastTodoPosition + POSITION_STEP,
      goalId: goal.id,
    });
    if (!parsed.success) {
      setActionError(parsed.error.issues[0]?.message ?? "Revisa el título de la tarea.");
      return;
    }
    setActionError(null);
    inFlight.current = true;
    try {
      await createTask.mutateAsync(parsed.data);
      setNewTitle("");
      setCreating(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "No se pudo crear la tarea.");
    } finally {
      inFlight.current = false;
    }
  }

  function closeLinkerOnEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    setLinking(false);
    setSelectedId("");
    setSearch("");
  }

  function closeCreatorOnEscape(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    setCreating(false);
    setNewTitle("");
    setActionError(null);
  }

  return (
    <section className="grid gap-3" aria-labelledby={`goal-tasks-title-${goal.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`goal-tasks-title-${goal.id}`} className="text-sm font-semibold text-ink">Tareas vinculadas</h3>
        {!readOnly && !isLoading && !error && !unavailable && <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={pending} onClick={() => { setActionError(null); setLinking(value => !value); setCreating(false); }}>Vincular tarea existente</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => { setActionError(null); setCreating(value => !value); setLinking(false); }}>Crear tarea para este objetivo</Button>
        </div>}
      </div>

      {isLoading && <p className="text-sm text-muted" role="status" aria-busy="true">Cargando tareas vinculadas…</p>}
      {!isLoading && unavailable && <div className="grid gap-2"><FormError>Las tareas no están disponibles todavía.</FormError><Button type="button" variant="secondary" onClick={onRetry}>Reintentar tareas</Button></div>}
      {!isLoading && !unavailable && hasError && <div className="grid gap-2"><FormError>{error instanceof Error ? error.message : "No se pudieron cargar las tareas."}</FormError><Button type="button" variant="secondary" onClick={onRetry}>Reintentar tareas</Button></div>}

      {!isLoading && !hasError && !unavailable && linkedTasks.length === 0 && <p className="text-sm text-muted">Aún no hay tareas vinculadas.</p>}
      {!isLoading && !hasError && !unavailable && linkedTasks.length > 0 && <ul className="grid gap-2">
        {linkedTasks.map(task => {
          const overdue = task.status !== "done" && task.due_date !== null && task.due_date < today;
          return <li key={task.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2">
            <input type="checkbox" checked={task.status === "done"} disabled={readOnly || pending} aria-label={`${task.status === "done" ? "Reabrir" : "Completar"} tarea: ${task.title}`} onChange={() => void toggleTask(task)} className="size-4 accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50" />
            <span className={`min-w-0 flex-1 break-words text-sm ${task.status === "done" ? "text-muted line-through" : "text-ink"}`}>{task.title}</span>
            <span className="text-xs text-muted">{task.status === "todo" ? "Pendiente" : task.status === "in_progress" ? "En proceso" : "Completada"}</span>
            {task.due_date && <span className="text-xs text-muted">Límite: {task.due_date}</span>}
            {overdue && <span className="rounded-full bg-warning/10 px-2 py-0.5 text-xs text-warning">Vencida</span>}
            {!readOnly && <Button type="button" variant="secondary" disabled={pending} onClick={() => void setTaskGoal(task.id, null)}>Desvincular</Button>}
          </li>;
        })}
      </ul>}

      {linking && !readOnly && <div className="grid gap-2 rounded-xl border border-line bg-canvas p-3" onKeyDown={closeLinkerOnEscape}>
        <label className="grid gap-1 text-sm font-medium text-ink" htmlFor={`goal-task-search-${goal.id}`}>Buscar tarea
          <input id={`goal-task-search-${goal.id}`} type="search" value={search} onChange={event => { setSearch(event.currentTarget.value); setSelectedId(""); }} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-ink" htmlFor={`goal-task-select-${goal.id}`}>Tarea existente
          <select id={`goal-task-select-${goal.id}`} value={selectedId} onChange={event => setSelectedId(event.currentTarget.value)} size={Math.min(4, Math.max(2, candidates.length))} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            <option value="">Selecciona una tarea</option>
            {candidates.map(task => <option key={task.id} value={task.id}>{task.title}{task.goal_id ? ` (de ${goals.find(item => item.id === task.goal_id)?.title ?? "otro objetivo"})` : ""}</option>)}
          </select>
        </label>
        {candidates.length === 0 && <p className="text-xs text-muted">No hay tareas abiertas que coincidan.</p>}
        {selectedTask?.goal_id && <p className="text-xs text-warning" role="status">Se moverá desde {previousGoal?.title ?? "otro objetivo"}.</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={!selectedId || pending} onClick={() => void setTaskGoal(selectedId, goal.id)}>Vincular tarea</Button>
          <Button type="button" variant="secondary" onClick={() => { setLinking(false); setSelectedId(""); setSearch(""); }}>Cancelar</Button>
        </div>
      </div>}

      {creating && !readOnly && <form className="grid gap-2 rounded-xl border border-line bg-canvas p-3" aria-label="Crear tarea para este objetivo" onSubmit={submitNewTask} onKeyDown={closeCreatorOnEscape}>
        <label className="grid gap-1 text-sm font-medium text-ink" htmlFor={`goal-new-task-${goal.id}`}>Título de la tarea
          <input id={`goal-new-task-${goal.id}`} value={newTitle} maxLength={TASK_TITLE_MAX} onChange={event => setNewTitle(event.currentTarget.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>{pending ? "Creando…" : "Crear tarea"}</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => { setCreating(false); setNewTitle(""); }}>Cancelar</Button>
        </div>
      </form>}
      {actionError && <FormError>{actionError}</FormError>}
    </section>
  );
}
