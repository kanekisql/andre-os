const longDateFormatter = new Intl.DateTimeFormat("es-PE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Saludo según la hora local del navegador. */
export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

/** Fecha larga en español, con la primera letra en mayúscula. */
export function formatLongDate(date: Date = new Date()): string {
  const text = longDateFormatter.format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatCaptureDate(iso: string, timeZone: string, now: Date = new Date()): { label: string; title: string } {
  const date = new Date(iso);
  const parts = (value: Date) => new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
  const day = parts(date);
  const today = parts(now);
  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterday = parts(yesterdayDate);
  const time = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(date);
  const thisYear = new Intl.DateTimeFormat("en", { year: "numeric", timeZone }).format(now);
  const itemYear = new Intl.DateTimeFormat("en", { year: "numeric", timeZone }).format(date);
  const shortDate = new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    ...(itemYear !== thisYear ? { year: "numeric" as const } : {}),
    timeZone,
  }).format(date);
  const fullDate = new Intl.DateTimeFormat("es-PE", { dateStyle: "full", timeStyle: "short", timeZone }).format(date);
  return { label: `${day === today ? "Hoy" : day === yesterday ? "Ayer" : shortDate}, ${time}`, title: fullDate };
}

/** Devuelve la fecha de calendario actual en la zona horaria del perfil. */
export function getTodayISO(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

function parseCalendarDate(value: string): CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError("La fecha debe usar el formato AAAA-MM-DD.");
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function shiftCalendarDate(value: string, offset: -1 | 1): string {
  const date = parseCalendarDate(value);
  const leapYear = date.year % 4 === 0 && (date.year % 100 !== 0 || date.year % 400 === 0);
  const monthLengths = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const lastDay = monthLengths[date.month - 1];
  if (offset === 1) {
    if (date.day < lastDay) date.day += 1;
    else if (date.month < 12) { date.month += 1; date.day = 1; }
    else { date.year += 1; date.month = 1; date.day = 1; }
  } else if (date.day > 1) {
    date.day -= 1;
  } else if (date.month > 1) {
    date.month -= 1;
    date.day = monthLengths[date.month - 1];
  } else {
    date.year -= 1;
    date.month = 12;
    date.day = 31;
  }
  return `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

function calendarDateForFormatting(value: CalendarDate): Date {
  const date = new Date(0);
  date.setFullYear(value.year, value.month - 1, value.day);
  date.setHours(12, 0, 0, 0);
  return date;
}

export function formatDueDate(dueDate: string, today: string): { label: string; overdue: boolean; title: string } {
  const due = parseCalendarDate(dueDate);
  parseCalendarDate(today);
  const formattedDate = calendarDateForFormatting(due);
  const label = dueDate === today
    ? "Hoy"
    : dueDate === shiftCalendarDate(today, 1)
      ? "Mañana"
      : dueDate === shiftCalendarDate(today, -1)
        ? "Ayer"
        : new Intl.DateTimeFormat("es-PE", {
          day: "numeric",
          month: "short",
          ...(due.year !== parseCalendarDate(today).year ? { year: "numeric" as const } : {}),
        }).format(formattedDate).replace(/\.(?=\s|$)/g, "");
  const title = new Intl.DateTimeFormat("es-PE", { dateStyle: "full" }).format(formattedDate);
  return { label, overdue: dueDate < today, title };
}
