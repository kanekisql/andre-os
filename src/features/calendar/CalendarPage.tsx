import { useEffect, type KeyboardEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, FormError, Spinner } from "@/components/ui";
import { DayView } from "@/features/calendar/components/DayView";
import { MonthView } from "@/features/calendar/components/MonthView";
import { WeekView } from "@/features/calendar/components/WeekView";
import { useEvents } from "@/features/calendar/hooks/useEvents";
import { dayTitle, goToday, groupItemsByDate, monthGrid, shiftAnchor, visibleRange, viewTitle, type CalendarView } from "@/features/calendar/lib/calendarGrid";
import { weekDates } from "@/features/gamification/lib/localDates";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import { getTodayISO } from "@/lib/date";
import { isRealDate } from "@/features/tasks/schemas/taskSchemas";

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
  const range = visibleRange(view, anchor);
  const tasksQuery = useTasks(workspaceId);
  const eventsQuery = useEvents(workspaceId, range.from, range.to);
  const tasks = (tasksQuery.data ?? []).filter(task => task.due_date !== null && task.due_date >= range.from && task.due_date <= range.to);
  const itemsByDate = groupItemsByDate(tasks, eventsQuery.data ?? [], today);

  const setLocation = (nextView: CalendarView, nextAnchor: string) => {
    setSearchParams({ vista: nextView, fecha: nextAnchor });
  };
  const retryTasks = () => { void queryClient.invalidateQueries({ queryKey: ["tasks", workspaceId] }); };
  const retryEvents = () => { void queryClient.invalidateQueries({ queryKey: ["events", workspaceId] }); };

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
          <div className="flex items-center gap-1" aria-label="Navegación de fechas">
            <Button variant="ghost" size="sm" aria-label="Anterior" onClick={() => move(-1)}><ChevronLeft className="size-4" aria-hidden="true" /><span className="sr-only">Anterior</span></Button>
            <Button variant="secondary" size="sm" onClick={() => setLocation(view, goToday(today))}>Hoy</Button>
            <Button variant="ghost" size="sm" aria-label="Siguiente" onClick={() => move(1)}><ChevronRight className="size-4" aria-hidden="true" /><span className="sr-only">Siguiente</span></Button>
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
      {(tasksQuery.isFetching || eventsQuery.isFetching) && !tasksQuery.isPending && !eventsQuery.isPending && (
        <p role="status" className="text-xs text-muted">Actualizando calendario…</p>
      )}

      {view === "mes" && <MonthView anchor={anchor} weeks={monthGrid(anchor, today)} itemsByDate={itemsByDate} onSelectDate={selectDate} />}
      {view === "semana" && <WeekView dates={weekDates(anchor)} today={today} itemsByDate={itemsByDate} onSelectDate={selectDate} />}
      {view === "dia" && <DayView date={anchor} items={itemsByDate.get(anchor) ?? []} />}
    </div>
  );
}
