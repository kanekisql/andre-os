import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button, FormError } from "@/components/ui";
import { GOAL_MILESTONE_TITLE_MAX } from "@/features/goals/constants";
import { createMilestoneSchema } from "@/features/goals/schemas/goalSchemas";

interface GoalMilestoneFormProps {
  goalId: string;
  workspaceId: string;
  position: number;
  pending: boolean;
  onSave: (input: { goalId: string; title: string; dueDate: string | null; position: number }) => Promise<void>;
  onCancel: () => void;
}

export function GoalMilestoneForm({ goalId, workspaceId, position, pending, onSave, onCancel }: GoalMilestoneFormProps) {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || pending) return;
    const parsed = createMilestoneSchema.safeParse({ workspaceId, goalId, title, dueDate: dueDate || null, position });
    if (!parsed.success) {
      const issue = parsed.error.issues.find(item => item.path[0] === "title");
      setTitleError(issue?.message ?? null);
      setError(issue ? null : parsed.error.issues[0]?.message ?? "Revisa los datos del hito.");
      return;
    }
    setTitleError(null);
    setError(null);
    inFlight.current = true;
    try {
      await onSave({ goalId: parsed.data.goalId, title: parsed.data.title, dueDate: parsed.data.dueDate ?? null, position: parsed.data.position });
      setTitle("");
      setDueDate("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el hito.");
    } finally {
      inFlight.current = false;
    }
  }

  function cancelOnEscape(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onCancel();
  }

  return (
    <form className="grid gap-2 rounded-xl border border-line bg-canvas p-3" aria-label="Añadir hito" onSubmit={submit} onKeyDown={cancelOnEscape}>
      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor={`milestone-title-${goalId}`}>Título del hito
        <input id={`milestone-title-${goalId}`} value={title} maxLength={GOAL_MILESTONE_TITLE_MAX} onChange={event => { setTitle(event.currentTarget.value); setTitleError(null); }} aria-invalid={Boolean(titleError)} aria-describedby={titleError ? `milestone-title-error-${goalId}` : `milestone-title-count-${goalId}`} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
      </label>
      <div id={`milestone-title-count-${goalId}`} className="text-right text-xs text-muted">{title.length}/{GOAL_MILESTONE_TITLE_MAX}</div>
      {titleError && <p id={`milestone-title-error-${goalId}`} role="alert" className="text-sm text-danger">{titleError}</p>}
      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor={`milestone-due-${goalId}`}>Fecha del hito (opcional)
        <input id={`milestone-due-${goalId}`} type="date" value={dueDate} onChange={event => setDueDate(event.currentTarget.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
      </label>
      {error && <FormError>{error}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Añadir hito"}</Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}
