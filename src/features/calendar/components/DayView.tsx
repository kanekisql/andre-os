import { CalendarItemRow, type CalendarEventRowActions } from "@/features/calendar/components/CalendarItemRow";
import { type CalendarItem } from "@/features/calendar/lib/calendarGrid";
import { QuickTaskForm } from "@/features/calendar/components/QuickTaskForm";

interface DayViewProps {
  date: string;
  items: CalendarItem[];
  onToggleTask: (item: CalendarItem) => void;
  onRescheduleTask: (item: CalendarItem, date: string, mode: "manual" | "tomorrow" | "nextMonday") => void;
  busyTaskId: string | null;
  onCreateTask: (title: string) => Promise<void>;
  createError: string | null;
  createPending: boolean;
  eventActions: CalendarEventRowActions;
}

export function DayView({ date, items, onToggleTask, onRescheduleTask, busyTaskId, onCreateTask, createError, createPending, eventActions }: DayViewProps) {
  return (
    <section className="grid gap-4 rounded-card border border-line bg-surface p-4 sm:p-6" aria-label={`Elementos del ${date}`}>
      <QuickTaskForm date={date} onCreateTask={onCreateTask} error={createError} pending={createPending} />
      {items.length ? (
        <ul className="grid gap-2">{items.map(item => <li key={`${item.kind}-${item.id}`}><CalendarItemRow item={item} onToggleTask={onToggleTask} onRescheduleTask={onRescheduleTask} eventActions={eventActions} busy={busyTaskId === item.id} /></li>)}</ul>
      ) : <p className="py-4 text-center text-sm text-muted">Nada programado para este día</p>}
    </section>
  );
}
