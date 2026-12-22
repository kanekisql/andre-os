import { AppError } from "@/lib/errors/AppError";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { supabase } from "@/lib/supabase";
import { addPrioritySchema, listPrioritiesSchema, removePrioritySchema, reorderPrioritiesSchema, type AddPriorityInput, type ListPrioritiesInput, type ReorderPrioritiesInput } from "@/features/priorities/schemas/prioritySchemas";
import type { DailyPriority } from "@/features/priorities/types";

const columns = "id, task_id, priority_date, slot, created_at";
interface PriorityRow { id: string; task_id: string; priority_date: string; slot: number; created_at: string; }
interface PriorityInsert { workspace_id: string; task_id: string; priority_date: string; slot: number; }

function client() {
  if (!supabase) throw new AppError("config_missing", "Falta configurar la conexión.");
  return supabase;
}

function mapRow(row: PriorityRow): DailyPriority {
  return { id: row.id, taskId: row.task_id, date: row.priority_date, slot: row.slot, createdAt: row.created_at };
}

function field(error: unknown, key: string): string {
  if (typeof error !== "object" || error === null || !(key in error)) return "";
  return String((error as Record<string, unknown>)[key] ?? "").toLowerCase();
}

function mutationError(error: unknown): AppError {
  const code = field(error, "code");
  const detail = `${field(error, "constraint")} ${field(error, "details")} ${field(error, "message")}`;
  if (code === "23505" && detail.includes("task")) return new AppError("priority_duplicate", "Esa tarea ya es una prioridad de este día.", { cause: error });
  if (code === "23505") return new AppError("priority_conflict", "Ese lugar ya fue ocupado. Actualiza e inténtalo de nuevo.", { cause: error });
  if (code === "23514" && /completad|priorizar una tarea/.test(detail)) return new AppError("priority_task_done", "No se puede priorizar una tarea completada.", { cause: error });
  return mapSupabaseError(error);
}

async function readDay(workspaceId: string, date: string): Promise<PriorityRow[]> {
  const { data, error } = await client().from("daily_priorities").select(columns)
    .eq("workspace_id", workspaceId).eq("priority_date", date).order("slot", { ascending: true });
  if (error) throw mapSupabaseError(error);
  return (data ?? []) as unknown as PriorityRow[];
}

async function insertRows(rows: PriorityInsert[]): Promise<PriorityRow[]> {
  if (rows.length === 0) return [];
  const { data, error } = await client().from("daily_priorities").insert(rows).select(columns);
  if (error) throw mutationError(error);
  return (data ?? []) as unknown as PriorityRow[];
}

export const priorityService = {
  async listPriorities(workspaceId: string, fromDate: string, toDate: string): Promise<DailyPriority[]> {
    const parsed: ListPrioritiesInput = listPrioritiesSchema.parse({ workspaceId, fromDate, toDate });
    const { data, error } = await client().from("daily_priorities").select(columns)
      .eq("workspace_id", parsed.workspaceId).gte("priority_date", parsed.fromDate).lte("priority_date", parsed.toDate)
      .order("priority_date", { ascending: true }).order("slot", { ascending: true });
    if (error) throw mapSupabaseError(error);
    return ((data ?? []) as unknown as PriorityRow[]).map(mapRow);
  },

  async addPriority(input: AddPriorityInput): Promise<DailyPriority> {
    const parsed = addPrioritySchema.parse(input);
    const day = await readDay(parsed.workspaceId, parsed.date);
    if (day.length >= 3) throw new AppError("priorities_full", "Ya tienes tres prioridades para este día.");
    const occupied = new Set(day.map(priority => priority.slot));
    const slot = parsed.slot ?? [1, 2, 3].find(candidate => !occupied.has(candidate));
    if (slot === undefined) throw new AppError("priorities_full", "Ya tienes tres prioridades para este día.");
    const [created] = await insertRows([{ workspace_id: parsed.workspaceId, task_id: parsed.taskId, priority_date: parsed.date, slot }]);
    if (!created) throw new AppError("unknown_error", "No se pudo guardar la prioridad.", { retryable: true });
    return mapRow(created);
  },

  async removePriority(id: string): Promise<void> {
    const parsedId = removePrioritySchema.parse(id);
    const { data, error } = await client().from("daily_priorities").delete().eq("id", parsedId).select("id");
    if (error) throw mapSupabaseError(error);
    if (!data?.length) throw new AppError("delete_not_allowed", "No se pudo eliminar la prioridad. Puede que ya no exista o no tengas permiso.");
  },

  async reorderPriorities(input: ReorderPrioritiesInput): Promise<DailyPriority[]> {
    const parsed = reorderPrioritiesSchema.parse(input);
    const original = await readDay(parsed.workspaceId, parsed.date);
    const byId = new Map(original.map(row => [row.id, row]));
    if (parsed.orderedIds.length !== original.length || parsed.orderedIds.some(id => !byId.has(id))) {
      throw new AppError("priority_reorder_invalid", "La lista de prioridades cambió. Actualiza e inténtalo de nuevo.");
    }
    const restore = async (): Promise<boolean> => {
      try {
        await insertRows(original.map(row => ({ workspace_id: parsed.workspaceId, task_id: row.task_id, priority_date: row.priority_date, slot: row.slot })));
        return true;
      } catch { return false; }
    };
    const { error: deleteError } = await client().from("daily_priorities").delete()
      .eq("workspace_id", parsed.workspaceId).eq("priority_date", parsed.date);
    if (deleteError) throw mapSupabaseError(deleteError);
    try {
      const rows = await insertRows(parsed.orderedIds.map((id, index) => {
        const row = byId.get(id)!;
        return { workspace_id: parsed.workspaceId, task_id: row.task_id, priority_date: parsed.date, slot: index + 1 };
      }));
      return rows.map(mapRow).sort((a, b) => a.slot - b.slot);
    } catch (error) {
      const restored = await restore();
      if (!restored) throw new AppError("priority_reorder_restore_failed", "No se pudo reordenar ni restaurar las prioridades. Actualiza la lista y revisa el día.", { cause: error });
      throw new AppError("priority_reorder_failed", "No se pudo reordenar. Se restauró el orden anterior; actualiza e inténtalo de nuevo.", { cause: error });
    }
  },
};
