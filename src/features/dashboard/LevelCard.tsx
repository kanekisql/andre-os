import { useQueryClient } from "@tanstack/react-query";
import { Zap } from "lucide-react";
import { Button, Card, CardHeader } from "@/components/ui";
import { useGamification } from "@/features/gamification/hooks/useGamification";
import { useProfile } from "@/features/profile/hooks/useProfile";

const WEEK_TARGET = 5;

export function LevelCard() {
  const queryClient = useQueryClient();
  const profile = useProfile();
  const workspaceId = profile.data?.default_workspace_id ?? "";
  const gamification = useGamification();

  function retry() {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["profile"] }),
      queryClient.invalidateQueries({ queryKey: ["tasks", workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ["priorities", workspaceId] }),
    ]);
  }

  const errorMessage = gamification.tasksError
    ? "No se pudieron cargar las tareas para calcular el nivel y el XP."
    : "No se pudieron cargar las prioridades para calcular el nivel y el XP.";

  return (
    <Card>
      <CardHeader title="Nivel y experiencia" icon={Zap} />
      {gamification.isLoading ? (
        <div className="grid gap-3" role="status" aria-label="Cargando nivel y experiencia">
          <div className="h-10 w-32 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
          <div className="h-2 w-full animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
          <div className="h-4 w-48 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
        </div>
      ) : gamification.isError ? (
        <div className="grid gap-3" role="alert">
          <p className="text-sm text-muted">{errorMessage}</p>
          <Button type="button" variant="secondary" onClick={retry}>Reintentar</Button>
        </div>
      ) : (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-3xl font-semibold text-ink">Nivel {gamification.level.level}</span>
            <span className="text-sm font-medium text-muted">{gamification.xp} XP totales</span>
          </div>
          <div
            role="progressbar"
            aria-label="Días exitosos para alcanzar el objetivo semanal"
            aria-valuemin={0}
            aria-valuemax={WEEK_TARGET}
            aria-valuenow={Math.min(gamification.level.currentWeek.successCount, WEEK_TARGET)}
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand to-accent transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${Math.min(100, (gamification.level.currentWeek.successCount / WEEK_TARGET) * 100)}%` }}
            />
          </div>
          <p className="mt-3 text-sm text-ink">
            {gamification.level.currentWeek.successCount} de {WEEK_TARGET} días esta semana · faltan {gamification.level.currentWeek.daysLeft} días
          </p>
          <p className="mt-1 text-xs text-muted">El nivel se evalúa al cerrar la semana (domingo)</p>
          <p className="mt-3 text-xs text-muted">Semanas superadas: {gamification.level.successfulWeeks}</p>
        </>
      )}
    </Card>
  );
}
