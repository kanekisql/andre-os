import { AppError } from "@/lib/errors/AppError";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { supabase } from "@/lib/supabase";
import { TASKS_LIST_LIMIT } from "@/features/tasks/constants";
import { createTaskSchema, moveTaskSchema, updateTaskSchema, type CreateTaskInput, type MoveTaskInput, type UpdateTaskInput } from "@/features/tasks/schemas/taskSchemas";
import { positionBetween } from "@/features/tasks/lib/taskPosition";
import type { Task } from "@/features/tasks/types";
import { workspaceIdSchema } from "@/features/inbox/schemas/inboxSchemas";

export const taskColumns = "id, workspace_id, title, description, status, priority, due_date, completed_at, position, source_inbox_item_id, goal_id, created_at, updated_at";

function client() {
  if (!supabase) throw new AppError("config_missing", "Falta configurar la conexión.");
  return supabase;
}

function throwTaskMutationError(error: unknown, operation: "update" | "move"): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "PGRST116") {
    throw new AppError(`${operation}_not_allowed`, "No se pudo guardar el cambio. Puede que la tarea ya no exista o no tengas permiso.", { cause: error });
  }
  throw mapSupabaseError(error);
}

export const taskService = {
  async listTasks({ workspaceId }: { workspaceId: string }): Promise<Task[]> {
    const parsed = workspaceIdSchema.parse(workspaceId);
    const { data, error } = await client().from("tasks").select(taskColumns).eq("workspace_id", parsed)
      .order("position", { ascending: true }).order("created_at", { ascending: true }).limit(TASKS_LIST_LIMIT);
    if (error) throw mapSupabaseError(error);
    return (data ?? []) as unknown as Task[];
  },

  async createTask(input: CreateTaskInput): Promise<Task> {
    const parsed = createTaskSchema.parse(input);
    let taskPosition = parsed.position;
    if (taskPosition === undefined) {
      const { data, error } = await client().from("tasks").select("position").eq("workspace_id", parsed.workspaceId)
        .eq("status", parsed.status).order("position", { ascending: false }).limit(1);
      if (error) throw mapSupabaseError(error);
      const last = (data as Array<{ position: number }> | null)?.[0]?.position ?? null;
      taskPosition = positionBetween(last, null);
    }
    const insert = {
      workspace_id: parsed.workspaceId,
      title: parsed.title,
      description: parsed.description ?? null,
      status: parsed.status,
      priority: parsed.priority,
      due_date: parsed.dueDate ?? null,
      position: taskPosition,
      source_inbox_item_id: parsed.sourceInboxItemId ?? null,
      goal_id: parsed.goalId ?? null,
    };
    const { data, error } = await client().from("tasks").insert(insert).select(taskColumns).single();
    if (error) {
      if (parsed.sourceInboxItemId && typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        throw new AppError("task_already_exists", "Esta idea ya se convirtió en tarea.", { cause: error });
      }
      throw mapSupabaseError(error);
    }
    return data as unknown as Task;
  },

  async updateTask(input: UpdateTaskInput): Promise<Task> {
    const parsed = updateTaskSchema.parse(input);
    const update: { title?: string; description?: string | null; priority?: Task["priority"]; due_date?: string | null; goal_id?: string | null } = {};
    if (parsed.title !== undefined) update.title = parsed.title;
    if (parsed.description !== undefined) update.description = parsed.description;
    if (parsed.priority !== undefined) update.priority = parsed.priority;
    if (parsed.dueDate !== undefined) update.due_date = parsed.dueDate;
    if (parsed.goalId !== undefined) update.goal_id = parsed.goalId;
    const { data, error } = await client().from("tasks").update(update).eq("id", parsed.id).select(taskColumns).single();
    if (error) throwTaskMutationError(error, "update");
    return data as unknown as Task;
  },

  async moveTask(input: MoveTaskInput): Promise<Task> {
    const parsed = moveTaskSchema.parse(input);
    const { data, error } = await client().from("tasks").update({ status: parsed.status, position: parsed.position })
      .eq("id", parsed.id).select(taskColumns).single();
    if (error) throwTaskMutationError(error, "move");
    return data as unknown as Task;
  },

  async deleteTask(id: string): Promise<void> {
    const parsedId = zTaskId(id);
    const { data, error } = await client().from("tasks").delete().eq("id", parsedId).select("id");
    if (error) throw mapSupabaseError(error);
    if (!data?.length) throw new AppError("delete_not_allowed", "No se pudo eliminar la tarea. Puede que ya no exista o no tengas permiso.");
  },
};

function zTaskId(id: string): string {
  return updateTaskSchema.shape.id.parse(id);
}
