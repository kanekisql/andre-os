import { useEffect, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import { Pencil, Target, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { TASK_PRIORITY_LABELS, TASK_STATUSES, TASK_STATUS_LABELS } from "@/features/tasks/constants";
import { formatDueDate, getTodayISO } from "@/lib/date";
import { isTaskOverdue } from "@/features/tasks/lib/taskDates";
import { TASK_DRAG_DATA_TYPE } from "@/features/tasks/lib/taskDrop";
import type { Task, TaskStatus } from "@/features/tasks/types";
import type { Goal } from "@/features/goals/types";

interface TaskCardProps {
  task: Task;
  goal?: Goal;
  goalsLoading?: boolean;
  disableDrag?: boolean;
  timezone: string;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onMove: (status: TaskStatus) => void;
  isEditing?: boolean;
  isMoving?: boolean;
  onDragStartTask?: (taskId: string) => void;
  onDragEndTask?: () => void;
}

const priorityStyles = {
  low: "border-line bg-surface-2 text-muted",
  medium: "border-brand/30 bg-brand/10 text-brand",
  high: "border-danger/30 bg-danger/10 text-danger",
} as const;

export function TaskCard({
  task,
  goal,
  goalsLoading = false,
  disableDrag = false,
  timezone,
  onEdit,
  onDelete,
  onMove,
  isEditing = false,
  isMoving = false,
  onDragStartTask,
  onDragEndTask,
}: TaskCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const deleteInFlight = useRef(false);
  const today = getTodayISO(timezone);
  const due = task.due_date ? formatDueDate(task.due_date, today) : null;
  const overdue = isTaskOverdue(task, today);

  useEffect(() => {
    if (confirming) cancelButton.current?.focus();
  }, [confirming]);

  async function confirmDelete() {
    if (deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    try {
      await onDelete();
    } catch {
      // El tablero mantiene el error mientras la tarjeta se revierte en caché.
    } finally {
      deleteInFlight.current = false;
      setDeleting(false);
    }
  }

  function handleMove(value: string) {
    const status = TASK_STATUSES.find(candidate => candidate === value);
    if (status) onMove(status);
  }

  function startDrag(event: DragEvent<HTMLLIElement>) {
    if (isEditing || confirming || isMoving || disableDrag) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", task.id);
    event.dataTransfer.setData(TASK_DRAG_DATA_TYPE, task.id);
    setDragging(true);
    onDragStartTask?.(task.id);
  }

  function endDrag() {
    setDragging(false);
    onDragEndTask?.();
  }

  const completedTitle = task.completed_at
    ? `Completada: ${new Intl.DateTimeFormat("es-PE", { dateStyle: "full", timeZone: timezone }).format(new Date(task.completed_at))}`
    : undefined;

  return (
    <li
      data-task-card="true"
      data-task-id={task.id}
      draggable={!isEditing && !confirming && !isMoving && !disableDrag}
      onDragStart={startDrag}
      onDragEnd={endDrag}
      className={`rounded-xl border border-line bg-surface p-3 transition-colors hover:border-brand/40 focus-within:border-brand/50 sm:p-4 ${dragging || isMoving ? "opacity-60" : ""}`}
    >
      <article aria-label={task.title}>
        <div className="flex items-start gap-2">
          <h3 className={`min-w-0 flex-1 break-words text-sm font-medium ${task.status === "done" ? "text-muted line-through decoration-ink/30" : "text-ink"}`} title={completedTitle}>
            {task.title}
          </h3>
          <div className="flex shrink-0 gap-1">
            <Button size="md" variant="ghost" className="h-9 w-9 px-0" aria-label="Editar tarea" onClick={onEdit}>
              <Pencil size={16} aria-hidden="true" />
            </Button>
            <Button size="md" variant="ghost" className="h-9 w-9 px-0" aria-label="Eliminar tarea" onClick={() => setConfirming(true)}>
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>

        {task.description && <p className="mt-2 line-clamp-2 break-words whitespace-pre-wrap text-sm text-muted">{task.description}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${priorityStyles[task.priority]}`}>
            {TASK_PRIORITY_LABELS[task.priority]}
          </span>
          {due && (
            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs ${overdue ? "border-danger/30 bg-danger/10 text-danger" : "border-line bg-surface-2 text-muted"}`} title={due.title}>
              {due.label}
              {overdue && <span className="font-semibold">Atrasada</span>}
            </span>
          )}
          {completedTitle && <time className="text-xs text-muted" dateTime={task.completed_at ?? undefined} title={completedTitle}>Completada</time>}
          {task.goal_id && goalsLoading && <span aria-hidden="true" className="h-5 w-24 animate-pulse rounded-full bg-surface-2 motion-reduce:animate-none" />}
          {task.goal_id && goal && <Link to="/objetivos" title={goal.title} aria-label={`Objetivo: ${goal.title}`} className={`inline-flex max-w-44 items-center gap-1 truncate rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs text-muted hover:text-ink ${goal.status !== "active" ? "opacity-60" : ""}`}>
            <Target size={12} aria-hidden="true" className="shrink-0" />
            <span className="truncate">{goal.title}</span>
          </Link>}
          {task.source_inbox_item_id && (
            <Link className="rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs text-muted hover:text-ink" to="/bandeja">
              Desde la Bandeja
            </Link>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <label className="sr-only" htmlFor={`move-task-${task.id}`}>Mover tarea a</label>
          <select
            id={`move-task-${task.id}`}
            value=""
            disabled={isMoving}
            onChange={event => handleMove(event.target.value)}
            className="h-9 min-w-0 rounded-lg border border-line bg-canvas px-2 text-xs text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <option value="" disabled>Mover a…</option>
            {TASK_STATUSES.filter(status => status !== task.status).map(status => (
              <option key={status} value={status}>{TASK_STATUS_LABELS[status]}</option>
            ))}
          </select>
        </div>

        {confirming && (
          <div
            className="mt-3 grid gap-2 rounded-lg bg-surface-2 p-3 sm:flex sm:items-center sm:justify-between"
            onKeyDown={event => {
              if (event.key === "Escape") {
                event.preventDefault();
                setConfirming(false);
              }
            }}
          >
            <span className="text-sm text-ink">¿Eliminar esta tarea?</span>
            <div className="flex gap-2">
              <button
                ref={cancelButton}
                type="button"
                disabled={deleting}
                className="h-8 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50"
                onClick={() => setConfirming(false)}
              >
                Cancelar
              </button>
              <Button size="sm" variant="primary" disabled={deleting} onClick={() => void confirmDelete()}>
                Eliminar
              </Button>
            </div>
          </div>
        )}
      </article>
    </li>
  );
}
