import { describe, expect, it } from "vitest";
import {
  getDayStatus,
  getLevel,
  getStreak,
  getWeekSummary,
  getXp,
  getXpFromHistory,
  groupPrioritiesByDate,
  levelProgress,
  type PriorityRecord,
} from "./gamification";

const zone = "America/Lima";
const completed = (date: string, time = "12:00:00-05:00"): string => `${date}T${time}`;
const recordsFor = (dates: string[], completion = true): PriorityRecord[] => dates.map((date) => ({
  date,
  completedAt: completion ? completed(date) : null,
}));
const recordsBetween = (start: string, count: number): PriorityRecord[] =>
  Array.from({ length: count }, (_, index) => {
    const date = new Date(`${start}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    const iso = date.toISOString().slice(0, 10);
    return { date: iso, completedAt: completed(iso) };
  });

describe("gamification", () => {
  it("cuenta prioridades distintas sin id aunque compartan fecha y estén incompletas", () => {
    const priorities = recordsFor(["2026-12-06", "2026-12-06"], false);
    const summary = getWeekSummary({ weekStartDate: "2026-11-30", today: "2026-12-07", priorities, timeZone: zone });
    expect(summary.days[6]).toMatchObject({ status: "failed", completed: 0, total: 2 });
  });

  it("deduplica por id y conserva prioridades con ids distintos aunque coincidan sus campos", () => {
    const completion = completed("2026-12-06");
    const repeated = { id: "priority-1", date: "2026-12-06", completedAt: completion };
    const distinct = { id: "priority-2", date: "2026-12-06", completedAt: completion };
    const grouped = groupPrioritiesByDate([repeated, repeated, distinct]);
    expect(grouped.get("2026-12-06")).toHaveLength(2);
    const summary = getWeekSummary({ weekStartDate: "2026-11-30", today: "2026-12-07", priorities: [repeated, repeated, distinct], timeZone: zone });
    expect(summary.days[6]).toMatchObject({ status: "success", completed: 2, total: 2 });
  });

  it("marca futuro, gris, fallido, éxito y día actual abierto o exitoso", () => {
    const priorities = [
      ...recordsFor(["2026-12-05"]),
      { date: "2026-12-06", completedAt: null },
      { date: "2026-12-07", completedAt: null },
      ...recordsFor(["2026-12-08"]),
    ];
    const status = (date: string) => getDayStatus({ date, today: "2026-12-07", priorities, timeZone: zone });
    expect(status("2026-12-04")).toBe("gray");
    expect(status("2026-12-05")).toBe("success");
    expect(status("2026-12-06")).toBe("failed");
    expect(status("2026-12-07")).toBe("open");
    expect(status("2026-12-08")).toBe("future");
    expect(getDayStatus({ date: "2026-12-07", today: "2026-12-07", priorities: recordsFor(["2026-12-07"]), timeZone: zone })).toBe("success");
  });

  it("considera el día de finalización en la zona horaria, no en UTC", () => {
    const record = { date: "2026-12-07", completedAt: "2026-12-08T04:30:00.000Z" };
    expect(getDayStatus({ date: record.date, today: "2026-12-07", priorities: [record], timeZone: zone })).toBe("success");
    expect(getDayStatus({ date: record.date, today: "2026-12-07", priorities: [record], timeZone: "UTC" })).toBe("open");
  });

  it("no acredita una prioridad completada después de su día", () => {
    const late = { date: "2026-12-06", completedAt: completed("2026-12-07") };
    expect(getDayStatus({ date: late.date, today: "2026-12-07", priorities: [late], timeZone: zone })).toBe("failed");
    expect(getDayStatus({ date: "2026-12-06", today: "2026-12-07", priorities: recordsFor(["2026-12-06"]), timeZone: zone })).toBe("success");
  });

  it("resume semanas de siete días y cuentan solo días exitosos", () => {
    const priorities = [
      { date: "2026-12-07", completedAt: completed("2026-12-07", "09:00:00-05:00") },
      { date: "2026-12-07", completedAt: completed("2026-12-07", "10:00:00-05:00") },
      ...recordsFor(["2026-12-08"]),
      { date: "2026-12-09", completedAt: null },
    ];
    const summary = getWeekSummary({ weekStartDate: "2026-12-07", today: "2026-12-10", priorities, timeZone: zone });
    expect(summary.days).toHaveLength(7);
    expect(summary.days[0]).toMatchObject({ date: "2026-12-07", status: "success", completed: 2, total: 2 });
    expect(summary.days[2]).toMatchObject({ date: "2026-12-09", status: "failed", completed: 0, total: 1 });
    expect(summary.successCount).toBe(2);
    expect(summary.closed).toBe(false);
  });

  it("no rompe la racha por hoy abierto y suma hoy si ya tuvo éxito", () => {
    expect(getStreak({ priorities: recordsFor(["2026-12-05", "2026-12-06"]), today: "2026-12-07", timeZone: zone }).current).toBe(2);
    expect(getStreak({ priorities: recordsFor(["2026-12-05", "2026-12-06", "2026-12-07"]), today: "2026-12-07", timeZone: zone }).current).toBe(3);
  });

  it("corta la racha en días grises o fallidos y calcula el máximo histórico", () => {
    const priorities = [...recordsFor(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06"]), { date: "2026-12-07", completedAt: null }];
    expect(getStreak({ priorities, today: "2026-12-07", timeZone: zone })).toEqual({ current: 2, longest: 2 });
    const failedToday = [...recordsFor(["2026-12-05", "2026-12-06"]), { date: "2026-12-07", completedAt: null }];
    expect(getStreak({ priorities: failedToday, today: "2026-12-08", timeZone: zone }).current).toBe(0);
  });

  it("devuelve cero para historial vacío y limita el recorrido a la fecha mínima", () => {
    expect(getStreak({ priorities: [], today: "2026-12-07", timeZone: zone })).toEqual({ current: 0, longest: 0 });
    expect(getStreak({ priorities: recordsFor(["2020-01-01"]), today: "2026-12-07", timeZone: zone })).toEqual({ current: 0, longest: 1 });
  });

  it("sube un nivel por semana cerrada con cinco éxitos; cuatro no bastan", () => {
    const four = recordsBetween("2026-11-23", 4);
    const five = recordsBetween("2026-11-23", 5);
    const seven = recordsBetween("2026-11-23", 7);
    expect(getLevel({ priorities: four, today: "2026-12-07", timeZone: zone })).toMatchObject({ level: 1, successfulWeeks: 0 });
    expect(getLevel({ priorities: five, today: "2026-12-07", timeZone: zone })).toMatchObject({ level: 2, successfulWeeks: 1 });
    expect(getLevel({ priorities: seven, today: "2026-12-07", timeZone: zone })).toMatchObject({ level: 2, successfulWeeks: 1 });
  });

  it("acumula semanas cerradas exitosas y nunca adelanta el nivel de la semana actual", () => {
    const priorities = [...recordsBetween("2026-11-16", 7), ...recordsBetween("2026-11-23", 7), ...recordsBetween("2026-11-30", 7)];
    expect(getLevel({ priorities, today: "2026-12-06", timeZone: zone })).toMatchObject({ level: 3, successfulWeeks: 2 });
    expect(getLevel({ priorities, today: "2026-12-07", timeZone: zone })).toMatchObject({ level: 4, successfulWeeks: 3 });
  });

  it("cierra la semana después del domingo local, no durante el domingo", () => {
    const priorities = recordsBetween("2026-11-30", 7);
    expect(getWeekSummary({ weekStartDate: "2026-11-30", today: "2026-12-06", priorities, timeZone: zone }).closed).toBe(false);
    expect(getWeekSummary({ weekStartDate: "2026-11-30", today: "2026-12-07", priorities, timeZone: zone }).closed).toBe(true);
  });

  it("expone el progreso semanal con objetivo y días restantes", () => {
    expect(levelProgress({ priorities: recordsBetween("2026-12-07", 2), today: "2026-12-09", timeZone: zone })).toEqual({ successCount: 2, target: 5, daysLeft: 4 });
  });

  it("calcula XP mixto y cero desde historial vacío", () => {
    expect(getXp({ completedTasks: 3, completedPriorities: 2, successDays: 1 })).toBe(65);
    expect(getXpFromHistory({ completedTaskCount: 0, priorities: [], today: "2026-12-07", timeZone: zone })).toBe(0);
    expect(getXpFromHistory({ completedTaskCount: 2, priorities: recordsFor(["2026-12-06", "2026-12-07"]), today: "2026-12-07", timeZone: zone })).toBe(80);
  });

  it("mantiene racha, nivel y XP idempotentes con entradas desordenadas y duplicadas por id", () => {
    const first = recordsFor(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"])
      .map((record, index) => ({ ...record, id: `priority-${index}` }));
    const shuffled = [first[6], first[2], first[0], ...first, first[3], first[1]];
    expect(getStreak({ priorities: shuffled, today: "2026-12-07", timeZone: zone })).toEqual({ current: 7, longest: 7 });
    expect(getLevel({ priorities: shuffled, today: "2026-12-07", timeZone: zone })).toEqual(
      getLevel({ priorities: first, today: "2026-12-07", timeZone: zone }),
    );
    expect(getXpFromHistory({ completedTaskCount: 0, priorities: shuffled, today: "2026-12-07", timeZone: zone })).toBe(210);
    expect(getXpFromHistory({ completedTaskCount: 0, priorities: first, today: "2026-12-07", timeZone: zone })).toBe(210);
  });
});
