import { describe, expect, it } from "vitest";
import { formatCaptureDate } from "@/lib/date";

describe("formatCaptureDate", () => {
  const now = new Date("2026-12-05T12:00:00.000Z");

  it("labels today and yesterday in the selected time zone", () => {
    expect(formatCaptureDate("2026-12-05T19:05:00.000Z", "America/Lima", now).label).toBe("Hoy, 14:05");
    expect(formatCaptureDate("2026-12-04T14:30:00.000Z", "America/Lima", now).label).toBe("Ayer, 09:30");
  });

  it("shows a short date in the current year and includes another year in the title", () => {
    const sameYear = formatCaptureDate("2026-06-15T15:00:00.000Z", "America/Lima", now);
    const otherYear = formatCaptureDate("2025-06-15T15:00:00.000Z", "America/Lima", now);
    expect(sameYear.label).toMatch(/jun/i);
    expect(sameYear.label).not.toContain("2026");
    expect(otherYear.label).toContain("2025");
    expect(otherYear.title).toContain("2025");
  });
});
