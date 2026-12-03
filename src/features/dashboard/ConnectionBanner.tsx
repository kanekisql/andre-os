import { Database } from "lucide-react";
import { Badge } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/supabase";

/** El badge indica únicamente la presencia de variables, no una conexión verificada. */
export function ConnectionBanner() {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-4 py-3" title="El badge solo indica si las variables de Supabase están presentes; no verifica la conexión.">
      <Database className="size-4 text-muted" aria-hidden />
      <p className="text-xs text-muted">
        La Bandeja y el perfil ya usan Supabase. Prioridades, progreso semanal, nivel, objetivos, hábitos y logros
        siguen en vista previa y aún no tienen datos.
      </p>
      <Badge tone={isSupabaseConfigured ? "success" : "warning"} className="ml-auto">
        {isSupabaseConfigured ? "Variables de Supabase detectadas" : "Variables de Supabase no detectadas"}
      </Badge>
    </div>
  );
}
