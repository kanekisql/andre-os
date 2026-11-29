// Reemplazar con `supabase gen types typescript` tras aplicar las migraciones
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
export interface Database {
  public: {
    Tables: {
      profiles: { Row: { id: string; display_name: string; timezone: string; locale: string; default_workspace_id: string | null; created_at: string; updated_at: string }; Insert: { id: string; display_name: string; timezone?: string; locale?: string; default_workspace_id?: string | null; created_at?: string; updated_at?: string }; Update: { id?: string; display_name?: string; timezone?: string; locale?: string; default_workspace_id?: string | null; created_at?: string; updated_at?: string }; Relationships: [] };
      workspaces: { Row: { id: string; name: string; kind: "personal" | "shared"; created_by: string; created_at: string; updated_at: string }; Insert: { id?: string; name: string; kind: "personal" | "shared"; created_by: string; created_at?: string; updated_at?: string }; Update: { id?: string; name?: string; kind?: "personal" | "shared"; created_by?: string; created_at?: string; updated_at?: string }; Relationships: [] };
      workspace_members: { Row: { workspace_id: string; user_id: string; role: "owner" | "admin" | "member" | "viewer"; created_at: string }; Insert: { workspace_id: string; user_id: string; role: "owner" | "admin" | "member" | "viewer"; created_at?: string }; Update: { workspace_id?: string; user_id?: string; role?: "owner" | "admin" | "member" | "viewer"; created_at?: string }; Relationships: [] };
      inbox_items: { Row: { id: string; workspace_id: string; created_by: string; content: string; source: "text" | "voice"; created_at: string; updated_at: string }; Insert: { id?: string; workspace_id: string; created_by?: string; content: string; source?: "text" | "voice"; created_at?: string; updated_at?: string }; Update: { id?: string; workspace_id?: string; created_by?: string; content?: string; source?: "text" | "voice"; created_at?: string; updated_at?: string }; Relationships: [] };
    };
    Views: Record<string, never>; Functions: Record<string, never>; Enums: Record<string, never>; CompositeTypes: Record<string, never>;
  };
}
