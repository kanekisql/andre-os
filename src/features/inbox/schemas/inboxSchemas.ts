import { z } from "zod";
import { INBOX_MAX_LENGTH } from "@/features/inbox/constants";
export const workspaceIdSchema=z.string().uuid("El espacio no es válido.");
export const createInboxItemSchema=z.object({workspaceId:z.string().uuid("El espacio no es válido."),content:z.string().trim().min(1,"Escribe una idea o pendiente.").max(INBOX_MAX_LENGTH,"Usa como máximo 2000 caracteres."),source:z.enum(["text","voice"])});
export type CreateInboxItemInput=z.infer<typeof createInboxItemSchema>;
export const updateInboxItemSchema=z.object({id:z.string().uuid("El elemento no es válido."),content:z.string().trim().min(1,"Escribe una idea o pendiente.").max(INBOX_MAX_LENGTH,"Usa como máximo 2000 caracteres.")});
export type UpdateInboxItemInput=z.infer<typeof updateInboxItemSchema>;
