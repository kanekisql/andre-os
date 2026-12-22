import { z } from "zod";
import { TASK_DESCRIPTION_MAX, TASK_PRIORITIES, TASK_STATUSES, TASK_TITLE_MAX } from "@/features/tasks/constants";

const uuid = (label: string) => z.string().uuid(`${label} no es válido.`);
const optionalDescription = z.string().trim().max(TASK_DESCRIPTION_MAX, `Usa como máximo ${TASK_DESCRIPTION_MAX} caracteres.`)
  .transform(value => value || null).nullable().optional();

export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day >= 1 && day <= daysInMonth;
}

const dueDate = z.string().refine(isRealDate, "Ingresa una fecha válida (AAAA-MM-DD).").nullable();
const position = z.number().finite("La posición debe ser un número finito.");

export const createTaskSchema = z.object({
  workspaceId: uuid("El espacio"),
  title: z.string().trim().min(1, "Escribe un título.").max(TASK_TITLE_MAX, `Usa como máximo ${TASK_TITLE_MAX} caracteres.`),
  description: optionalDescription,
  status: z.enum(TASK_STATUSES).default("todo"),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  dueDate: dueDate.optional(),
  position: position.optional(),
  sourceInboxItemId: uuid("La idea").nullable().optional(),
  goalId: uuid("El objetivo").nullable().optional(),
});
export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type ParsedCreateTaskInput = z.output<typeof createTaskSchema>;

export const updateTaskSchema = z.object({
  id: uuid("La tarea"),
  title: z.string().trim().min(1, "Escribe un título.").max(TASK_TITLE_MAX, `Usa como máximo ${TASK_TITLE_MAX} caracteres.`).optional(),
  description: optionalDescription,
  priority: z.enum(TASK_PRIORITIES).optional(),
  dueDate: dueDate.optional(),
  goalId: uuid("El objetivo").nullable().optional(),
}).refine(value => Object.keys(value).some(key => key !== "id"), "Indica al menos un cambio.");
export type UpdateTaskInput = z.input<typeof updateTaskSchema>;
export type ParsedUpdateTaskInput = z.output<typeof updateTaskSchema>;

export const moveTaskSchema = z.object({ id: uuid("La tarea"), status: z.enum(TASK_STATUSES), position });
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
