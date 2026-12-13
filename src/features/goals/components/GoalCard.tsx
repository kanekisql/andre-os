import { useState, type ReactNode } from "react";
import { AlertTriangle, CalendarDays, CircleCheck, Flag, Pencil, RotateCcw, Archive, Trash2 } from "lucide-react";
import { Button, FormError } from "@/components/ui";
import type { GoalReminder, GoalProgress } from "@/features/goals/lib/goalProgress";
import type { Goal } from "@/features/goals/types";

interface GoalCardProps {
  goal: Goal;
  progress: GoalProgress;
  progressUnavailable: boolean;
  reminder: GoalReminder | null;
  pending: boolean;
  actionError: string | null;
  onEdit: () => void;
  onComplete: () => Promise<void>;
  onArchive: () => Promise<void>;
  onReopen: () => Promise<void>;
  onDelete: () => Promise<void>;
  renderDetail: () => ReactNode;
}

type Confirmation = "complete" | "delete" | null;

export function GoalCard({ goal, progress, progressUnavailable, reminder, pending, actionError, onEdit, onComplete, onArchive, onReopen, onDelete, renderDetail }: GoalCardProps) {
  const [confirmation, setConfirmation] = useState<Confirmation>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [detailExpanded, setDetailExpanded] = useState(false);

  async function run(action: () => Promise<void>) {
    setLocalError(null);
    try {
      await action();
      setConfirmation(null);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "No se pudo guardar el cambio.");
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && confirmation) {
      event.preventDefault();
      setConfirmation(null);
    }
  }

  const statusLabel = goal.status === "active" ? "Activo" : goal.status === "completed" ? "Completado" : "Archivado";
  const progressText = progress.source === "none"
    ? "Sin hitos ni tareas todavía"
    : `${progress.done} de ${progress.total} ${progress.source === "milestones" ? "hitos" : "tareas"}`;
  const reminderText = reminder?.type === "overdue"
    ? `Vencido hace ${Math.abs(reminder.daysRemaining ?? 0)} ${Math.abs(reminder.daysRemaining ?? 0) === 1 ? "día" : "días"}`
    : reminder?.type === "due_soon"
      ? (reminder.daysRemaining === 0 ? "Vence hoy" : `Vence en ${reminder.daysRemaining} ${reminder.daysRemaining === 1 ? "día" : "días"}`)
      : null;

  return (
    <article className="grid gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5" onKeyDown={handleKeyDown}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words text-lg font-semibold text-ink">{goal.title}</h2>
            <span className="rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand">{goal.category}</span>
            <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted">{statusLabel}</span>
          </div>
          {goal.description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{goal.description}</p>}
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <CalendarDays className="size-4 shrink-0" aria-hidden />
            <span>{goal.startDate}{goal.targetDate ? ` – ${goal.targetDate}` : " – Sin fecha objetivo"}</span>
          </p>
        </div>
        {reminderText && <p className="flex items-center gap-1.5 rounded-lg bg-warning/10 px-2.5 py-1.5 text-sm text-warning" role="status"><AlertTriangle className="size-4 shrink-0" aria-hidden />{reminderText}</p>}
      </div>

      <div className="grid gap-1.5">
        {progressUnavailable ? <p className="text-xs text-muted">Progreso no disponible.</p> : <>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={`Progreso de ${goal.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent}>
            <div className="h-full rounded-full bg-brand transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted"><Flag className="size-3.5" aria-hidden />{progressText} · {progress.percent}%</p>
        </>}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" aria-expanded={detailExpanded} aria-controls={`goal-detail-${goal.id}`} onClick={() => setDetailExpanded(value => !value)}>{detailExpanded ? "Ocultar detalle" : "Ver detalle"}</Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onEdit}><Pencil className="size-4" aria-hidden />Editar</Button>
        {goal.status === "active" && <>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmation("complete")}><CircleCheck className="size-4" aria-hidden />Marcar como completado</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => void run(onArchive)}><Archive className="size-4" aria-hidden />Archivar</Button>
        </>}
        {goal.status !== "active" && <Button type="button" variant="secondary" disabled={pending} onClick={() => void run(onReopen)}><RotateCcw className="size-4" aria-hidden />Reabrir</Button>}
        <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmation("delete")}><Trash2 className="size-4" aria-hidden />Eliminar</Button>
      </div>

      {confirmation && <div className="grid gap-2 rounded-xl border border-line bg-canvas p-3" role="group" aria-label={confirmation === "complete" ? "Confirmar finalización" : "Confirmar eliminación"}>
        <p className="text-sm text-ink">{confirmation === "complete" ? "¿Marcar este objetivo como completado? Esta acción es manual." : "¿Eliminar este objetivo? Los hitos se borrarán y las tareas vinculadas se desvincularán, pero no se borrarán."}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={pending} onClick={() => void run(confirmation === "complete" ? onComplete : onDelete)}>{confirmation === "complete" ? "Confirmar" : "Confirmar eliminación"}</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmation(null)}>Cancelar</Button>
        </div>
      </div>}
      {(actionError || localError) && <FormError>{actionError ?? localError ?? "No se pudo guardar el cambio."}</FormError>}
      <div id={`goal-detail-${goal.id}`} hidden={!detailExpanded}>{detailExpanded ? renderDetail() : null}</div>
    </article>
  );
}
