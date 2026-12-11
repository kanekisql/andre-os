import { useMemo } from "react";
import { usePriorities } from "@/features/priorities/hooks/usePriorities";
import { toPriorityRecords } from "@/features/priorities/lib/priorityRules";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import { isTaskOverdue } from "@/features/tasks/lib/taskDates";
import { getLevel, getStreak, getWeekSummary, getXpFromHistory } from "@/features/gamification/lib/gamification";
import { addDays, toLocalDate, weekStart } from "@/features/gamification/lib/localDates";
import { getTodayISO } from "@/lib/date";

const FALLBACK_TIME_ZONE = "UTC";

export function useGamification() {
  const profile = useProfile();
  const timeZone = profile.data?.timezone || FALLBACK_TIME_ZONE;
  const today = getTodayISO(timeZone);
  const workspaceId = profile.data?.default_workspace_id ?? "";
  const tasksQuery = useTasks(workspaceId);
  // Esta ventana usa una clave distinta a la consulta diaria de DailyPrioritiesCard.
  const prioritiesFrom = addDays(today, -179);
  const prioritiesQuery = usePriorities(workspaceId, prioritiesFrom, today);

  const derived = useMemo(() => {
    const tasks = tasksQuery.data ?? [];
    const openTasks = tasks.filter(task => task.status === "todo" || task.status === "in_progress");
    const completedTasks = tasks.filter(task => task.status === "done");
    const tasksById = new Map(tasks.map(task => [task.id, task]));
    const priorities = prioritiesQuery.isError ? [] : prioritiesQuery.data ?? [];
    const priorityRecords = toPriorityRecords(priorities, tasksById);

    return {
      stats: {
        pending: openTasks.length,
        completedToday: completedTasks.filter(task => task.completed_at !== null && toLocalDate(task.completed_at, timeZone) === today).length,
        completedTotal: completedTasks.length,
        overdue: openTasks.filter(task => isTaskOverdue(task, today)).length,
      },
      streak: getStreak({ priorities: priorityRecords, today, timeZone }),
      week: getWeekSummary({ weekStartDate: weekStart(today), today, priorities: priorityRecords, timeZone }),
      level: getLevel({ priorities: priorityRecords, today, timeZone }),
      xp: getXpFromHistory({ completedTaskCount: completedTasks.length, priorities: priorityRecords, today, timeZone }),
    };
  }, [tasksQuery.data, prioritiesQuery.data, prioritiesQuery.isError, today, timeZone]);

  const tasksError = profile.isError || tasksQuery.isError;
  const prioritiesError = prioritiesQuery.isError;

  return {
    today,
    timeZone,
    ...derived,
    isLoading: profile.isPending || (Boolean(workspaceId) && (tasksQuery.isPending || prioritiesQuery.isPending)),
    isError: tasksError || prioritiesError,
    prioritiesError,
    tasksError,
  };
}
