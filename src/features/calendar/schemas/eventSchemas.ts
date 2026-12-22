import { z } from "zod";
import { CALENDAR_EVENT_DESCRIPTION_MAX, CALENDAR_EVENT_TITLE_MAX } from "@/features/calendar/constants";
import { isRealDate } from "@/features/tasks/schemas/taskSchemas";

const uuid = z.string().uuid("El identificador del evento no es válido.");
const calendarDate = z.string().refine(isRealDate, "Ingresa una fecha válida (AAAA-MM-DD).");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ingresa una hora válida (HH:MM).").nullable();

const eventFields = z.object({
  title: z.string().trim().min(1, "Escribe un título.").max(CALENDAR_EVENT_TITLE_MAX, `Usa como máximo ${CALENDAR_EVENT_TITLE_MAX} caracteres.`),
  description: z.string().trim().max(CALENDAR_EVENT_DESCRIPTION_MAX, `Usa como máximo ${CALENDAR_EVENT_DESCRIPTION_MAX} caracteres.`)
    .transform(value => value || null).nullable().optional(),
  eventDate: calendarDate,
  startTime: time.optional(),
  endTime: time.optional(),
});

function validTimeRange(value: { startTime?: string | null; endTime?: string | null }): boolean {
  if (value.endTime == null) return true;
  return value.startTime != null && value.endTime > value.startTime;
}

export const createEventFieldsSchema = eventFields.refine(validTimeRange, {
  message: "La hora de fin debe ser posterior a la hora de inicio.",
  path: ["endTime"],
});

export const createEventSchema = eventFields.extend({ workspaceId: uuid }).refine(validTimeRange, {
  message: "La hora de fin debe ser posterior a la hora de inicio.",
  path: ["endTime"],
});

export const updateEventSchema = z.object({
  id: uuid,
  title: eventFields.shape.title.optional(),
  description: eventFields.shape.description,
  eventDate: calendarDate.optional(),
  startTime: time.optional(),
  endTime: time.optional(),
}).refine(value => Object.keys(value).some(key => key !== "id"), "Indica al menos un cambio.")
  .refine(validTimeRange, { message: "La hora de fin requiere un inicio anterior.", path: ["endTime"] })
  .refine(value => value.startTime !== null || value.endTime === null, {
    message: "Al quitar la hora de inicio, quita también la hora de fin.",
    path: ["endTime"],
  });

export const listEventsSchema = z.object({
  workspaceId: uuid,
  fromDate: calendarDate,
  toDate: calendarDate,
}).refine(value => value.fromDate <= value.toDate, "El rango de fechas no es válido.");

export type CreateEventFields = z.input<typeof createEventFieldsSchema>;
export type CreateEventInput = z.input<typeof createEventSchema>;
export type UpdateEventInput = z.input<typeof updateEventSchema>;
export type ParsedCreateEventInput = z.output<typeof createEventSchema>;
export type ParsedUpdateEventInput = z.output<typeof updateEventSchema>;
