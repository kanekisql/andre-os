import { describe, expect, it } from "vitest";
import { createEventSchema, updateEventSchema } from "@/features/calendar/schemas/eventSchemas";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const allDay = { workspaceId, title: "Reunión", eventDate: "2026-12-10" };

describe("schemas de eventos de calendario", () => {
  it("acepta eventos de todo el día con horas nulas", () => {
    expect(createEventSchema.parse({ ...allDay, startTime: null, endTime: null })).toMatchObject({ startTime: null, endTime: null });
  });

  it("acepta intervalos válidos y un inicio sin hora de fin", () => {
    expect(createEventSchema.safeParse({ ...allDay, startTime: "09:30", endTime: "10:45" }).success).toBe(true);
    expect(createEventSchema.safeParse({ ...allDay, startTime: "09:30" }).success).toBe(true);
  });

  it("rechaza una hora final igual o anterior y una hora sin inicio", () => {
    expect(createEventSchema.safeParse({ ...allDay, startTime: "09:30", endTime: "09:30" }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...allDay, startTime: "10:00", endTime: "09:30" }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...allDay, endTime: "10:00" }).success).toBe(false);
  });

  it("rechaza horas que no siguen HH:MM", () => {
    expect(createEventSchema.safeParse({ ...allDay, startTime: "24:00" }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...allDay, startTime: "9:00" }).success).toBe(false);
  });

  it("rechaza una fecha de calendario irreal", () => {
    expect(createEventSchema.safeParse({ ...allDay, eventDate: "2026-02-30" }).success).toBe(false);
  });

  it("recorta el título y rechaza vacío o exceder 200 caracteres", () => {
    expect(createEventSchema.parse({ ...allDay, title: "  Reunión  " }).title).toBe("Reunión");
    expect(createEventSchema.safeParse({ ...allDay, title: "   " }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...allDay, title: "x".repeat(201) }).success).toBe(false);
  });

  it("valida longitud de descripción y actualizaciones con cambios", () => {
    expect(createEventSchema.safeParse({ ...allDay, description: "x".repeat(2001) }).success).toBe(false);
    expect(updateEventSchema.safeParse({ id: workspaceId }).success).toBe(false);
    expect(updateEventSchema.safeParse({ id: workspaceId, title: "Nuevo" }).success).toBe(true);
    expect(updateEventSchema.safeParse({ id: workspaceId, startTime: null }).success).toBe(false);
    expect(updateEventSchema.safeParse({ id: workspaceId, startTime: null, endTime: null }).success).toBe(true);
  });
});
