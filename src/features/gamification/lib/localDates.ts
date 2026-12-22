import { getTodayISO } from "@/lib/date";

/** Convierte un instante en la fecha de calendario de una zona horaria. */
export function toLocalDate(input: string | Date, timeZone: string): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) throw new RangeError("La fecha de entrada no es válida.");
  return getTodayISO(timeZone, date);
}

function parseIsoDate(isoDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new RangeError("La fecha debe usar el formato AAAA-MM-DD.");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new RangeError("La fecha de calendario no existe.");
  }
  return { year, month, day };
}

function formatUtcDate(date: Date): string {
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/** Desplaza una fecha de calendario sin depender de la zona local del proceso. */
export function addDays(isoDate: string, n: number): string {
  const { year, month, day } = parseIsoDate(isoDate);
  if (!Number.isInteger(n)) throw new RangeError("El desplazamiento debe ser un entero.");
  const result = new Date(Date.UTC(year, month - 1, day + n));
  return formatUtcDate(result);
}

/** Devuelve b - a en días de calendario. */
export function diffInDays(a: string, b: string): number {
  const left = parseIsoDate(a);
  const right = parseIsoDate(b);
  return (Date.UTC(right.year, right.month - 1, right.day) - Date.UTC(left.year, left.month - 1, left.day)) / 86_400_000;
}

/** Lunes de la semana que contiene la fecha. */
export function weekStart(isoDate: string): string {
  const { year, month, day } = parseIsoDate(isoDate);
  const date = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return addDays(isoDate, -daysSinceMonday);
}

export function weekDates(isoDate: string): string[] {
  const monday = weekStart(isoDate);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function isSameWeek(a: string, b: string): boolean {
  return weekStart(a) === weekStart(b);
}
