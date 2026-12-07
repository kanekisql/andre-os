import { ListChecks } from "lucide-react";
import { StatCard } from "@/components/ui";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useInboxCount } from "@/features/inbox/hooks/useInboxCount";

// En la Fase 4 contará tareas pendientes y en proceso, manteniendo la distinción entre ideas y tareas. Completadas, Atrasadas y Racha dependen de tareas, fechas límite y prioridades (Fases 3-4).
export function PendingIdeasStat() {
  const profile = useProfile();
  const workspaceId = profile.data?.default_workspace_id ?? "";
  const count = useInboxCount(workspaceId);

  if (profile.isPending || (Boolean(workspaceId) && count.isPending)) {
    return <StatCard label="Pendientes" value={null} hint="Cargando…" icon={ListChecks} />;
  }

  if (profile.isError || count.isError) {
    return <StatCard label="Pendientes" value={null} hint="No se pudo cargar" icon={ListChecks} />;
  }

  if (!workspaceId) {
    return <StatCard label="Pendientes" value={null} hint="Perfil sin espacio asignado" icon={ListChecks} />;
  }

  const value = count.data ?? 0;
  const hint = value === 1 ? "idea en tu bandeja" : "ideas en tu bandeja";
  return <StatCard label="Pendientes" value={value} hint={hint} icon={ListChecks} />;
}
