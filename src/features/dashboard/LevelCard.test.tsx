import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ result: null as unknown }));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => ({ isPending: false, isError: false, data: { default_workspace_id: "workspace-1", timezone: "UTC" } }) }));
vi.mock("@/features/gamification/hooks/useGamification", () => ({ useGamification: () => mocked.result }));

import { useGamification } from "@/features/gamification/hooks/useGamification";
import { LevelCard } from "@/features/dashboard/LevelCard";

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><LevelCard /></QueryClientProvider>);
}

describe("LevelCard", () => {
  beforeEach(() => {
    mocked.result = {
      today: "2026-12-10", timeZone: "UTC", stats: { pending: 0, completedToday: 0, completedTotal: 0, overdue: 0 },
      streak: { current: 2, longest: 5 }, week: { days: [], successCount: 3, closed: false },
      level: { level: 3, closedWeeksCounted: 4, successfulWeeks: 2, currentWeek: { successCount: 3, target: 5, daysLeft: 2 } },
      xp: 135, isLoading: false, isError: false, prioritiesError: false, tasksError: false,
    } as ReturnType<typeof useGamification>;
  });

  it("muestra nivel, XP, semanas y barra accesible con valores correctos", () => {
    renderCard();
    expect(screen.getByText("Nivel 3")).toBeInTheDocument();
    expect(screen.getByText("135 XP totales")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Días exitosos para alcanzar el objetivo semanal" })).toHaveAttribute("aria-valuenow", "3");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "5");
    expect(screen.getByText("3 de 5 días esta semana · faltan 2 días")).toBeInTheDocument();
    expect(screen.getByText("El nivel se evalúa al cerrar la semana (domingo)")).toBeInTheDocument();
    expect(screen.getByText("Semanas superadas: 2")).toBeInTheDocument();
  });

  it("informa el error de prioridades y permite reintentar", () => {
    mocked.result = { ...mocked.result as ReturnType<typeof useGamification>, isError: true, prioritiesError: true };
    renderCard();
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar las prioridades para calcular el nivel y el XP.");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});
