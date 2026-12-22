import type { GoalCategory, GoalStatus } from "@/features/goals/constants";

export interface Goal {
  id: string;
  workspaceId: string;
  createdBy: string;
  title: string;
  description: string | null;
  category: GoalCategory;
  startDate: string;
  targetDate: string | null;
  status: GoalStatus;
  completedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GoalMilestone {
  id: string;
  goalId: string;
  workspaceId: string;
  createdBy: string;
  title: string;
  dueDate: string | null;
  done: boolean;
  doneAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}
