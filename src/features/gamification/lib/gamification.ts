import {
  LEVEL_WEEK_TARGET,
  XP_PER_PRIORITY,
  XP_PER_SUCCESS_DAY,
  XP_PER_TASK,
} from "../constants";
import { addDays, diffInDays, toLocalDate, weekDates, weekStart } from "./localDates";

export interface PriorityRecord {
  id?: string;
  date: string;
  completedAt: string | null;
}

export type DayStatus = "future" | "open" | "success" | "failed" | "gray";

export interface DaySummary {
  date: string;
  status: DayStatus;
  completed: number;
  total: number;
}

export function groupPrioritiesByDate(records: PriorityRecord[]): Map<string, PriorityRecord[]> {
  const grouped = new Map<string, PriorityRecord[]>();
  const seen = new Set<string>();
  for (const record of records) {
    if (record.id !== undefined) {
      if (seen.has(record.id)) continue;
      seen.add(record.id);
    }
    const day = grouped.get(record.date);
    if (day) day.push(record);
    else grouped.set(record.date, [record]);
  }
  return grouped;
}

function isCompletedOnTime(record: PriorityRecord, timeZone: string): boolean {
  return record.completedAt !== null && toLocalDate(record.completedAt, timeZone) <= record.date;
}

export function getDayStatus(input: {
  date: string;
  today: string;
  priorities: PriorityRecord[];
  timeZone: string;
}): DayStatus {
  const { date, today, priorities, timeZone } = input;
  if (date > today) return "future";
  const records = groupPrioritiesByDate(priorities).get(date) ?? [];
  if (date === today) {
    if (records.length > 0 && records.every((record) => isCompletedOnTime(record, timeZone))) return "success";
    return "open";
  }
  if (records.length === 0) return "gray";
  return records.every((record) => isCompletedOnTime(record, timeZone)) ? "success" : "failed";
}

function summarizeDay(date: string, today: string, priorities: PriorityRecord[], timeZone: string): DaySummary {
  const records = groupPrioritiesByDate(priorities).get(date) ?? [];
  const completed = records.filter((record) => isCompletedOnTime(record, timeZone)).length;
  return { date, status: getDayStatus({ date, today, priorities, timeZone }), completed, total: records.length };
}

export function getWeekSummary(input: {
  weekStartDate: string;
  today: string;
  priorities: PriorityRecord[];
  timeZone: string;
}): { days: DaySummary[]; successCount: number; closed: boolean } {
  const { weekStartDate, today, priorities, timeZone } = input;
  const dates = weekDates(weekStartDate);
  const days = dates.map((date) => summarizeDay(date, today, priorities, timeZone));
  const successCount = days.filter((day) => day.status === "success").length;
  return { days, successCount, closed: dates[6] < today };
}

function successfulDayDates(priorities: PriorityRecord[], today: string, timeZone: string): string[] {
  const dates = [...new Set(priorities.map((record) => record.date))].filter((date) => date <= today);
  return dates.filter((date) => getDayStatus({ date, today, priorities, timeZone }) === "success");
}

export function getStreak(input: {
  priorities: PriorityRecord[];
  today: string;
  timeZone: string;
}): { current: number; longest: number } {
  const { priorities, today, timeZone } = input;
  if (priorities.length === 0) return { current: 0, longest: 0 };
  const successfulDates = new Set(successfulDayDates(priorities, today, timeZone));
  const earliest = priorities.reduce((minimum, record) => record.date < minimum ? record.date : minimum, priorities[0].date);
  let current = 0;
  let cursor = getDayStatus({ date: today, today, priorities, timeZone }) === "success" ? today : addDays(today, -1);
  while (cursor >= earliest && successfulDates.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  const ordered = [...successfulDates].sort();
  let longest = 0;
  let run = 0;
  let previous: string | undefined;
  for (const date of ordered) {
    run = previous !== undefined && diffInDays(previous, date) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  return { current, longest };
}

export function getLevel(input: {
  priorities: PriorityRecord[];
  today: string;
  timeZone: string;
}): {
  level: number;
  closedWeeksCounted: number;
  successfulWeeks: number;
  currentWeek: { successCount: number; target: number; daysLeft: number };
} {
  const { priorities, today, timeZone } = input;
  const currentStart = weekStart(today);
  const currentWeek = getWeekSummary({ weekStartDate: currentStart, today, priorities, timeZone });
  const earliest = priorities.length > 0
    ? weekStart(priorities.reduce((minimum, record) => record.date < minimum ? record.date : minimum, priorities[0].date))
    : currentStart;
  let closedWeeksCounted = 0;
  let successfulWeeks = 0;
  for (let start = earliest; start < currentStart; start = addDays(start, 7)) {
    const summary = getWeekSummary({ weekStartDate: start, today, priorities, timeZone });
    if (summary.closed) {
      closedWeeksCounted += 1;
      if (summary.successCount >= LEVEL_WEEK_TARGET) successfulWeeks += 1;
    }
  }
  return {
    level: 1 + successfulWeeks,
    closedWeeksCounted,
    successfulWeeks,
    currentWeek: {
      successCount: currentWeek.successCount,
      target: LEVEL_WEEK_TARGET,
      daysLeft: Math.max(0, diffInDays(today, addDays(currentStart, 6))),
    },
  };
}

export function getXp(input: {
  completedTasks: number;
  completedPriorities: number;
  successDays: number;
}): number {
  return input.completedTasks * XP_PER_TASK
    + input.completedPriorities * XP_PER_PRIORITY
    + input.successDays * XP_PER_SUCCESS_DAY;
}

export function getXpFromHistory(input: {
  completedTaskCount: number;
  priorities: PriorityRecord[];
  today: string;
  timeZone: string;
}): number {
  const uniquePriorities = [...groupPrioritiesByDate(input.priorities).values()].flat();
  const completedPriorities = uniquePriorities.filter((record) => isCompletedOnTime(record, input.timeZone)).length;
  const successDays = successfulDayDates(input.priorities, input.today, input.timeZone).length;
  return getXp({ completedTasks: input.completedTaskCount, completedPriorities, successDays });
}

export function levelProgress(input: {
  priorities: PriorityRecord[];
  today: string;
  timeZone: string;
}): { successCount: number; target: number; daysLeft: number } {
  return getLevel(input).currentWeek;
}

