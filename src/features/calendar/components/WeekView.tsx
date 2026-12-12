import { Button } from "@/components/ui/Button";
import { CalendarItemRow, type CalendarEventRowActions } from "@/features/calendar/components/CalendarItemRow";
import { dayTitle, type CalendarItem } from "@/features/calendar/lib/calendarGrid";

interface WeekViewProps {
  dates: string[];
  today: string;
  itemsByDate: Map<string, CalendarItem[]>;
  onSelectDate: (date: string) => void;
  onToggleTask: (item: CalendarItem) => void;
  busyTaskId: string | null;
  eventActions: CalendarEventRowActions;
}

export function WeekView({ dates, today, itemsByDate, onSelectDate, onToggleTask, busyTaskId, eventActions }: WeekViewProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-7" aria-label="Días de la semana">
      {dates.map(date => {
        const items = itemsByDate.get(date) ?? [];
        return (
          <section key={date} aria-label={dayTitle(date)} className={`min-h-36 rounded-card border bg-surface p-3 ${date === today ? "border-brand/50 ring-1 ring-brand/20" : "border-line"}`}>
            <Button variant="ghost" size="sm" className="mb-2 h-auto px-1 py-1 text-left motion-reduce:transition-none" onClick={() => onSelectDate(date)} aria-current={date === today ? "date" : undefined}>
              <span className="grid text-left"><span className="text-xs font-medium text-muted">{dayTitle(date).split(" ")[0]}</span><span className="text-base font-semibold text-ink">{Number(date.slice(8, 10))}</span></span>
            </Button>
            {items.length ? (
              <ul className="grid gap-1">{items.map(item => <li key={`${item.kind}-${item.id}`}><CalendarItemRow item={item} onToggleTask={onToggleTask} eventActions={eventActions} busy={busyTaskId === item.id} /></li>)}</ul>
            ) : <p className="text-xs text-muted">Sin elementos</p>}
          </section>
        );
      })}
    </div>
  );
}
