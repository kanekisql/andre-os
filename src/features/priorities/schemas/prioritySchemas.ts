import { z } from "zod";
import { isRealDate } from "@/features/tasks/schemas/taskSchemas";

const uuid = z.string().uuid("El identificador no es válido.");
const date = z.string().refine(isRealDate, "Ingresa una fecha válida (AAAA-MM-DD).");

export const listPrioritiesSchema = z.object({ workspaceId: uuid, fromDate: date, toDate: date })
  .refine(value => value.fromDate <= value.toDate, "El rango de fechas no es válido.");
export const addPrioritySchema = z.object({
  workspaceId: uuid,
  taskId: uuid,
  date,
  slot: z.number().int().min(1).max(3).optional(),
});
export const removePrioritySchema = uuid;
export const reorderPrioritiesSchema = z.object({ workspaceId: uuid, date, orderedIds: z.array(uuid).min(1).max(3) })
  .refine(value => new Set(value.orderedIds).size === value.orderedIds.length, "No se puede repetir una prioridad.");

export type ListPrioritiesInput = z.infer<typeof listPrioritiesSchema>;
export type AddPriorityInput = z.infer<typeof addPrioritySchema>;
export type ReorderPrioritiesInput = z.infer<typeof reorderPrioritiesSchema>;
