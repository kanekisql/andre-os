import { describe, expect, it } from "vitest";
import { addDays, diffInDays, isSameWeek, toLocalDate, weekDates, weekStart } from "./localDates";

describe("localDates", () => {
  it("convierte instantes en la fecha local solicitada", () => {
    expect(toLocalDate("2026-12-08T04:30:00.000Z", "America/Lima")).toBe("2026-12-07");
    expect(toLocalDate("2026-12-08T04:30:00.000Z", "UTC")).toBe("2026-12-08");
  });

  it("desplaza días al cruzar meses y años", () => {
    expect(addDays("2024-12-31", 1)).toBe("2025-01-01");
    expect(addDays("2025-03-01", -1)).toBe("2025-02-28");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
  });

  it("calcula diferencias de días de calendario", () => {
    expect(diffInDays("2024-12-31", "2025-01-02")).toBe(2);
    expect(diffInDays("2025-01-02", "2024-12-31")).toBe(-2);
  });

  it("normaliza semanas lunes a domingo incluso al cruzar año", () => {
    expect(weekStart("2025-01-01")).toBe("2024-12-30");
    expect(weekDates("2025-01-01")).toEqual([
      "2024-12-30", "2024-12-31", "2025-01-01", "2025-01-02", "2025-01-03", "2025-01-04", "2025-01-05",
    ]);
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    expect(isSameWeek("2026-12-07", "2026-12-13")).toBe(true);
    expect(isSameWeek("2026-12-13", "2026-12-14")).toBe(false);
  });
});
