import { z } from "zod";
import { GOAL_CATEGORIES, GOAL_MILESTONE_TITLE_MAX, GOAL_TITLE_MAX } from "@/features/goals/constants";
import { isRealDate } from "@/features/tasks/schemas/taskSchemas";

const workspaceId = z.string().uuid("El espacio no es válido.");
const goalId = z.string().uuid("El objetivo no es válido.");
const milestoneId = z.string().uuid("El hito no es válido.");
const date = z.string().refine(isRealDate, "Ingresa una fecha válida (AAAA-MM-DD).");
const title = z.string().trim().min(1, "Escribe un título.").max(GOAL_TITLE_MAX, `Usa como máximo ${GOAL_TITLE_MAX} caracteres.`);
const description = z.string().trim().max(2000, "Usa como máximo 2000 caracteres.").transform(value => value || null).nullable().optional();
const category = z.enum(GOAL_CATEGORIES, { error: "Elige una categoría válida." });

function validTargetRange(value: { startDate?: string; targetDate?: string | null }): boolean {
  return value.targetDate == null || value.startDate == null || value.targetDate >= value.startDate;
}

export const createGoalSchema = z.object({
  workspaceId,
  title,
  description,
  category: category.default("Otro"),
  startDate: date.default(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }),
  targetDate: date.nullable().optional().default(null),
}).refine(validTargetRange, { message: "La fecha objetivo no puede ser anterior al inicio.", path: ["targetDate"] });
export type CreateGoalInput = z.input<typeof createGoalSchema>;
export type ParsedCreateGoalInput = z.output<typeof createGoalSchema>;

export const updateGoalSchema = z.object({
  id: goalId,
  title: title.optional(),
  description,
  category: category.optional(),
  startDate: date.optional(),
  targetDate: date.nullable().optional(),
}).refine(value => Object.keys(value).some(key => key !== "id"), "Indica al menos un cambio.")
  .refine(validTargetRange, { message: "La fecha objetivo no puede ser anterior al inicio.", path: ["targetDate"] });
export type UpdateGoalInput = z.input<typeof updateGoalSchema>;
export type ParsedUpdateGoalInput = z.output<typeof updateGoalSchema>;

export const setGoalStatusSchema = z.object({ id: goalId, action: z.enum(["complete", "archive", "reopen"]) });
export type SetGoalStatusInput = z.infer<typeof setGoalStatusSchema>;

export const listGoalsSchema = z.object({ workspaceId, includeArchived: z.boolean().optional().default(false) });
export const listMilestonesSchema = z.object({ workspaceId, goalIds: z.array(goalId).max(500).optional() });

export const createMilestoneSchema = z.object({
  workspaceId,
  goalId,
  title: z.string().trim().min(1, "Escribe un título para el hito.").max(GOAL_MILESTONE_TITLE_MAX, `Usa como máximo ${GOAL_MILESTONE_TITLE_MAX} caracteres.`),
  dueDate: date.nullable().optional().default(null),
  position: z.number().finite("La posición debe ser finita.").optional().default(0),
});
export type CreateMilestoneInput = z.input<typeof createMilestoneSchema>;
export type ParsedCreateMilestoneInput = z.output<typeof createMilestoneSchema>;

export const updateMilestoneSchema = z.object({
  id: milestoneId,
  title: z.string().trim().min(1, "Escribe un título para el hito.").max(GOAL_MILESTONE_TITLE_MAX, `Usa como máximo ${GOAL_MILESTONE_TITLE_MAX} caracteres.`).optional(),
  dueDate: date.nullable().optional(),
  position: z.number().finite("La posición debe ser finita.").optional(),
}).refine(value => Object.keys(value).some(key => key !== "id"), "Indica al menos un cambio.");
export type UpdateMilestoneInput = z.input<typeof updateMilestoneSchema>;

export const milestoneIdSchema = milestoneId;
