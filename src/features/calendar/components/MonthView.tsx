import { Button } from "@/components/ui/Button";
import { CalendarItemRow } from "@/features/calendar/components/CalendarItemRow";
import { dayTitle, monthTitle, type CalendarDay, type CalendarItem } from "@/features/calendar/lib/calendarGrid";

interface MonthViewProps {
  anchor: string;
  weeks: CalendarDay[][];
  itemsByDate: Map<string, CalendarItem[]>;
  onSelectDate: (date: string) => void;
}

const WEEKDAY_LABELS = [
  { short: "Lun", full: "Lunes" }, { short: "Mar", full: "Martes" }, { short: "Mié", full: "Miércoles" },
  { short: "Jue", full: "Jueves" }, { short: "Vie", full: "Viernes" }, { short: "Sáb", full: "Sábado" }, { short: "Dom", full: "Domingo" },
];

export function MonthView({ anchor, weeks, itemsByDate, onSelectDate }: MonthViewProps) {
  return (
    <div role="grid" aria-label={`Calendario de ${monthTitle(anchor)}`} className="overflow-hidden rounded-card border border-line bg-surface">
      <div role="row" className="grid grid-cols-7 border-b border-line bg-surface-2">
        {WEEKDAY_LABELS.map(({ short, full }) => (
          <div role="columnheader" key={full} aria-label={full} className="px-1 py-2 text-center text-xs font-semibold text-muted sm:px-3">{short}</div>
        ))}
      </div>
      {weeks.map(week => (
        <div role="row" key={week[0].date} className="grid grid-cols-7 divide-x divide-line border-b border-line last:border-b-0">
          {week.map(day => {
            const items = itemsByDate.get(day.date) ?? [];
            const visibleItems = items.slice(0, 3);
            const extraCount = Math.max(0, items.length - visibleItems.length);
            return (
              <div
                role="gridcell"
                key={day.date}
                className={`min-h-24 min-w-0 p-1 sm:min-h-32 sm:p-2 ${day.inMonth ? "bg-surface" : "bg-canvas/60 text-muted"} ${day.isToday ? "bg-brand/5" : ""}`}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className={`mb-1 size-7 p-0 tabular-nums motion-reduce:transition-none ${day.isToday ? "bg-brand text-white hover:bg-brand-strong hover:text-white" : ""}`}
                  aria-label={`Ir al ${dayTitle(day.date)}${items.length ? `, ${items.length} elementos` : ""}`}
                  aria-current={day.isToday ? "date" : undefined}
                  onClick={() => onSelectDate(day.date)}
                >
                  {Number(day.date.slice(8, 10))}
                </Button>
                <ul className="grid gap-0.5">
                  {visibleItems.map(item => (
                    <li key={`${item.kind}-${item.id}`} className="hidden sm:block"><CalendarItemRow item={item} compact /></li>
                  ))}
                </ul>
                {items.length > 0 && <span className="mt-1 block text-[10px] text-muted sm:hidden" aria-label={`${items.length} elementos`}>• {items.length}</span>}
                {extraCount > 0 && (
                  <Button variant="ghost" size="sm" className="mt-1 h-auto px-1 py-0 text-[11px] text-brand motion-reduce:transition-none" onClick={() => onSelectDate(day.date)}>
                    +{extraCount} más
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
