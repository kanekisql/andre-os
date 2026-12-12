import { describe, expect, it, vi } from "vitest";
import { GOAL_CATEGORIES } from "@/features/goals/constants";
import { createGoalSchema, createMilestoneSchema, updateGoalSchema } from "@/features/goals/schemas/goalSchemas";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
const goalId = "123e4567-e89b-42d3-a456-426614174001";

describe("schemas de objetivos", () => {
  it("aplica categoría y fecha de inicio del cliente como valores por defecto", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-12T12:00:00"));
    expect(createGoalSchema.parse({ workspaceId, title: "Objetivo" })).toMatchObject({ category: "Otro", startDate: "2026-12-12", targetDate: null });
    vi.useRealTimers();
  });

  it("recorta campos y valida límites de título y descripción", () => {
    expect(createGoalSchema.parse({ workspaceId, title: "  Aprender  ", description: "  texto  ", startDate: "2026-01-01" }))
      .toMatchObject({ title: "Aprender", description: "texto" });
    expect(createGoalSchema.safeParse({ workspaceId, title: "x".repeat(200), description: "x".repeat(2000), startDate: "2026-01-01" }).success).toBe(true);
    expect(createGoalSchema.safeParse({ workspaceId, title: "x".repeat(201) }).success).toBe(false);
    expect(createGoalSchema.safeParse({ workspaceId, title: "Bien", description: "x".repeat(2001) }).success).toBe(false);
    expect(createGoalSchema.safeParse({ workspaceId, title: "   " }).success).toBe(false);
  });

  it("acepta categorías fijas y rechaza valores arbitrarios", () => {
    for (const category of GOAL_CATEGORIES) expect(createGoalSchema.safeParse({ workspaceId, title: "Objetivo", category }).success).toBe(true);
    expect(createGoalSchema.safeParse({ workspaceId, title: "Objetivo", category: "Ocio" }).success).toBe(false);
  });

  it("valida fechas reales, inicio y fecha objetivo no anterior", () => {
    expect(createGoalSchema.safeParse({ workspaceId, title: "Objetivo", startDate: "2024-02-29", targetDate: "2024-03-01" }).success).toBe(true);
    expect(createGoalSchema.safeParse({ workspaceId, title: "Objetivo", startDate: "2026-02-30" }).success).toBe(false);
    expect(createGoalSchema.safeParse({ workspaceId, title: "Objetivo", startDate: "2026-05-02", targetDate: "2026-05-01" }).success).toBe(false);
    expect(updateGoalSchema.safeParse({ id: goalId, startDate: "2026-05-02", targetDate: "2026-05-01" }).success).toBe(false);
  });

  it("valida hitos opcionales de fecha, título y posición finita", () => {
    expect(createMilestoneSchema.safeParse({ workspaceId, goalId, title: "Hito", dueDate: null, position: 2.5 }).success).toBe(true);
    expect(createMilestoneSchema.safeParse({ workspaceId, goalId, title: "x".repeat(201) }).success).toBe(false);
    expect(createMilestoneSchema.safeParse({ workspaceId, goalId, title: "Hito", dueDate: "2026-13-01" }).success).toBe(false);
    expect(createMilestoneSchema.safeParse({ workspaceId, goalId, title: "Hito", position: Number.POSITIVE_INFINITY }).success).toBe(false);
  });
});
