import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button, FormError } from "@/components/ui";
import { GOAL_MILESTONE_TITLE_MAX } from "@/features/goals/constants";
import { updateMilestoneSchema } from "@/features/goals/schemas/goalSchemas";
import type { GoalMilestone } from "@/features/goals/types";

interface GoalMilestoneRowProps {
  milestone: GoalMilestone;
  index: number;
  total: number;
  today: string;
  readOnly: boolean;
  pending: boolean;
  onToggle: (id: string, done: boolean) => Promise<void>;
  onSave: (input: { id: string; title: string; dueDate: string | null }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMove: (id: string, direction: -1 | 1) => Promise<void>;
}

export function GoalMilestoneRow({ milestone, index, total, today, readOnly, pending, onToggle, onSave, onDelete, onMove }: GoalMilestoneRowProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState(milestone.title);
  const [dueDate, setDueDate] = useState(milestone.dueDate ?? "");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const overdue = !milestone.done && milestone.dueDate !== null && milestone.dueDate < today;

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);

  function beginEdit() {
    setTitle(milestone.title);
    setDueDate(milestone.dueDate ?? "");
    setFieldError(null);
    setActionError(null);
    setEditing(true);
    setConfirmDelete(false);
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || pending) return;
    const parsed = updateMilestoneSchema.safeParse({ id: milestone.id, title, dueDate: dueDate || null });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Revisa el título del hito.");
      return;
    }
    setFieldError(null);
    setActionError(null);
    inFlight.current = true;
    try {
      await onSave({ id: parsed.data.id, title: parsed.data.title!, dueDate: parsed.data.dueDate ?? null });
      setEditing(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "No se pudo guardar el hito.");
    } finally {
      inFlight.current = false;
    }
  }

  async function runAction(action: () => Promise<void>) {
    setActionError(null);
    try {
      await action();
      setConfirmDelete(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "No se pudo guardar el cambio del hito.");
    }
  }

  function handleEscape(event: KeyboardEvent<HTMLLIElement>) {
    if (event.key !== "Escape") return;
    if (editing || confirmDelete) {
      event.preventDefault();
      setEditing(false);
      setConfirmDelete(false);
      setFieldError(null);
      setActionError(null);
    }
  }

  return (
    <li className="grid gap-2 rounded-lg border border-line bg-canvas p-3" onKeyDown={handleEscape}>
      {editing ? <form className="grid gap-2" aria-label={`Editar hito: ${milestone.title}`} onSubmit={submitEdit}>
        <label className="grid gap-1 text-sm font-medium text-ink" htmlFor={`milestone-edit-title-${milestone.id}`}>Título
          <input ref={titleRef} id={`milestone-edit-title-${milestone.id}`} value={title} maxLength={GOAL_MILESTONE_TITLE_MAX} onChange={event => { setTitle(event.currentTarget.value); setFieldError(null); }} aria-invalid={Boolean(fieldError)} aria-describedby={fieldError ? `milestone-edit-error-${milestone.id}` : undefined} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-ink" htmlFor={`milestone-edit-due-${milestone.id}`}>Fecha del hito (opcional)
          <input id={`milestone-edit-due-${milestone.id}`} type="date" value={dueDate} onChange={event => setDueDate(event.currentTarget.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
        </label>
        {fieldError && <p id={`milestone-edit-error-${milestone.id}`} role="alert" className="text-sm text-danger">{fieldError}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>Guardar hito</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => setEditing(false)}>Cancelar</Button>
        </div>
      </form> : <div className="flex flex-wrap items-center gap-2">
        <input type="checkbox" checked={milestone.done} disabled={readOnly || pending} aria-label={`${milestone.done ? "Desmarcar" : "Marcar"} hito como hecho: ${milestone.title}`} onChange={() => void runAction(() => onToggle(milestone.id, !milestone.done))} className="size-4 accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50" />
        <span className={`min-w-0 flex-1 break-words text-sm ${milestone.done ? "text-muted line-through" : "text-ink"}`}>{milestone.title}</span>
        {milestone.dueDate && <span className="text-xs text-muted">Fecha: {milestone.dueDate}</span>}
        {overdue && <span className="rounded-full bg-warning/10 px-2 py-0.5 text-xs text-warning">Vencido</span>}
        {!readOnly && <div className="flex flex-wrap gap-1">
          <Button type="button" variant="secondary" disabled={pending || index === 0} aria-label={`Subir hito: ${milestone.title}`} onClick={() => void runAction(() => onMove(milestone.id, -1))}>Subir</Button>
          <Button type="button" variant="secondary" disabled={pending || index === total - 1} aria-label={`Bajar hito: ${milestone.title}`} onClick={() => void runAction(() => onMove(milestone.id, 1))}>Bajar</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={beginEdit}>Editar hito</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => { setConfirmDelete(true); setActionError(null); }}>Eliminar hito</Button>
        </div>}
      </div>}
      {confirmDelete && !readOnly && <div className="grid gap-2 rounded-lg border border-line p-3" role="group" aria-label={`Confirmar eliminación del hito ${milestone.title}`}>
        <p className="text-sm text-ink">¿Eliminar este hito?</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={pending} onClick={() => void runAction(() => onDelete(milestone.id))}>Confirmar eliminación del hito</Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmDelete(false)}>Cancelar</Button>
        </div>
      </div>}
      {actionError && <FormError>{actionError}</FormError>}
    </li>
  );
}
