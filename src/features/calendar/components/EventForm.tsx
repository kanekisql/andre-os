import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button, FormError } from "@/components/ui";
import { CALENDAR_EVENT_DESCRIPTION_MAX, CALENDAR_EVENT_TITLE_MAX } from "@/features/calendar/constants";
import { normalizeTime } from "@/features/calendar/lib/calendarGrid";
import { createEventFieldsSchema, type CreateEventFields } from "@/features/calendar/schemas/eventSchemas";
import type { CalendarEvent } from "@/features/calendar/types";

type EventField = "title" | "eventDate" | "startTime" | "endTime" | "description";
type FieldErrors = Partial<Record<EventField, string>>;

interface EventFormProps {
  initialDate: string;
  initialEvent?: CalendarEvent;
  pending: boolean;
  error: string | null;
  onSave: (values: CreateEventFields) => Promise<void>;
  onCancel: () => void;
}

export function EventForm({ initialDate, initialEvent, pending, error, onSave, onCancel }: EventFormProps) {
  const [title, setTitle] = useState(initialEvent?.title ?? "");
  const [eventDate, setEventDate] = useState(initialEvent?.eventDate ?? initialDate);
  const [allDay, setAllDay] = useState(!initialEvent?.startTime && !initialEvent?.endTime);
  const [startTime, setStartTime] = useState(normalizeTime(initialEvent?.startTime) ?? "09:00");
  const [endTime, setEndTime] = useState(normalizeTime(initialEvent?.endTime) ?? "10:00");
  const [description, setDescription] = useState(initialEvent?.description ?? "");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const inFlight = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const isEditing = Boolean(initialEvent);

  useEffect(() => { titleRef.current?.focus(); }, []);

  function focusFirstError(errors: FieldErrors) {
    const first = (Object.keys(errors) as EventField[]).sort((a, b) => fieldOrder.indexOf(a) - fieldOrder.indexOf(b))[0];
    if (first === "title") titleRef.current?.focus();
    else if (first === "eventDate") dateRef.current?.focus();
    else if (first === "startTime") startRef.current?.focus();
    else if (first === "endTime") endRef.current?.focus();
    else if (first === "description") descriptionRef.current?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || pending) return;
    const parsed = createEventFieldsSchema.safeParse({
      title,
      eventDate,
      startTime: allDay ? null : startTime || null,
      endTime: allDay ? null : endTime || null,
      description,
    });
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (isEventField(field) && errors[field] === undefined) errors[field] = issue.message;
      }
      setFieldErrors(errors);
      focusFirstError(errors);
      return;
    }
    setFieldErrors({});
    inFlight.current = true;
    void onSave(parsed.data).catch(() => undefined).finally(() => { inFlight.current = false; });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onCancel();
  }

  function setTimeMode(checked: boolean) {
    setAllDay(checked);
    setFieldErrors({});
    if (checked) {
      setStartTime("");
      setEndTime("");
    } else {
      setStartTime("09:00");
      setEndTime("10:00");
    }
  }

  return (
    <form className="grid gap-3 rounded-xl border border-line bg-surface p-4" aria-label={isEditing ? "Editar evento" : "Nuevo evento"} onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="calendar-event-title">
        Título
        <input ref={titleRef} id="calendar-event-title" value={title} maxLength={CALENDAR_EVENT_TITLE_MAX} onChange={event => setTitle(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.title)} aria-describedby={["calendar-event-title-count", fieldErrors.title ? "calendar-event-title-error" : ""].filter(Boolean).join(" ")} className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
      </label>
      <div className="flex items-center justify-between text-xs text-muted">
        <span id="calendar-event-title-count">{title.length}/{CALENDAR_EVENT_TITLE_MAX}</span>
        <span>{isEditing ? "Editar evento" : "Crear evento"}</span>
      </div>
      {fieldErrors.title && <p id="calendar-event-title-error" className="text-sm text-danger" role="alert">{fieldErrors.title}</p>}

      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="calendar-event-date">
        Fecha
        <input ref={dateRef} id="calendar-event-date" type="date" value={eventDate} onChange={event => setEventDate(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.eventDate)} aria-describedby={fieldErrors.eventDate ? "calendar-event-date-error" : undefined} className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
      </label>
      {fieldErrors.eventDate && <p id="calendar-event-date-error" className="text-sm text-danger" role="alert">{fieldErrors.eventDate}</p>}

      <label className="flex min-h-9 items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={allDay} onChange={event => setTimeMode(event.currentTarget.checked)} className="size-4 accent-brand" />
        Todo el día
      </label>
      {!allDay && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="calendar-event-start">
            Hora de inicio
            <input ref={startRef} id="calendar-event-start" type="time" value={startTime} onChange={event => setStartTime(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.startTime)} aria-describedby={fieldErrors.startTime ? "calendar-event-start-error" : undefined} className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
          </label>
          <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="calendar-event-end">
            Hora de fin
            <input ref={endRef} id="calendar-event-end" type="time" value={endTime} onChange={event => setEndTime(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.endTime)} aria-describedby={fieldErrors.endTime ? "calendar-event-end-error" : undefined} className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
          </label>
          {fieldErrors.startTime && <p id="calendar-event-start-error" className="text-sm text-danger" role="alert">{fieldErrors.startTime}</p>}
          {fieldErrors.endTime && <p id="calendar-event-end-error" className="text-sm text-danger sm:col-span-2" role="alert">{fieldErrors.endTime}</p>}
        </div>
      )}

      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="calendar-event-description">
        Descripción (opcional)
        <textarea ref={descriptionRef} id="calendar-event-description" rows={3} maxLength={CALENDAR_EVENT_DESCRIPTION_MAX} value={description} onChange={event => setDescription(event.currentTarget.value)} aria-invalid={Boolean(fieldErrors.description)} aria-describedby={fieldErrors.description ? "calendar-event-description-error" : undefined} className="rounded-xl border border-line bg-canvas p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
      </label>
      <p className="text-right text-xs text-muted">{description.length}/{CALENDAR_EVENT_DESCRIPTION_MAX}</p>
      {fieldErrors.description && <p id="calendar-event-description-error" className="text-sm text-danger" role="alert">{fieldErrors.description}</p>}
      {error && <FormError>{error}</FormError>}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || inFlight.current}>{pending ? "Guardando…" : isEditing ? "Guardar cambios" : "Crear evento"}</Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}

const fieldOrder: EventField[] = ["title", "eventDate", "startTime", "endTime", "description"];

function isEventField(value: PropertyKey | undefined): value is EventField {
  return typeof value === "string" && fieldOrder.includes(value as EventField);
}
