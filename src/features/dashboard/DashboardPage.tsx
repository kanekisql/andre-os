import { AlertCircle, CheckCircle2, Flame, ListChecks } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/ui";
import { useGamification } from "@/features/gamification/hooks/useGamification";
import { useInboxCount } from "@/features/inbox/hooks/useInboxCount";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import { formatLongDate, getGreeting } from "@/lib/date";
import { AchievementsCard } from "./AchievementsCard";
import { CaptureIdeaCard } from "./CaptureIdeaCard";
import { ConnectionBanner } from "./ConnectionBanner";
import { DailyPrioritiesCard } from "./DailyPrioritiesCard";
import { GoalsCard } from "./GoalsCard";
import { HabitsCard } from "./HabitsCard";
import { LevelCard } from "./LevelCard";
import { NextActionCard } from "./NextActionCard";
import { WeeklyProgressCard } from "./WeeklyProgressCard";

export function DashboardPage() {
  const now = new Date();
  const queryClient = useQueryClient();
  const profile = useProfile();
  const workspaceId = profile.data?.default_workspace_id ?? "";
  const tasksQuery = useTasks(workspaceId);
  const inboxCount = useInboxCount(workspaceId);
  const gamification = useGamification();
  const tasksLoading = profile.isPending || (Boolean(workspaceId) && tasksQuery.isPending);
  const tasksError = profile.isError || (Boolean(workspaceId) && tasksQuery.isError);
  const retryTasks = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["profile"] }),
      queryClient.invalidateQueries({ queryKey: ["tasks", workspaceId] }),
    ]);
  };
  const retryInbox = () => { void queryClient.invalidateQueries({ queryKey: ["inbox-count", workspaceId] }); };
  const retryGamification = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["tasks", workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ["priorities", workspaceId] }),
    ]);
  };
  const inboxHint = profile.isPending || (Boolean(workspaceId) && inboxCount.isPending)
    ? "Cargando ideas de la Bandeja…"
    : profile.isError
      ? "No se pudo cargar la Bandeja."
      : !workspaceId
        ? "Bandeja sin espacio asignado"
        : inboxCount.isError
          ? "No se pudo cargar el conteo de la Bandeja."
          : `${inboxCount.data ?? 0} ${(inboxCount.data ?? 0) === 1 ? "idea" : "ideas"} en la Bandeja`;
  const taskErrorMessage = "No se pudieron cargar las tareas.";
  const streakError = tasksError || gamification.prioritiesError;
  const streakLoading = !streakError && gamification.isLoading;

  return (
    <>
      <PageHeader title={getGreeting(now)} description={formatLongDate(now)} />
      <ConnectionBanner />

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <NextActionCard />
        </div>
        <div className="lg:col-span-2">
          <CaptureIdeaCard />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Pendientes"
          value={tasksLoading || tasksError ? null : gamification.stats.pending}
          hint={inboxHint}
          loading={tasksLoading && !tasksError}
          error={tasksError ? taskErrorMessage : inboxCount.isError ? "No se pudo cargar la Bandeja." : undefined}
          onRetry={tasksError ? retryTasks : inboxCount.isError ? retryInbox : undefined}
          icon={ListChecks}
        />
        <StatCard
          label="Completadas"
          value={tasksLoading || tasksError ? null : gamification.stats.completedToday}
          hint={tasksLoading && !tasksError ? "Cargando total…" : tasksError ? "— en total" : `${gamification.stats.completedTotal} en total`}
          loading={tasksLoading && !tasksError}
          error={tasksError ? taskErrorMessage : undefined}
          onRetry={tasksError ? retryTasks : undefined}
          icon={CheckCircle2}
        />
        <StatCard
          label="Atrasadas"
          value={tasksLoading || tasksError ? null : gamification.stats.overdue}
          hint={tasksLoading && !tasksError ? "Cargando tareas…" : undefined}
          loading={tasksLoading && !tasksError}
          error={tasksError ? taskErrorMessage : undefined}
          onRetry={tasksError ? retryTasks : undefined}
          icon={AlertCircle}
        />
        <StatCard
          label="Racha actual"
          value={streakLoading || streakError ? null : gamification.streak.current}
          hint={streakLoading ? "Cargando racha…" : streakError ? undefined : `Mejor: ${gamification.streak.longest}`}
          loading={streakLoading}
          error={streakError ? (tasksError ? taskErrorMessage : "No se pudo cargar la racha.") : undefined}
          onRetry={streakError ? retryGamification : undefined}
          icon={Flame}
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <DailyPrioritiesCard />
        <WeeklyProgressCard />
        <LevelCard />
        <GoalsCard />
        <HabitsCard />
        <AchievementsCard />
      </div>
    </>
  );
}
