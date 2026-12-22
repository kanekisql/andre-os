import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, FormError, Spinner } from "@/components/ui";
import { DayView } from "@/features/calendar/components/DayView";
import { EventForm } from "@/features/calendar/components/EventForm";
import { MonthView } from "@/features/calendar/components/MonthView";
import { OverdueTasksPanel } from "@/features/calendar/components/OverdueTasksPanel";
import { WeekView } from "@/features/calendar/components/WeekView";
import type { CalendarEventRowActions } from "@/features/calendar/components/CalendarItemRow";
import { useCreateEvent } from "@/features/calendar/hooks/useCreateEvent";
import { useDeleteEvent } from "@/features/calendar/hooks/useDeleteEvent";
import { useEvents } from "@/features/calendar/hooks/useEvents";
import { useUpdateEvent } from "@/features/calendar/hooks/useUpdateEvent";
import { dayTitle, goToday, groupItemsByDate, monthGrid, shiftAnchor, visibleRange, viewTitle, type CalendarItem, type CalendarView } from "@/features/calendar/lib/calendarGrid";
import { weekDates } from "@/features/gamification/lib/localDates";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useCreateTask } from "@/features/tasks/hooks/useCreateTask";
import { useMoveTask } from "@/features/tasks/hooks/useMoveTask";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import { useUpdateTask } from "@/features/tasks/hooks/useUpdateTask";
import { planColumnMove } from "@/features/tasks/lib/taskDrop";
import { POSITION_STEP } from "@/features/tasks/lib/taskPosition";
import { createTaskSchema, isRealDate, updateTaskSchema } from "@/features/tasks/schemas/taskSchemas";
import type { Task, TaskStatus } from "@/features/tasks/types";
import { addDays, weekStart } from "@/features/gamification/lib/localDates";
import { getTodayISO } from "@/lib/date";
import type { CalendarEvent } from "@/features/calendar/types";
import type { CreateEventFields } from "@/features/calendar/schemas/eventSchemas";

const views: Array<{ value: CalendarView; label: string }> = [
  { value: "mes", label: "Mes" }, { value: "semana", label: "Semana" }, { value: "dia", label: "Día" },
];

function parseView(value: string | null): CalendarView | null {
  return value === "mes" || value === "semana" || value === "dia" ? value : null;
}

function CalendarSkeleton() {
  return (
    <div role="status" aria-label="Cargando calendario" className="grid gap-3">
      <span className="sr-only">Cargando calendario…</span>
      <div className="h-10 animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />
      <div className="h-80 animate-pulse rounded-card border border-line bg-surface motion-reduce:animate-none" />
    </div>
  );
}

export function CalendarPage() {
  const [taskActionError, setTaskActionError] = useState<string | null>(null);
  const [createTaskError, setCreateTaskError] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [eventFormError, setEventFormError] = useState<string | null>(null);
  const [eventUnavailableNotice, setEventUnavailableNotice] = useState(false);
  const [eventStatus, setEventStatus] = useState("");
  const [confirmingEventDeleteId, setConfirmingEventDeleteId] = useState<string | null>(null);
  const [pendingDeleteEventId, setPendingDeleteEventId] = useState<string | null>(null);
  const [eventDeleteError, setEventDeleteError] = useState<{ id: string; message: string } | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const profile = useProfile();
  const timezone = profile.data?.timezone ?? "UTC";
  const today = getTodayISO(timezone);
  const parsedView = parseView(searchParams.get("vista"));
  const parsedDate = searchParams.get("fecha");
  const validUrl = parsedView !== null && parsedDate !== null && isRealDate(parsedDate);
  const view: CalendarView = validUrl ? parsedView : "mes";
  const anchor = validUrl ? parsedDate : today;

  useEffect(() => {
    if (searchParams.get("vista") === view && searchParams.get("fecha") === anchor) return;
    setSearchParams({ vista: view, fecha: anchor }, { replace: true });
  }, [anchor, searchParams, setSearchParams, view]);

  const workspaceId = profile.data?.default_workspace_id ?? "";
  const createTask = useCreateTask(workspaceId);
  const updateTask = useUpdateTask(workspaceId);
  const moveTask = useMoveTask(workspaceId);
  const createEvent = useCreateEvent(workspaceId);
  const updateEvent = useUpdateEvent(workspaceId);
  const deleteEvent = useDeleteEvent(workspaceId);
  const range = visibleRange(view, anchor);
  const tasksQuery = useTasks(workspaceId);
  const eventsQuery = useEvents(workspaceId, range.from, range.to);
  const allTasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const tasks = useMemo(() => allTasks.filter(task => task.due_date !== null && task.due_date >= range.from && task.due_date <= range.to), [allTasks, range.from, range.to]);
  const itemsByDate = useMemo(() => groupItemsByDate(tasks, eventsQuery.data ?? [], today), [tasks, eventsQuery.data, today]);
  const overdueTasks = allTasks.filter(task => task.status !== "done" && task.due_date !== null && task.due_date < today);
  const showOverdue = (view === "dia" && anchor === today) || (view === "semana" && weekDates(anchor).includes(today));

  const setLocation = (nextView: CalendarView, nextAnchor: string) => {
    setSearchParams({ vista: nextView, fecha: nextAnchor });
  };
  const retryTasks = () => { void queryClient.invalidateQueries({ queryKey: ["tasks", workspaceId] }); };
  const retryEvents = () => {
    setEventUnavailableNotice(false);
    void queryClient.invalidateQueries({ queryKey: ["events", workspaceId] });
  };

  function resetTaskError() {
    setTaskActionError(null);
    setCreateTaskError(null);
    moveTask.reset();
    updateTask.reset();
    createTask.reset();
  }

  async function moveTaskStatus(task: Task, status: TaskStatus) {
    const currentTasks = queryClient.getQueryData<Task[]>(["tasks", workspaceId]) ?? allTasks;
    const targetIndex = currentTasks.filter(current => current.status === status).length;
    const moves = planColumnMove({ tasks: currentTasks, movingId: task.id, toStatus: status, targetIndex });
    for (const input of moves) await moveTask.mutateAsync(input);
  }

  async function toggleCalendarTask(id: string) {
    resetTaskError();
    const task = (queryClient.getQueryData<Task[]>(["tasks", workspaceId]) ?? allTasks).find(current => current.id === id);
    if (!task) return;
    setBusyTaskId(id);
    try {
      await moveTaskStatus(task, task.status === "done" ? "todo" : "done");
    } catch (error) {
      setTaskActionError(error instanceof Error ? error.message : "No se pudo actualizar la tarea.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function updateTaskDate(id: string, date: string) {
    resetTaskError();
    const parsed = updateTaskSchema.safeParse({ id, dueDate: date });
    if (!parsed.success) {
      setTaskActionError(parsed.error.issues[0]?.message ?? "Ingresa una fecha válida.");
      return;
    }
    setBusyTaskId(id);
    try {
      await updateTask.mutateAsync(parsed.data);
    } catch (error) {
      setTaskActionError(error instanceof Error ? error.message : "No se pudo reprogramar la tarea.");
    } finally {
      setBusyTaskId(null);
    }
  }

  function rescheduleCalendarTask(item: CalendarItem, date: string, mode: "manual" | "tomorrow" | "nextMonday") {
    const dateBase = item.date < today ? today : item.date;
    const nextDate = mode === "tomorrow" ? addDays(dateBase, 1)
      : mode === "nextMonday" ? addDays(weekStart(dateBase), 7)
        : date;
    void updateTaskDate(item.id, nextDate);
  }

  async function createCalendarTask(title: string) {
    resetTaskError();
    const lastPosition = allTasks.filter(task => task.status === "todo").reduce((max, task) => Math.max(max, task.position), 0);
    const parsed = createTaskSchema.safeParse({ workspaceId, title, status: "todo", priority: "medium", dueDate: anchor, position: lastPosition + POSITION_STEP });
    if (!parsed.success) {
      setCreateTaskError(parsed.error.issues[0]?.message ?? "No se pudo validar la tarea.");
      throw new Error("Validación de tarea fallida.");
    }
    try {
      await createTask.mutateAsync(parsed.data);
    } catch (error) {
      setCreateTaskError(error instanceof Error ? error.message : "No se pudo crear la tarea.");
      throw error;
    }
  }

  function markOverdueToday(task: Task) {
    void updateTaskDate(task.id, today);
  }

  function openNewEvent() {
    setEventStatus("");
    setEventFormError(null);
    setEventUnavailableNotice(false);
    setConfirmingEventDeleteId(null);
    if (eventsQuery.isError) {
      setEventUnavailableNotice(true);
      setEventFormOpen(false);
      return;
    }
    setEditingEvent(null);
    setEventFormOpen(true);
  }

  function openEditEvent(item: CalendarItem) {
    if (item.kind !== "event") return;
    const event = eventsQuery.data?.find(current => current.id === item.id);
    if (!event) return;
    setEventStatus("");
    setEventFormError(null);
    setEventUnavailableNotice(false);
    setConfirmingEventDeleteId(null);
    setEditingEvent(event);
    setEventFormOpen(true);
  }

  async function saveCalendarEvent(values: CreateEventFields) {
    setEventFormError(null);
    setEventStatus("");
    try {
      if (editingEvent) await updateEvent.mutateAsync({ id: editingEvent.id, ...values });
      else await createEvent.mutateAsync(values);
      setEventFormOpen(false);
      setEditingEvent(null);
      setEventStatus(editingEvent ? "Evento actualizado." : "Evento creado.");
    } catch (error) {
      setEventFormError(error instanceof Error ? error.message : "No se pudo guardar el evento.");
      throw error;
    }
  }

  async function confirmDeleteEvent(item: CalendarItem) {
    if (item.kind !== "event") return;
    setEventDeleteError(null);
    setEventStatus("");
    setPendingDeleteEventId(item.id);
    try {
      await deleteEvent.mutateAsync(item.id);
      setConfirmingEventDeleteId(null);
      setEventStatus("Evento eliminado.");
    } catch (error) {
      setEventDeleteError({ id: item.id, message: error instanceof Error ? error.message : "No se pudo eliminar el evento." });
    } finally {
      setPendingDeleteEventId(null);
    }
  }

  const eventActions: CalendarEventRowActions = {
    disabled: eventsQuery.isPending,
    confirmingId: confirmingEventDeleteId,
    pendingDeleteId: pendingDeleteEventId,
    deleteError: eventDeleteError,
    onEdit: openEditEvent,
    onRequestDelete: item => {
      if (item.kind !== "event") return;
      setEventFormOpen(false);
      setEventDeleteError(null);
      setConfirmingEventDeleteId(item.id);
    },
    onConfirmDelete: item => { void confirmDeleteEvent(item); },
    onCancelDelete: () => setConfirmingEventDeleteId(null),
  };

  if (profile.isPending) return <Spinner label="Cargando tu perfil" />;
  if (profile.isError || !workspaceId) {
    return (
      <div className="grid gap-3">
        <FormError>{profile.error instanceof Error ? profile.error.message : "Tu perfil aún no está listo"}</FormError>
        <Button variant="secondary" onClick={() => void profile.refetch()}>Reintentar</Button>
      </div>
    );
  }

  const move = (direction: -1 | 1) => setLocation(view, shiftAnchor(view, anchor, direction));
  const selectDate = (date: string) => setLocation("dia", date);
  const onViewKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const buttons = Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("[role='radio']") ?? []);
    const current = buttons.indexOf(event.currentTarget);
    const step = event.key === "ArrowRight" ? 1 : -1;
    buttons[(current + step + buttons.length) % buttons.length]?.click();
    buttons[(current + step + buttons.length) % buttons.length]?.focus();
  };

  if (tasksQuery.isPending && eventsQuery.isPending) return <CalendarSkeleton />;

  return (
    <div className="grid gap-4">
      <PageHeader
        title={viewTitle(view, anchor)}
        description="Calendario de tareas y eventos."
        actions={(
          <div className="flex flex-wrap items-center gap-1">
            <Button variant="secondary" size="sm" disabled={eventsQuery.isPending || createEvent.isPending || updateEvent.isPending} onClick={openNewEvent}><CalendarPlus className="size-4" aria-hidden="true" />Nuevo evento</Button>
            <div className="flex items-center gap-1" aria-label="Navegación de fechas">
              <Button variant="ghost" size="sm" aria-label="Anterior" onClick={() => move(-1)}><ChevronLeft className="size-4" aria-hidden="true" /><span className="sr-only">Anterior</span></Button>
              <Button variant="secondary" size="sm" onClick={() => setLocation(view, goToday(today))}>Hoy</Button>
              <Button variant="ghost" size="sm" aria-label="Siguiente" onClick={() => move(1)}><ChevronRight className="size-4" aria-hidden="true" /><span className="sr-only">Siguiente</span></Button>
            </div>
          </div>
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Vista del calendario" className="inline-flex rounded-xl border border-line bg-surface p-1">
          {views.map(option => (
            <Button
              key={option.value}
              role="radio"
              aria-checked={view === option.value}
              tabIndex={view === option.value ? 0 : -1}
              variant={view === option.value ? "secondary" : "ghost"}
              size="sm"
              className="motion-reduce:transition-none"
              onClick={() => setLocation(option.value, anchor)}
              onKeyDown={onViewKeyDown}
            >{option.label}</Button>
          ))}
        </div>
        <p role="status" aria-live="polite" className="text-sm text-muted">Vista {view}, {dayTitle(anchor)}</p>
      </div>

      {tasksQuery.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <FormError>No se pudieron cargar las tareas.</FormError>
          <Button variant="secondary" size="sm" onClick={retryTasks}>Reintentar tareas</Button>
        </div>
      )}
      {eventsQuery.isError && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm text-muted" role="status">
          <span>No se pudieron cargar los eventos.</span>
          <Button variant="secondary" size="sm" onClick={retryEvents}>Reintentar eventos</Button>
        </div>
      )}
      {eventUnavailableNotice && <p role="status" aria-live="polite" className="text-sm text-muted">Los eventos no están disponibles todavía.</p>}
      {eventStatus && <p role="status" aria-live="polite" className="text-sm text-brand">{eventStatus}</p>}
      {eventFormOpen && <EventForm key={editingEvent?.id ?? "new-event"} initialDate={anchor} initialEvent={editingEvent ?? undefined} pending={createEvent.isPending || updateEvent.isPending} error={eventFormError} onSave={saveCalendarEvent} onCancel={() => { setEventFormOpen(false); setEditingEvent(null); setEventFormError(null); }} />}
      {taskActionError && <p className="text-sm text-danger" role="alert">{taskActionError}</p>}
      {(tasksQuery.isFetching || eventsQuery.isFetching) && !tasksQuery.isPending && !eventsQuery.isPending && (
        <p role="status" className="text-xs text-muted">Actualizando calendario…</p>
      )}

      {showOverdue && <OverdueTasksPanel tasks={overdueTasks} onComplete={task => { void toggleCalendarTask(task.id); }} onToday={markOverdueToday} busyTaskId={busyTaskId} />}
      {view === "mes" && <MonthView anchor={anchor} weeks={monthGrid(anchor, today)} itemsByDate={itemsByDate} onSelectDate={selectDate} />}
      {view === "semana" && <WeekView dates={weekDates(anchor)} today={today} itemsByDate={itemsByDate} onSelectDate={selectDate} onToggleTask={item => { void toggleCalendarTask(item.id); }} busyTaskId={busyTaskId} eventActions={eventActions} />}
      {view === "dia" && <DayView date={anchor} items={itemsByDate.get(anchor) ?? []} onToggleTask={item => { void toggleCalendarTask(item.id); }} onRescheduleTask={rescheduleCalendarTask} busyTaskId={busyTaskId} onCreateTask={createCalendarTask} createError={createTaskError} createPending={createTask.isPending} eventActions={eventActions} />}
    </div>
  );
}
