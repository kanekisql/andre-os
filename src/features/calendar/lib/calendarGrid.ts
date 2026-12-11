import type { CalendarEvent } from "@/features/calendar/types";
import type { Task, TaskStatus } from "@/features/tasks/types";
import { addDays, diffInDays, weekDates, weekStart } from "@/features/gamification/lib/localDates";

export type CalendarView = "mes" | "semana" | "dia";

export interface CalendarDay {
  date: string;
  inMonth: boolean;
  isToday: boolean;
}

export interface CalendarItem {
  kind: "task" | "event";
  id: string;
  date: string;
  title: string;
  time: string | null;
  status?: TaskStatus;
  overdue?: boolean;
}

export interface VisibleRange {
  from: string;
  to: string;
}

function monthStart(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

function nextMonthStart(isoDate: string): string {
  const [year, month] = isoDate.slice(0, 7).split("-").map(Number);
  return month === 12
    ? `${String(year + 1).padStart(4, "0")}-01-01`
    : `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}-01`;
}

function lastMonthDay(isoDate: string): number {
  return diffInDays(monthStart(isoDate), nextMonthStart(isoDate));
}

/** El mes empieza en lunes y usa al menos cinco filas; la semana siempre termina en domingo. */
export function monthGrid(isoDate: string, today: string): CalendarDay[][] {
  const first = monthStart(isoDate);
  const monday = weekStart(first);
  const daysInMonth = lastMonthDay(isoDate);
  const naturalRows = Math.ceil((diffInDays(monday, first) + daysInMonth) / 7);
  const rowCount = Math.max(5, naturalRows);
  return Array.from({ length: rowCount }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      const date = addDays(monday, weekIndex * 7 + dayIndex);
      return { date, inMonth: date.slice(0, 7) === isoDate.slice(0, 7), isToday: date === today };
    }),
  );
}

export function visibleRange(view: CalendarView, anchor: string): VisibleRange {
  if (view === "dia") return { from: anchor, to: anchor };
  if (view === "semana") {
    const from = weekStart(anchor);
    return { from, to: addDays(from, 6) };
  }
  const grid = monthGrid(anchor, "");
  return { from: grid[0][0].date, to: grid[grid.length - 1][6].date };
}

/** Desplaza el mes anclado sin desbordar (31 de enero → último día de febrero). */
export function shiftAnchor(view: CalendarView, anchor: string, direction: -1 | 1): string {
  if (view === "dia") return addDays(anchor, direction);
  if (view === "semana") return addDays(anchor, direction * 7);
  const [year, month, day] = anchor.split("-").map(Number);
  const firstOfMonth = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;
  const shiftedMonth = addDays(firstOfMonth, direction < 0 ? -1 : lastMonthDay(firstOfMonth));
  const targetDay = Math.min(day, lastMonthDay(shiftedMonth));
  return `${shiftedMonth.slice(0, 7)}-${String(targetDay).padStart(2, "0")}`;
}

export function goToday(today: string): string {
  return today;
}

function dateAtUtcNoon(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function spanishMonth(isoDate: string, short = false): string {
  const month = new Intl.DateTimeFormat("es-PE", { month: short ? "short" : "long", timeZone: "UTC" })
    .format(dateAtUtcNoon(isoDate)).replace(/\.$/, "");
  return short ? month.toLowerCase() : month;
}

function spanishYear(isoDate: string): string {
  return isoDate.slice(0, 4);
}

export function monthTitle(anchor: string): string {
  const month = spanishMonth(anchor);
  return `${month.charAt(0).toLowerCase()}${month.slice(1)} de ${spanishYear(anchor)}`;
}

export function weekTitle(anchor: string): string {
  const dates = weekDates(anchor);
  const first = dates[0];
  const last = dates[6];
  if (first.slice(0, 4) !== last.slice(0, 4)) {
    return `${Number(first.slice(8, 10))} ${spanishMonth(first, true)} ${spanishYear(first)}–${Number(last.slice(8, 10))} ${spanishMonth(last, true)} ${spanishYear(last)}`;
  }
  if (first.slice(5, 7) !== last.slice(5, 7)) {
    return `${Number(first.slice(8, 10))} ${spanishMonth(first, true)}–${Number(last.slice(8, 10))} ${spanishMonth(last, true)} ${spanishYear(last)}`;
  }
  return `${Number(first.slice(8, 10))}–${Number(last.slice(8, 10))} ${spanishMonth(last, true)} ${spanishYear(last)}`;
}

export function dayTitle(anchor: string): string {
  return new Intl.DateTimeFormat("es-PE", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  }).format(dateAtUtcNoon(anchor)).replace(",", "");
}

export function viewTitle(view: CalendarView, anchor: string): string {
  if (view === "dia") return dayTitle(anchor);
  if (view === "semana") return weekTitle(anchor);
  return monthTitle(anchor);
}

export function normalizeTime(value: string | null | undefined): string | null {
  if (value == null || value === "") return null;
  return /^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value) ? value.slice(0, 5) : value;
}

export function isTaskOverdue(task: Pick<Task, "due_date" | "status">, today: string): boolean {
  return task.due_date !== null && task.due_date < today && task.status !== "done";
}

/**
 * Orden por fecha: eventos con hora primero por hora; luego eventos de todo el
 * día; al final tareas. Así los hitos horarios destacan sin mezclar tareas con
 * horas que en realidad no tienen.
 */
export function groupItemsByDate(tasks: Task[], events: CalendarEvent[], today?: string): Map<string, CalendarItem[]> {
  const grouped = new Map<string, CalendarItem[]>();
  for (const event of events) {
    const items = grouped.get(event.eventDate) ?? [];
    items.push({ kind: "event", id: event.id, date: event.eventDate, title: event.title, time: normalizeTime(event.startTime) });
    grouped.set(event.eventDate, items);
  }
  for (const task of tasks) {
    if (!task.due_date) continue;
    const items = grouped.get(task.due_date) ?? [];
    items.push({
      kind: "task", id: task.id, date: task.due_date, title: task.title, time: null, status: task.status,
      ...(today ? { overdue: isTaskOverdue(task, today) } : {}),
    });
    grouped.set(task.due_date, items);
  }
  for (const [date, items] of grouped) {
    items.sort((left, right) => {
      const leftRank = left.kind === "task" ? 2 : left.time === null ? 1 : 0;
      const rightRank = right.kind === "task" ? 2 : right.time === null ? 1 : 0;
      return leftRank - rightRank
        || (leftRank === 0 ? (left.time ?? "").localeCompare(right.time ?? "") : 0)
        || left.title.localeCompare(right.title, "es")
        || left.id.localeCompare(right.id);
    });
    grouped.set(date, items);
  }
  return grouped;
}
