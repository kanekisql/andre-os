import { z } from "zod";
import { GOALS_LIST_LIMIT, GOAL_MILESTONES_LIST_LIMIT } from "@/features/goals/constants";
import { createGoalSchema, createMilestoneSchema, listGoalsSchema, listMilestonesSchema, milestoneIdSchema, setGoalStatusSchema, updateGoalSchema, updateMilestoneSchema, type CreateGoalInput, type CreateMilestoneInput, type SetGoalStatusInput, type UpdateGoalInput, type UpdateMilestoneInput } from "@/features/goals/schemas/goalSchemas";
import type { Goal, GoalMilestone } from "@/features/goals/types";
import { AppError } from "@/lib/errors/AppError";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { supabase } from "@/lib/supabase";
import type { Tables } from "@/types/database";

export const goalColumns = "id, workspace_id, created_by, title, description, category, start_date, target_date, status, completed_at, archived_at, created_at, updated_at";
export const goalMilestoneColumns = "id, goal_id, workspace_id, created_by, title, due_date, done, done_at, position, created_at, updated_at";
type GoalRow = Tables<"goals">;
type GoalMilestoneRow = Tables<"goal_milestones">;
const workspaceIdSchema = z.string().uuid("El espacio no es válido.");

function client() {
  if (!supabase) throw new AppError("config_missing", "Falta configurar la conexión.");
  return supabase;
}

function mapGoal(row: GoalRow): Goal {
  return {
    id: row.id, workspaceId: row.workspace_id, createdBy: row.created_by, title: row.title,
    description: row.description, category: row.category as Goal["category"], startDate: row.start_date,
    targetDate: row.target_date, status: row.status as Goal["status"], completedAt: row.completed_at,
    archivedAt: row.archived_at, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

function mapMilestone(row: GoalMilestoneRow): GoalMilestone {
  return {
    id: row.id, goalId: row.goal_id, workspaceId: row.workspace_id, createdBy: row.created_by,
    title: row.title, dueDate: row.due_date, done: row.done, doneAt: row.done_at, position: row.position,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

function mutationError(error: unknown, operation: "guardar" | "eliminar", kind: "objetivo" | "hito"): never {
  if (typeof error === "object" && error !== null && "code" in error) {
    if (error.code === "PGRST116") throw new AppError(`${operation}_not_allowed`, `No se pudo ${operation} el ${kind}. Puede que ya no exista o no tengas permiso.`, { cause: error });
    if (error.code === "23514") throw new AppError("goal_invalid", "Revisa los datos y fechas del objetivo o hito.", { cause: error });
  }
  throw mapSupabaseError(error);
}

export const goalService = {
  async listGoals(workspaceId: string, options: { includeArchived?: boolean } = {}): Promise<Goal[]> {
    const parsed = listGoalsSchema.parse({ workspaceId, ...options });
    let query = client().from("goals").select(goalColumns).eq("workspace_id", parsed.workspaceId);
    if (!parsed.includeArchived) query = query.neq("status", "archived");
    const { data, error } = await query.order("target_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true }).limit(GOALS_LIST_LIMIT);
    if (error) throw mapSupabaseError(error);
    return ((data ?? []) as unknown as GoalRow[]).map(mapGoal);
  },

  async createGoal(input: CreateGoalInput): Promise<Goal> {
    const parsed = createGoalSchema.parse(input);
    const insert = {
      workspace_id: parsed.workspaceId, title: parsed.title, description: parsed.description ?? null,
      category: parsed.category, start_date: parsed.startDate, target_date: parsed.targetDate,
    };
    const { data, error } = await client().from("goals").insert(insert).select(goalColumns).single();
    if (error) mutationError(error, "guardar", "objetivo");
    return mapGoal(data as unknown as GoalRow);
  },

  async updateGoal(workspaceId: string, input: UpdateGoalInput): Promise<Goal> {
    const parsedWorkspace = workspaceIdSchema.parse(workspaceId);
    const parsed = updateGoalSchema.parse(input);
    const update: { title?: string; description?: string | null; category?: string; start_date?: string; target_date?: string | null } = {};
    if (parsed.title !== undefined) update.title = parsed.title;
    if (parsed.description !== undefined) update.description = parsed.description;
    if (parsed.category !== undefined) update.category = parsed.category;
    if (parsed.startDate !== undefined) update.start_date = parsed.startDate;
    if (parsed.targetDate !== undefined) update.target_date = parsed.targetDate;
    const { data, error } = await client().from("goals").update(update).eq("workspace_id", parsedWorkspace).eq("id", parsed.id).select(goalColumns).single();
    if (error) mutationError(error, "guardar", "objetivo");
    return mapGoal(data as unknown as GoalRow);
  },

  async setGoalStatus(workspaceId: string, input: SetGoalStatusInput): Promise<Goal> {
    const parsedWorkspace = workspaceIdSchema.parse(workspaceId);
    const parsed = setGoalStatusSchema.parse(input);
    const status = parsed.action === "complete" ? "completed" : parsed.action === "archive" ? "archived" : "active";
    const { data, error } = await client().from("goals").update({ status }).eq("workspace_id", parsedWorkspace).eq("id", parsed.id).select(goalColumns).single();
    if (error) mutationError(error, "guardar", "objetivo");
    return mapGoal(data as unknown as GoalRow);
  },

  async deleteGoal(workspaceId: string, id: string): Promise<void> {
    const parsedWorkspace = workspaceIdSchema.parse(workspaceId);
    const parsedId = setGoalStatusSchema.shape.id.parse(id);
    const { data, error } = await client().from("goals").delete().eq("workspace_id", parsedWorkspace).eq("id", parsedId).select("id");
    if (error) mutationError(error, "eliminar", "objetivo");
    if (!data?.length) throw new AppError("delete_not_allowed", "No se pudo eliminar el objetivo. Puede que ya no exista o no tengas permiso.");
  },

  async listMilestones(workspaceId: string, goalIds?: string[]): Promise<GoalMilestone[]> {
    const parsed = listMilestonesSchema.parse({ workspaceId, ...(goalIds ? { goalIds } : {}) });
    let query = client().from("goal_milestones").select(goalMilestoneColumns).eq("workspace_id", parsed.workspaceId);
    if (parsed.goalIds?.length) query = query.in("goal_id", parsed.goalIds);
    const { data, error } = await query.order("position", { ascending: true }).order("created_at", { ascending: true }).limit(GOAL_MILESTONES_LIST_LIMIT);
    if (error) throw mapSupabaseError(error);
    return ((data ?? []) as unknown as GoalMilestoneRow[]).map(mapMilestone);
  },

  async createMilestone(input: CreateMilestoneInput): Promise<GoalMilestone> {
    const parsed = createMilestoneSchema.parse(input);
    const insert = { goal_id: parsed.goalId, workspace_id: parsed.workspaceId, title: parsed.title, due_date: parsed.dueDate, position: parsed.position };
    const { data, error } = await client().from("goal_milestones").insert(insert).select(goalMilestoneColumns).single();
    if (error) mutationError(error, "guardar", "hito");
    return mapMilestone(data as unknown as GoalMilestoneRow);
  },

  async updateMilestone(workspaceId: string, input: UpdateMilestoneInput): Promise<GoalMilestone> {
    const parsedWorkspace = workspaceIdSchema.parse(workspaceId);
    const parsed = updateMilestoneSchema.parse(input);
    const update: { title?: string; due_date?: string | null; position?: number } = {};
    if (parsed.title !== undefined) update.title = parsed.title;
    if (parsed.dueDate !== undefined) update.due_date = parsed.dueDate;
    if (parsed.position !== undefined) update.position = parsed.position;
    const { data, error } = await client().from("goal_milestones").update(update).eq("workspace_id", parsedWorkspace).eq("id", parsed.id).select(goalMilestoneColumns).single();
    if (error) mutationError(error, "guardar", "hito");
    return mapMilestone(data as unknown as GoalMilestoneRow);
  },

  async toggleMilestone(workspaceId: string, id: string, done: boolean): Promise<GoalMilestone> {
    const parsedWorkspace = workspaceIdSchema.parse(workspaceId);
    const parsedId = milestoneIdSchema.parse(id);
    const { data, error } = await client().from("goal_milestones").update({ done }).eq("workspace_id", parsedWorkspace).eq("id", parsedId).select(goalMilestoneColumns).single();
    if (error) mutationError(error, "guardar", "hito");
    return mapMilestone(data as unknown as GoalMilestoneRow);
  },

  async deleteMilestone(workspaceId: string, id: string): Promise<void> {
    const parsedWorkspace = workspaceIdSchema.parse(workspaceId);
    const parsedId = milestoneIdSchema.parse(id);
    const { data, error } = await client().from("goal_milestones").delete().eq("workspace_id", parsedWorkspace).eq("id", parsedId).select("id");
    if (error) mutationError(error, "eliminar", "hito");
    if (!data?.length) throw new AppError("delete_not_allowed", "No se pudo eliminar el hito. Puede que ya no exista o no tengas permiso.");
  },
};
