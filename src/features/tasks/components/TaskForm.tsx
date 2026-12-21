import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button, FormError } from "@/components/ui";
import { TASK_PRIORITIES, TASK_PRIORITY_LABELS, TASK_STATUSES, TASK_STATUS_LABELS, TASK_DESCRIPTION_MAX, TASK_TITLE_MAX } from "@/features/tasks/constants";
import type { Task, TaskPriority, TaskStatus } from "@/features/tasks/types";
import {
  createTaskSchema,
  updateTaskSchema,
  type ParsedCreateTaskInput,
  type ParsedUpdateTaskInput,
} from "@/features/tasks/schemas/taskSchemas";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { AppError } from "@/lib/errors/AppError";
import { useGoals } from "@/features/goals/hooks/useGoals";

interface TaskFormCommon {
  onCancel: () => void;
}

type CreateTaskFormProps = TaskFormCommon & {
  mode: "create";
  workspaceId: string;
  initialStatus?: TaskStatus;
  initialValues?: { title?: string; description?: string };
  idPrefix?: string;
  submitLabel?: string;
  onSave: (input: ParsedCreateTaskInput) => Promise<unknown>;
};

type EditTaskFormProps = TaskFormCommon & {
  mode: "edit";
  task: Task;
  onSave: (input: ParsedUpdateTaskInput) => Promise<unknown>;
};

type TaskFormProps = CreateTaskFormProps | EditTaskFormProps;

export function TaskForm(props: TaskFormProps) {
  const idPrefix = props.mode === "create" ? props.idPrefix ?? "task" : `task-${props.task.id}`;
  const initialTitle = props.mode === "edit" ? props.task.title : props.initialValues?.title ?? "";
  const initialDescription = props.mode === "edit" ? props.task.description ?? "" : props.initialValues?.description ?? "";
  const initialPriority = props.mode === "edit" ? props.task.priority : "medium";
  const initialDueDate = props.mode === "edit" ? props.task.due_date ?? "" : "";
  const workspaceId = props.mode === "create" ? props.workspaceId : props.task.workspace_id;
  const goalsQuery = useGoals(workspaceId);
  const goalsAvailable = !goalsQuery.isPending && !goalsQuery.isError;
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [priority, setPriority] = useState<TaskPriority>(initialPriority);
  const [dueDate, setDueDate] = useState(initialDueDate);
  const [goalId, setGoalId] = useState<string | null>(props.mode === "edit" ? props.task.goal_id ?? null : null);
  const [status, setStatus] = useState<TaskStatus>(props.mode === "create" ? props.initialStatus ?? "todo" : "todo");
  const [error, setError] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const titleInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleInput.current?.focus();
  }, []);

  const createParsed = props.mode === "create"
    ? createTaskSchema.safeParse({ workspaceId: props.workspaceId, title, description, priority, dueDate: dueDate || null, status, ...(goalsAvailable ? { goalId } : {}) })
    : null;
  const updateParsed = props.mode === "edit"
    ? updateTaskSchema.safeParse({ id: props.task.id, title, description, priority, dueDate: dueDate || null, ...(goalsAvailable ? { goalId } : {}) })
    : null;
  const dirty = props.mode === "create"
    ? Boolean(title.trim())
    : title.trim() !== props.task.title
      || description.trim() !== (props.task.description ?? "")
      || priority !== props.task.priority
      || (dueDate || null) !== props.task.due_date
      || (goalsAvailable && goalId !== (props.task.goal_id ?? null));
  const valid = props.mode === "create" ? createParsed?.success === true : updateParsed?.success === true;
  const issues = props.mode === "create"
    ? createParsed && !createParsed.success ? createParsed.error.issues : []
    : updateParsed && !updateParsed.success ? updateParsed.error.issues : [];
  const fieldError = (field: string) => attempted
    ? issues.find(issue => issue.path[0] === field)?.message
    : undefined;

  async function save() {
    if (inFlight.current) return;
    setAttempted(true);
    if (!dirty) return;
    if (props.mode === "create" && !createParsed?.success) return;
    if (props.mode === "edit" && !updateParsed?.success) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      if (props.mode === "create" && createParsed?.success) await props.onSave(createParsed.data);
      if (props.mode === "edit" && updateParsed?.success) await props.onSave(updateParsed.data);
    } catch (cause) {
      setError(cause instanceof AppError ? cause.message : mapSupabaseError(cause).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save();
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!busy) props.onCancel();
    }
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void save();
    }
  }

  const controlClass = "w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";
  const saveLabel = busy
    ? "Guardando…"
    : props.mode === "create"
      ? props.submitLabel ?? "Guardar"
      : "Guardar";

  return (
    <form className="grid gap-4" noValidate onSubmit={submit}>
      <div className="grid gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={`${idPrefix}-title`} className="text-sm font-medium text-ink">Título</label>
          <span className="text-xs text-muted" aria-live="polite">{title.length}/{TASK_TITLE_MAX}</span>
        </div>
        <input
          ref={titleInput}
          id={`${idPrefix}-title`}
          name="title"
          value={title}
          maxLength={TASK_TITLE_MAX}
          onChange={event => setTitle(event.target.value)}
          onKeyDown={handleKeys}
          aria-invalid={Boolean(fieldError("title"))}
          aria-describedby={fieldError("title") ? `${idPrefix}-title-error` : undefined}
          className={controlClass}
        />
        {fieldError("title") && <p id={`${idPrefix}-title-error`} className="text-xs text-danger">{fieldError("title")}</p>}
      </div>

      <div className="grid gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={`${idPrefix}-description`} className="text-sm font-medium text-ink">Descripción</label>
          <span className="text-xs text-muted" aria-live="polite">{description.length}/{TASK_DESCRIPTION_MAX}</span>
        </div>
        <textarea
          id={`${idPrefix}-description`}
          name="description"
          rows={3}
          value={description}
          maxLength={TASK_DESCRIPTION_MAX}
          onChange={event => setDescription(event.target.value)}
          onKeyDown={handleKeys}
          aria-invalid={Boolean(fieldError("description"))}
          aria-describedby={fieldError("description") ? `${idPrefix}-description-error` : undefined}
          className={controlClass}
        />
        {fieldError("description") && <p id={`${idPrefix}-description-error`} className="text-xs text-danger">{fieldError("description")}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor={`${idPrefix}-priority`} className="text-sm font-medium text-ink">Prioridad</label>
          <select id={`${idPrefix}-priority`} value={priority} onChange={event => setPriority(event.target.value as TaskPriority)} onKeyDown={handleKeys} className={controlClass}>
            {TASK_PRIORITIES.map(value => <option key={value} value={value}>{TASK_PRIORITY_LABELS[value]}</option>)}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${idPrefix}-due-date`} className="text-sm font-medium text-ink">Fecha límite</label>
          <div className="flex gap-2">
            <input id={`${idPrefix}-due-date`} type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} onKeyDown={handleKeys} className={controlClass} />
            {dueDate && <Button type="button" variant="secondary" size="sm" onClick={() => setDueDate("")}>Quitar fecha</Button>}
          </div>
          {fieldError("dueDate") && <p className="text-xs text-danger">{fieldError("dueDate")}</p>}
        </div>
      </div>

      {goalsAvailable ? <div className="grid gap-1.5">
        <label htmlFor={`${idPrefix}-goal`} className="text-sm font-medium text-ink">Objetivo</label>
        <select id={`${idPrefix}-goal`} name="goalId" value={goalId ?? ""} onChange={event => setGoalId(event.target.value || null)} onKeyDown={handleKeys} className={controlClass}>
          <option value="">Sin objetivo</option>
          {(goalsQuery.data ?? []).filter(goal => goal.status === "active" || (props.mode === "edit" && goal.id === props.task.goal_id)).map(goal => <option key={goal.id} value={goal.id} disabled={goal.status !== "active"}>{goal.title}{goal.status !== "active" ? ` (${goal.status === "completed" ? "completado" : "archivado"})` : ""}</option>)}
          {props.mode === "edit" && props.task.goal_id && !(goalsQuery.data ?? []).some(goal => goal.id === props.task.goal_id) && <option value={props.task.goal_id} disabled>Objetivo no disponible</option>}
        </select>
      </div> : goalsQuery.isError && <p className="text-xs text-muted" role="status">{isGoalTableUnavailable(goalsQuery.error) ? "Los objetivos no están disponibles todavía." : "No se pudieron cargar los objetivos."} La tarea se guardará sin cambiar su objetivo.</p>}

      {props.mode === "create" && (
        <div className="grid gap-1.5">
          <label htmlFor={`${idPrefix}-status`} className="text-sm font-medium text-ink">Columna inicial</label>
          <select id={`${idPrefix}-status`} value={status} onChange={event => setStatus(event.target.value as TaskStatus)} onKeyDown={handleKeys} className={controlClass}>
            {TASK_STATUSES.map(value => <option key={value} value={value}>{TASK_STATUS_LABELS[value]}</option>)}
          </select>
        </div>
      )}

      {error && <div role="alert"><FormError>{error}</FormError></div>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={busy || !valid || !dirty}>{saveLabel}</Button>
        <Button type="button" variant="secondary" disabled={busy} onClick={props.onCancel}>Cancelar</Button>
        <span className="ml-auto text-xs text-muted">Ctrl/Cmd + Enter para guardar · Esc para cancelar</span>
      </div>
    </form>
  );
}

function isGoalTableUnavailable(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && ["database_not_ready", "PGRST205", "42P01"].includes(String(error.code));
}
