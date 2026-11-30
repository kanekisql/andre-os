import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { AppError } from "@/lib/errors/AppError";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
function client() { if (!supabase) throw new AppError("config_missing", "Falta configurar la conexión con el servicio."); return supabase; }
export const authService = {
  async signIn(email: string, password: string): Promise<{ user: User; session: Session }> { const { data, error } = await client().auth.signInWithPassword({ email, password }); if (error) throw mapSupabaseError(error); if (!data.user || !data.session) throw new AppError("auth_missing_session", "No se pudo iniciar sesión."); return data; },
  async signUp(input: { email: string; password: string; displayName: string }) { const { data, error } = await client().auth.signUp({ email: input.email, password: input.password, options: { data: { display_name: input.displayName }, emailRedirectTo: `${window.location.origin}/auth/callback` } }); if (error) throw mapSupabaseError(error); return data; },
  async requestPasswordReset(email: string) { const { error } = await client().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback` }); if (error) throw mapSupabaseError(error); },
  async updatePassword(password: string) { const { error } = await client().auth.updateUser({ password }); if (error) throw mapSupabaseError(error); },
  async signOut() { const { error } = await client().auth.signOut(); if (error) throw mapSupabaseError(error); },
};
