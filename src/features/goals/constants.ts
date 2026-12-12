export const GOAL_TITLE_MAX = 200;
export const GOAL_DESCRIPTION_MAX = 2000;
export const GOAL_MILESTONE_TITLE_MAX = 200;
export const GOALS_LIST_LIMIT = 500;
export const GOAL_MILESTONES_LIST_LIMIT = 500;

export const GOAL_CATEGORIES = ["Personal", "Trabajo", "Salud", "Finanzas", "Aprendizaje", "Otro"] as const;
export const GOAL_STATUSES = ["active", "completed", "archived"] as const;

export type GoalCategory = (typeof GOAL_CATEGORIES)[number];
export type GoalStatus = (typeof GOAL_STATUSES)[number];
