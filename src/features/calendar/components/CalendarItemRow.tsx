import { CalendarDays, CheckSquare } from "lucide-react";
import type { CalendarItem } from "@/features/calendar/lib/calendarGrid";

interface CalendarItemRowProps {
  item: CalendarItem;
  compact?: boolean;
}

export function CalendarItemRow({ item, compact = false }: CalendarItemRowProps) {
  const isDone = item.kind === "task" && item.status === "done";
  const Icon = item.kind === "task" ? CheckSquare : CalendarDays;
  return (
    <span className={`flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs ${
      item.kind === "task" ? "bg-surface-2 text-ink" : "bg-brand/10 text-brand"
    } ${compact ? "sm:px-2" : ""}`}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {item.time && <time className="shrink-0 tabular-nums">{item.time}</time>}
      <span className={`min-w-0 truncate ${isDone ? "line-through text-muted" : ""}`}>{item.title}</span>
      {item.overdue && <span className="shrink-0 rounded bg-danger/10 px-1 text-[10px] font-medium text-danger">Vencida</span>}
    </span>
  );
}
