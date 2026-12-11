import { CalendarItemRow } from "@/features/calendar/components/CalendarItemRow";
import { type CalendarItem } from "@/features/calendar/lib/calendarGrid";

interface DayViewProps {
  date: string;
  items: CalendarItem[];
}

export function DayView({ date, items }: DayViewProps) {
  return (
    <section aria-label={`Elementos del ${date}`} className="rounded-card border border-line bg-surface p-4 sm:p-6">
      {items.length ? (
        <ul className="grid gap-2">{items.map(item => <li key={`${item.kind}-${item.id}`}><CalendarItemRow item={item} /></li>)}</ul>
      ) : <p className="py-8 text-center text-sm text-muted">Nada programado para este día</p>}
    </section>
  );
}
