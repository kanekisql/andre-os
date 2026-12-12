import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button, FormError } from "@/components/ui";
import { GOAL_CATEGORIES, GOAL_DESCRIPTION_MAX, GOAL_TITLE_MAX, type GoalCategory } from "@/features/goals/constants";
import { createGoalSchema } from "@/features/goals/schemas/goalSchemas";
import type { Goal } from "@/features/goals/types";

type GoalField = "title" | "description" | "category" | "startDate" | "targetDate";
type FieldErrors = Partial<Record<GoalField, string>>;

interface GoalFormProps {
  initialGoal?: Goal;
  today: string;
  pending: boolean;
  error: string | null;
  onSave: (values: { title: string; description?: string | null; category?: GoalCategory; startDate?: string; targetDate?: string | null }) => Promise<void>;
  onCancel: () => void;
}

export function GoalForm({ initialGoal, today, pending, error, onSave, onCancel }: GoalFormProps) {
  const [title, setTitle] = useState(initialGoal?.title ?? "");
  const [description, setDescription] = useState(initialGoal?.description ?? "");
  const [category, setCategory] = useState<GoalCategory>(initialGoal?.category ?? "Otro");
  const [startDate, setStartDate] = useState(initialGoal?.startDate ?? today);
  const [targetDate, setTargetDate] = useState(initialGoal?.targetDate ?? "");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const categoryRef = useRef<HTMLSelectElement>(null);
  const startDateRef = useRef<HTMLInputElement>(null);
  const targetDateRef = useRef<HTMLInputElement>(null);
  const editing = Boolean(initialGoal);

  useEffect(() => { titleRef.current?.focus(); }, []);

  function focusError(errors: FieldErrors) {
    const first = fieldOrder.find(field => errors[field]);
    if (first === "title") titleRef.current?.focus();
    else if (first === "description") descriptionRef.current?.focus();
    else if (first === "category") categoryRef.current?.focus();
    else if (first === "startDate") startDateRef.current?.focus();
    else if (first === "targetDate") targetDateRef.current?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || pending) return;
    const parsed = createGoalSchema.safeParse({
      workspaceId: "00000000-0000-4000-8000-000000000000",
      title,
      description,
      category,
      startDate,
      targetDate: targetDate || null,
    });
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && fieldOrder.includes(field as GoalField) && !errors[field as GoalField]) errors[field as GoalField] = issue.message;
      }
      setFieldErrors(errors);
      focusError(errors);
      return;
    }
    setFieldErrors({});
    setLocalError(null);
    inFlight.current = true;
    void onSave({
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      startDate: parsed.data.startDate,
      targetDate: parsed.data.targetDate,
    }).catch(cause => setLocalError(cause instanceof Error ? cause.message : "No se pudo guardar el objetivo."))
      .finally(() => { inFlight.current = false; });
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <form className="grid gap-3 rounded-xl border border-line bg-surface p-4" aria-label={editing ? "Editar objetivo" : "Nuevo objetivo"} onSubmit={submit} onKeyDown={onKeyDown}>
      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="goal-title">Título
        <input ref={titleRef} id="goal-title" value={title} maxLength={GOAL_TITLE_MAX} onChange={event => setTitle(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.title)} aria-describedby={["goal-title-count", fieldErrors.title ? "goal-title-error" : ""].filter(Boolean).join(" ")} className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
      </label>
      <div className="text-right text-xs text-muted" id="goal-title-count">{title.length}/{GOAL_TITLE_MAX}</div>
      {fieldErrors.title && <p id="goal-title-error" className="text-sm text-danger" role="alert">{fieldErrors.title}</p>}

      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="goal-description">Descripción (opcional)
        <textarea ref={descriptionRef} id="goal-description" value={description} maxLength={GOAL_DESCRIPTION_MAX} rows={3} onChange={event => setDescription(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.description)} aria-describedby={["goal-description-count", fieldErrors.description ? "goal-description-error" : ""].filter(Boolean).join(" ")} className="rounded-xl border border-line bg-canvas p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
      </label>
      <div className="text-right text-xs text-muted" id="goal-description-count">{description.length}/{GOAL_DESCRIPTION_MAX}</div>
      {fieldErrors.description && <p id="goal-description-error" className="text-sm text-danger" role="alert">{fieldErrors.description}</p>}

      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="goal-category">Categoría
        <select ref={categoryRef} id="goal-category" value={category} onChange={event => setCategory(event.currentTarget.value as GoalCategory)} aria-invalid={Boolean(fieldErrors.category)} aria-describedby={fieldErrors.category ? "goal-category-error" : undefined} className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          {GOAL_CATEGORIES.map(option => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
      {fieldErrors.category && <p id="goal-category-error" className="text-sm text-danger" role="alert">{fieldErrors.category}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="goal-start-date">Fecha de inicio
          <input ref={startDateRef} id="goal-start-date" type="date" value={startDate} onChange={event => setStartDate(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.startDate)} aria-describedby={fieldErrors.startDate ? "goal-start-date-error" : undefined} className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="goal-target-date">Fecha objetivo (opcional)
          <input ref={targetDateRef} id="goal-target-date" type="date" value={targetDate} onChange={event => setTargetDate(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.targetDate)} aria-describedby={fieldErrors.targetDate ? "goal-target-date-error" : undefined} className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
        </label>
      </div>
      {fieldErrors.startDate && <p id="goal-start-date-error" className="text-sm text-danger" role="alert">{fieldErrors.startDate}</p>}
      {fieldErrors.targetDate && <p id="goal-target-date-error" className="text-sm text-danger" role="alert">{fieldErrors.targetDate}</p>}
      {(error || localError) && <FormError>{error ?? localError ?? "No se pudo guardar el objetivo."}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : editing ? "Guardar cambios" : "Crear objetivo"}</Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}

const fieldOrder: GoalField[] = ["title", "description", "category", "startDate", "targetDate"];
