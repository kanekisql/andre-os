import { useQueryClient } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2, CircleDashed, CircleHelp, TrendingUp, XCircle } from "lucide-react";
import { Button, Card, CardHeader } from "@/components/ui";
import { useGamification } from "@/features/gamification/hooks/useGamification";
import type { DayStatus } from "@/features/gamification/lib/gamification";
import { useProfile } from "@/features/profile/hooks/useProfile";

const DAYS = ["L", "M", "X", "J", "V", "S", "D"] as const;

const STATUS_VIEW: Record<DayStatus, { label: string; Icon: typeof CheckCircle2 }> = {
  success: { label: "Éxito", Icon: CheckCircle2 },
  failed: { label: "Fallido", Icon: XCircle },
  gray: { label: "Gris: sin prioridades", Icon: CircleDashed },
  open: { label: "Abierto", Icon: CircleHelp },
  future: { label: "Futuro", Icon: CalendarClock },
};

function formatAccessibleDate(date: string): string {
  return new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00.000Z`)).replace(",", "");
}

export function WeeklyProgressCard() {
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
    ? "No se pudieron cargar las tareas para el progreso semanal."
    : "No se pudieron cargar las prioridades para el progreso semanal.";

  return (
    <Card>
      <CardHeader title="Progreso semanal" icon={TrendingUp} />
      {gamification.isLoading ? (
        <div className="grid gap-3" role="status" aria-label="Cargando progreso semanal">
          <div className="h-28 animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />
          <div className="h-4 w-40 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
        </div>
      ) : gamification.isError ? (
        <div className="grid gap-3" role="alert">
          <p className="text-sm text-muted">{errorMessage}</p>
          <Button type="button" variant="secondary" onClick={retry}>Reintentar</Button>
        </div>
      ) : (
        <>
          <ol className="grid grid-cols-7 gap-1.5" aria-label="Estado de cada día de esta semana">
            {gamification.week.days.map((day, index) => {
              const status = STATUS_VIEW[day.status];
              const Icon = status.Icon;
              const isToday = day.date === gamification.today;
              const dateLabel = formatAccessibleDate(day.date);
              const priorityProgress = day.total > 0 ? `, ${day.completed} de ${day.total} prioridades completadas` : "";
              return (
                <li
                  key={day.date}
                  aria-label={`${dateLabel}, ${status.label}${priorityProgress}`}
                  aria-current={isToday ? "date" : undefined}
                  className={`grid min-w-0 justify-items-center gap-1 rounded-lg border px-0.5 py-2 text-center ${isToday ? "border-brand bg-brand/10 text-brand ring-1 ring-brand/30" : "border-line bg-surface-2 text-muted"}`}
                >
                  <span className="text-[11px] font-semibold" aria-hidden="true">{DAYS[index]}</span>
                  <Icon className="size-4" aria-hidden="true" />
                  <span className="sr-only">{status.label}</span>
                  {day.total > 0 && <span className="text-[10px] leading-tight">{day.completed}/{day.total}</span>}
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-sm font-medium text-ink">{gamification.week.successCount} de 5 días exitosos esta semana</p>
        </>
      )}
    </Card>
  );
}
