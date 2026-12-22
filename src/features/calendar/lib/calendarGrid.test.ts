import { describe, expect, it } from "vitest";
import { addDays, weekDates } from "@/features/gamification/lib/localDates";
import { dayTitle, goToday, groupItemsByDate, isTaskOverdue, monthGrid, monthTitle, normalizeTime, shiftAnchor, visibleRange, weekTitle, type CalendarView } from "@/features/calendar/lib/calendarGrid";
import { getTodayISO } from "@/lib/date";
import type { CalendarEvent } from "@/features/calendar/types";
import type { Task } from "@/features/tasks/types";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
function task(id: string, dueDate: string | null, status: Task["status"] = "todo"): Task {
  return {
    id, workspace_id: workspaceId, title: id, description: null, status, priority: "medium", due_date: dueDate,
    completed_at: status === "done" ? "2028-01-01T00:00:00Z" : null, position: 0,
    source_inbox_item_id: null, created_at: "2028-01-01T00:00:00Z", updated_at: "2028-01-01T00:00:00Z",
  };
}
function event(id: string, date: string, startTime: string | null): CalendarEvent {
  return {
    id, workspaceId, title: id, description: null, eventDate: date, startTime, endTime: null,
    createdAt: "2028-01-01T00:00:00Z", updatedAt: "2028-01-01T00:00:00Z",
  };
}

describe("cuadrícula y navegación del calendario", () => {
  it("genera febrero bisiesto de 2028 en semanas lunes–domingo", () => {
    const grid = monthGrid("2028-02-14", "2028-02-29");
    expect(grid).toHaveLength(5);
    expect(grid.flat()).toHaveLength(35);
    expect(grid[0][0]).toMatchObject({ date: "2028-01-31", inMonth: false });
    expect(grid.flat().find(day => day.isToday)?.date).toBe("2028-02-29");
    expect(grid.every(week => week[0].date <= week[6].date)).toBe(true);
  });

  it("genera febrero no bisiesto con al menos cinco filas", () => {
    const grid = monthGrid("2027-02-01", "2027-02-10");
    expect(grid).toHaveLength(5);
    expect(grid.flat().filter(day => day.inMonth)).toHaveLength(28);
    expect(grid.at(-1)?.at(-1)?.date).toBe("2027-03-07");
  });

  it("usa seis filas cuando el mes ocupa seis semanas", () => {
    expect(monthGrid("2026-08-01", "2026-08-01")).toHaveLength(6);
  });

  it("calcula rangos visibles mensuales, semanales y diarios cruzando año", () => {
    expect(visibleRange("mes", "2027-01-15")).toMatchObject({ from: "2026-12-28", to: "2027-01-31" });
    expect(visibleRange("semana", "2027-01-01")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    expect(visibleRange("dia", "2027-01-01")).toEqual({ from: "2027-01-01", to: "2027-01-01" });
  });

  it("desplaza el mes sin desbordar del 31 de enero a febrero", () => {
    expect(shiftAnchor("mes", "2027-01-31", 1)).toBe("2027-02-28");
    expect(shiftAnchor("mes", "2028-01-31", 1)).toBe("2028-02-29");
    expect(shiftAnchor("mes", "2027-03-31", -1)).toBe("2027-02-28");
  });

  it("navega semana y día por sus pasos naturales", () => {
    expect(shiftAnchor("semana", "2026-12-31", 1)).toBe("2027-01-07");
    expect(shiftAnchor("semana", "2027-01-01", -1)).toBe("2026-12-25");
    expect(shiftAnchor("dia", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftAnchor("dia", "2027-01-01", -1)).toBe("2026-12-31");
  });

  it("vuelve al día actual inyectado y forma títulos legibles en español", () => {
    expect(goToday("2026-12-07")).toBe("2026-12-07");
    expect(monthTitle("2026-12-07")).toBe("diciembre de 2026");
    expect(weekTitle("2026-12-07")).toBe("7–13 dic 2026");
    expect(dayTitle("2026-12-07")).toBe("lunes 7 de diciembre");
    const views: CalendarView[] = ["mes", "semana", "dia"];
    expect(views.map(view => visibleRange(view, "2026-12-07"))).toHaveLength(3);
  });

  it("normaliza horas de Postgres y conserva valores que no siguen HH:MM[:SS]", () => {
    expect(normalizeTime("09:30:00")).toBe("09:30");
    expect(normalizeTime("09:30")).toBe("09:30");
    expect(normalizeTime(null)).toBeNull();
    expect(normalizeTime("sin hora")).toBe("sin hora");
  });

  it("agrupa por fecha y ordena eventos horarios, todo el día y tareas", () => {
    const grouped = groupItemsByDate([
      task("Tarea done", "2028-02-29", "done"), task("Tarea abierta", "2028-02-29"), task("Sin fecha", null),
    ], [event("Evento tarde", "2028-02-29", "11:00:00"), event("Evento todo el día", "2028-02-29", null), event("Evento temprano", "2028-02-29", "08:15:00")], "2028-02-29");
    expect(grouped.get("2028-02-29")?.map(item => [item.kind, item.title, item.time])).toEqual([
      ["event", "Evento temprano", "08:15"], ["event", "Evento tarde", "11:00"],
      ["event", "Evento todo el día", null], ["task", "Tarea abierta", null], ["task", "Tarea done", null],
    ]);
    expect(grouped.has("Sin fecha")).toBe(false);
    expect(grouped.get("2028-02-29")?.find(item => item.title === "Tarea done")?.overdue).toBe(false);
  });

  it("marca atrasadas solo tareas abiertas y nunca tareas completadas", () => {
    expect(isTaskOverdue(task("Abierta", "2028-02-28"), "2028-02-29")).toBe(true);
    expect(isTaskOverdue(task("Hoy", "2028-02-29"), "2028-02-29")).toBe(false);
    expect(isTaskOverdue(task("Hecha", "2028-02-28", "done"), "2028-02-29")).toBe(false);
    expect(isTaskOverdue(task("Sin fecha", null), "2028-02-29")).toBe(false);
  });

  it("obtiene hoy según la zona del perfil en Lima y UTC", () => {
    const instant = new Date("2026-12-08T02:30:00.000Z");
    expect(getTodayISO("America/Lima", instant)).toBe("2026-12-07");
    expect(getTodayISO("UTC", instant)).toBe("2026-12-08");
    expect(weekDates("2026-12-07")).toEqual([
      "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13",
    ]);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
