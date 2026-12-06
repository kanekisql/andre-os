import { supabase } from "@/lib/supabase";
import { AppError } from "@/lib/errors/AppError";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { createInboxItemSchema, updateInboxItemSchema, workspaceIdSchema, type CreateInboxItemInput } from "@/features/inbox/schemas/inboxSchemas";
import type { InboxCursor, InboxItem, InboxPageData } from "@/features/inbox/types";
import { INBOX_PAGE_SIZE } from "@/features/inbox/constants";
export const inboxColumns="id, workspace_id, content, source, created_at";
export function escapePostgrestValue(value:string){return `"${value.replace(/\\/g,"\\\\").replace(/"/g,"\\\"")}"`;}
export function createCursorFilter(cursor:InboxCursor){return `created_at.lt.${escapePostgrestValue(cursor.createdAt)},and(created_at.eq.${escapePostgrestValue(cursor.createdAt)},id.lt.${escapePostgrestValue(cursor.id)})`;}
function client(){if(!supabase)throw new AppError("config_missing","Falta configurar la conexión.");return supabase;}
export const inboxService={
 async countInboxItems({workspaceId}:{workspaceId:string}):Promise<number>{const parsed=workspaceIdSchema.parse(workspaceId);const {count,error}=await client().from("inbox_items").select("id",{count:"exact",head:true}).eq("workspace_id",parsed);if(error)throw mapSupabaseError(error);return count??0;},
 async listInboxItems({workspaceId,limit=INBOX_PAGE_SIZE,cursor}:{workspaceId:string;limit?:number;cursor?:InboxCursor}):Promise<InboxPageData>{let query=client().from("inbox_items").select(inboxColumns).eq("workspace_id",workspaceId);if(cursor)query=query.or(createCursorFilter(cursor));const {data,error}=await query.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(limit+1);if(error)throw mapSupabaseError(error);const rows=(data??[]) as InboxItem[];const hasMore=rows.length>limit;const items=hasMore?rows.slice(0,limit):rows;const last=items.at(-1);return {items,nextCursor:hasMore&&last?{createdAt:last.created_at,id:last.id}:null};},
 async createInboxItem(input:CreateInboxItemInput):Promise<InboxItem>{const parsed=createInboxItemSchema.parse(input);const {data,error}=await client().from("inbox_items").insert({workspace_id:parsed.workspaceId,content:parsed.content,source:parsed.source}).select(inboxColumns).single();if(error)throw mapSupabaseError(error);return data as InboxItem;},
 async update(id:string,content:string):Promise<InboxItem>{const parsed=updateInboxItemSchema.parse({id,content});const {data,error}=await client().from("inbox_items").update({content:parsed.content}).eq("id",parsed.id).select(inboxColumns).single();if(error){if(error.code==="PGRST116")throw new AppError("update_not_allowed","No se pudo guardar el cambio. Puede que la idea ya no exista o no tengas permiso.",{cause:error});throw mapSupabaseError(error);}return data as InboxItem;},
 async deleteInboxItem(id:string):Promise<void>{const {data,error}=await client().from("inbox_items").delete().eq("id",id).select("id");if(error)throw mapSupabaseError(error);if(!data?.length)throw new AppError("delete_not_allowed","No se pudo eliminar el elemento. Puede que ya no exista o no tengas permiso.");},
};
