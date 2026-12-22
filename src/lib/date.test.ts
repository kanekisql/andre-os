import { describe, expect, it } from "vitest";
import { formatDueDate, getTodayISO } from "@/lib/date";

describe("fechas de calendario", () => {
  it("obtiene hoy usando la zona horaria del perfil", () => {
    const now = new Date("2026-01-01T01:30:00.000Z");
    expect(getTodayISO("America/Lima", now)).toBe("2025-12-31");
    expect(getTodayISO("Asia/Tokyo", now)).toBe("2026-01-01");
    expect(getTodayISO("UTC", now)).toBe("2026-01-01");
  });

  it("formatea hoy, mañana y ayer sin convertir YYYY-MM-DD a Date UTC", () => {
    expect(formatDueDate("2026-05-10", "2026-05-10")).toMatchObject({ label: "Hoy", overdue: false });
    expect(formatDueDate("2026-05-11", "2026-05-10")).toMatchObject({ label: "Mañana", overdue: false });
    expect(formatDueDate("2026-05-09", "2026-05-10")).toMatchObject({ label: "Ayer", overdue: true });
  });

  it("maneja cambio de año y fin de mes", () => {
    expect(formatDueDate("2026-01-01", "2025-12-31").label).toBe("Mañana");
    expect(formatDueDate("2025-12-31", "2026-01-01").label).toBe("Ayer");
    expect(formatDueDate("2026-02-01", "2026-01-31").label).toBe("Mañana");
    expect(formatDueDate("2026-03-01", "2026-02-28").label).toBe("Mañana");
  });

  it("usa fecha corta es-PE y muestra el año si la fecha corresponde a otro año", () => {
    expect(formatDueDate("2026-12-15", "2026-06-01").label).toMatch(/^15 dic$/i);
    expect(formatDueDate("2025-12-15", "2026-06-01").label).toMatch(/15 dic 2025/i);
    expect(formatDueDate("2026-06-01", "2026-06-01").title).toMatch(/2026/);
  });
});
