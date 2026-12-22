import type { Goal, GoalMilestone } from "@/features/goals/types";
import type { Task } from "@/features/tasks/types";

export type GoalProgressSource = "milestones" | "tasks" | "none";

export interface GoalProgress {
  percent: number;
  source: GoalProgressSource;
  done: number;
  total: number;
}

export type GoalReminderKind = "overdue" | "due_soon" | "no_progress";

export interface GoalReminder {
  type: GoalReminderKind;
  daysRemaining: number | null;
}

export function getGoalProgress({ milestones, tasks }: { milestones: GoalMilestone[]; tasks: Task[] }): GoalProgress {
  if (milestones.length > 0) {
    const done = milestones.filter(milestone => milestone.done).length;
    return { percent: Math.round((done / milestones.length) * 100), source: "milestones", done, total: milestones.length };
  }
  if (tasks.length > 0) {
    const done = tasks.filter(task => task.status === "done").length;
    return { percent: Math.round((done / tasks.length) * 100), source: "tasks", done, total: tasks.length };
  }
  return { percent: 0, source: "none", done: 0, total: 0 };
}

export function daysRemaining(targetDate: string | null, today: string): number | null {
  const target = parseDate(targetDate);
  const current = parseDate(today);
  if (target === null || current === null) return null;
  return Math.round((target - current) / 86_400_000);
}

export function getGoalReminder({
  goal,
  today,
  progress,
}: {
  goal: Pick<Goal, "status" | "targetDate"> & Partial<Pick<Goal, "startDate">>;
  today: string;
  progress?: Pick<GoalProgress, "percent">;
}): GoalReminder | null {
  if (goal.status !== "active") return null;
  const remaining = daysRemaining(goal.targetDate, today);
  if (remaining !== null && remaining < 0) return { type: "overdue", daysRemaining: remaining };
  if (remaining !== null && remaining <= 7) return { type: "due_soon", daysRemaining: remaining };
  const daysSinceStart = goal.startDate ? daysRemaining(goal.startDate, today) : null;
  if (progress?.percent === 0 && daysSinceStart !== null && daysSinceStart <= -7) {
    return { type: "no_progress", daysRemaining: remaining };
  }
  return null;
}

function parseDate(value: string | null): number | null {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return null;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > monthDays[month - 1]) return null;
  const utcDate = new Date(0);
  utcDate.setUTCHours(0, 0, 0, 0);
  utcDate.setUTCFullYear(year, month - 1, day);
  return utcDate.getTime();
}
