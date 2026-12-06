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
