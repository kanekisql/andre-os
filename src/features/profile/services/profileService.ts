import { supabase } from "@/lib/supabase";
import { AppError } from "@/lib/errors/AppError";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import type { Profile } from "@/features/profile/types";
export const profileService={async getMyProfile(userId:string):Promise<Profile>{if(!supabase)throw new AppError("config_missing","Falta configurar la conexión.");const {data,error}=await supabase.from("profiles").select("id, display_name, timezone, locale, default_workspace_id, created_at, updated_at").eq("id",userId).single();if(error){if(error.code==="PGRST116")throw new AppError("profile_not_ready","Tu perfil aún no está listo",{cause:error,retryable:true});throw mapSupabaseError(error);}if(!data||!data.default_workspace_id)throw new AppError("profile_not_ready","Tu perfil aún no está listo",{retryable:true});return data;}};
