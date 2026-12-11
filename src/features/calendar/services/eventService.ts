import { z } from "zod";
import { AppError } from "@/lib/errors/AppError";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { supabase } from "@/lib/supabase";
import { CALENDAR_EVENTS_LIST_LIMIT } from "@/features/calendar/constants";
import { createEventSchema, listEventsSchema, updateEventSchema, type CreateEventInput, type UpdateEventInput } from "@/features/calendar/schemas/eventSchemas";
import type { CalendarEvent } from "@/features/calendar/types";
import type { Tables } from "@/types/database";

export const eventColumns = "id, workspace_id, title, description, event_date, start_time, end_time, created_at, updated_at";
type CalendarEventRow = Tables<"calendar_events">;

function client() {
  if (!supabase) throw new AppError("config_missing", "Falta configurar la conexión.");
  return supabase;
}

function mapEvent(row: CalendarEventRow): CalendarEvent {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    description: row.description,
    eventDate: row.event_date,
    startTime: row.start_time,
    endTime: row.end_time,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function eventMutationError(error: unknown, operation: "update" | "delete"): never {
  if (typeof error === "object" && error !== null && "code" in error) {
    if (error.code === "PGRST116") {
      throw new AppError(`${operation}_not_allowed`, "No se pudo guardar el evento. Puede que ya no exista o no tengas permiso.", { cause: error });
    }
    if (error.code === "23514") {
      throw new AppError("event_invalid", "Revisa el título, la fecha y las horas del evento.", { cause: error });
    }
  }
  throw mapSupabaseError(error);
}

const workspaceIdSchema = z.string().uuid("El espacio no es válido.");

export const eventService = {
  async listEvents(workspaceId: string, fromDate: string, toDate: string): Promise<CalendarEvent[]> {
    const parsed = listEventsSchema.parse({ workspaceId, fromDate, toDate });
    const { data, error } = await client().from("calendar_events").select(eventColumns)
      .eq("workspace_id", parsed.workspaceId).gte("event_date", parsed.fromDate).lte("event_date", parsed.toDate)
      .order("event_date", { ascending: true }).order("start_time", { ascending: true }).limit(CALENDAR_EVENTS_LIST_LIMIT);
    if (error) throw mapSupabaseError(error);
    return ((data ?? []) as unknown as CalendarEventRow[]).map(mapEvent);
  },

  async createEvent(input: CreateEventInput): Promise<CalendarEvent> {
    const parsed = createEventSchema.parse(input);
    const insert = {
      workspace_id: parsed.workspaceId,
      title: parsed.title,
      description: parsed.description ?? null,
      event_date: parsed.eventDate,
      start_time: parsed.startTime ?? null,
      end_time: parsed.endTime ?? null,
    };
    const { data, error } = await client().from("calendar_events").insert(insert).select(eventColumns).single();
    if (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23514") {
        throw new AppError("event_invalid", "Revisa el título, la fecha y las horas del evento.", { cause: error });
      }
      throw mapSupabaseError(error);
    }
    return mapEvent(data as unknown as CalendarEventRow);
  },

  async updateEvent(workspaceId: string, input: UpdateEventInput): Promise<CalendarEvent> {
    const parsedWorkspaceId = workspaceIdSchema.parse(workspaceId);
    const parsed = updateEventSchema.parse(input);
    const update: { title?: string; description?: string | null; event_date?: string; start_time?: string | null; end_time?: string | null } = {};
    if (parsed.title !== undefined) update.title = parsed.title;
    if (parsed.description !== undefined) update.description = parsed.description;
    if (parsed.eventDate !== undefined) update.event_date = parsed.eventDate;
    if (parsed.startTime !== undefined) update.start_time = parsed.startTime;
    if (parsed.endTime !== undefined) update.end_time = parsed.endTime;
    const { data, error } = await client().from("calendar_events").update(update)
      .eq("workspace_id", parsedWorkspaceId).eq("id", parsed.id).select(eventColumns).single();
    if (error) eventMutationError(error, "update");
    return mapEvent(data as unknown as CalendarEventRow);
  },

  async deleteEvent(workspaceId: string, id: string): Promise<void> {
    const parsedWorkspaceId = workspaceIdSchema.parse(workspaceId);
    const parsedId = z.string().uuid("El identificador del evento no es válido.").parse(id);
    const { data, error } = await client().from("calendar_events").delete()
      .eq("workspace_id", parsedWorkspaceId).eq("id", parsedId).select("id");
    if (error) eventMutationError(error, "delete");
    if (!data?.length) throw new AppError("delete_not_allowed", "No se pudo eliminar el evento. Puede que ya no exista o no tengas permiso.");
  },
};
