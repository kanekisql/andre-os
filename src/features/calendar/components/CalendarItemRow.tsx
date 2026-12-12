import { AlertTriangle, CalendarDays, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { CalendarItem } from "@/features/calendar/lib/calendarGrid";

type RescheduleMode = "manual" | "tomorrow" | "nextMonday";

interface CalendarItemRowProps {
  item: CalendarItem;
  compact?: boolean;
  onToggleTask?: (item: CalendarItem) => void;
  onRescheduleTask?: (item: CalendarItem, date: string, mode: RescheduleMode) => void;
  busy?: boolean;
}

export function CalendarItemRow({ item, compact = false, onToggleTask, onRescheduleTask, busy = false }: CalendarItemRowProps) {
  const isDone = item.kind === "task" && item.status === "done";
  const Icon = item.kind === "task" ? CheckSquare : CalendarDays;
  return (
    <div className={`grid min-w-0 gap-1 rounded-md px-1.5 py-1 text-left text-xs ${
      item.kind === "task" ? "bg-surface-2 text-ink" : "bg-brand/10 text-brand"
    } ${compact ? "sm:px-2" : ""}`}>
      <div className="flex min-w-0 items-center gap-1.5">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        {item.time && <time className="shrink-0 tabular-nums">{item.time}</time>}
        <span className={`min-w-0 truncate ${isDone ? "line-through text-muted" : ""}`}>{item.title}</span>
        {item.overdue && <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-danger/10 px-1 text-[10px] font-medium text-danger"><AlertTriangle className="size-3" aria-hidden="true" />Vencida</span>}
      </div>
      {item.kind === "task" && onToggleTask && (
        <label className="inline-flex min-h-8 items-center gap-2 rounded-md px-1.5 text-xs text-muted focus-within:ring-2 focus-within:ring-brand/40">
          <input type="checkbox" aria-label={`${isDone ? "Reabrir" : "Completar"} ${item.title}`} checked={isDone} disabled={busy} onChange={() => onToggleTask(item)} className="size-4 accent-brand" />
          {isDone ? "Reabrir" : "Completar"}<span className="sr-only"> {item.title}</span>
        </label>
      )}
      {item.kind === "task" && onRescheduleTask && (
        <div className="grid gap-1">
          <label className="grid gap-0.5 text-[10px] text-muted">
            <span>Reprogramar</span>
            <input type="date" aria-label={`Reprogramar ${item.title}`} value={item.date} disabled={busy} onChange={event => onRescheduleTask(item, event.currentTarget.value, "manual")} className="min-w-0 rounded-md border border-line bg-surface px-1 py-1 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
          </label>
          <div className="flex flex-wrap gap-1">
            <Button variant="ghost" size="sm" className="h-7 px-1.5 text-[10px] motion-reduce:transition-none" disabled={busy} onClick={() => onRescheduleTask(item, item.date, "tomorrow")} aria-label={`Pasar ${item.title} a mañana`}>Mañana</Button>
            <Button variant="ghost" size="sm" className="h-7 px-1.5 text-[10px] motion-reduce:transition-none" disabled={busy} onClick={() => onRescheduleTask(item, item.date, "nextMonday")} aria-label={`Pasar ${item.title} al siguiente lunes`}>Siguiente lunes</Button>
          </div>
        </div>
      )}
    </div>
  );
}
