import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DaySummary } from "@/features/gamification/lib/gamification";

const mocked = vi.hoisted(() => ({ result: null as unknown }));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => ({ isPending: false, isError: false, data: { default_workspace_id: "workspace-1", timezone: "UTC" } }) }));
vi.mock("@/features/gamification/hooks/useGamification", () => ({ useGamification: () => mocked.result }));

import { useGamification } from "@/features/gamification/hooks/useGamification";
import { WeeklyProgressCard } from "@/features/dashboard/WeeklyProgressCard";

const days: DaySummary[] = [
  { date: "2026-12-07", status: "success", completed: 1, total: 1 },
  { date: "2026-12-08", status: "failed", completed: 1, total: 2 },
  { date: "2026-12-09", status: "gray", completed: 0, total: 0 },
  { date: "2026-12-10", status: "open", completed: 1, total: 3 },
  { date: "2026-12-11", status: "future", completed: 0, total: 0 },
  { date: "2026-12-12", status: "success", completed: 2, total: 2 },
  { date: "2026-12-13", status: "open", completed: 0, total: 1 },
];

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><WeeklyProgressCard /></QueryClientProvider>);
}

describe("WeeklyProgressCard", () => {
  beforeEach(() => {
    mocked.result = {
      today: "2026-12-10", timeZone: "UTC", stats: { pending: 0, completedToday: 0, completedTotal: 0, overdue: 0 },
      streak: { current: 0, longest: 0 }, week: { days, successCount: 2, closed: false },
      level: { level: 1, closedWeeksCounted: 0, successfulWeeks: 0, currentWeek: { successCount: 2, target: 5, daysLeft: 3 } },
      xp: 0, isLoading: false, isError: false, prioritiesError: false, tasksError: false,
    } as ReturnType<typeof useGamification>;
  });

  it("muestra los siete días, cinco estados accesibles, el día actual y el progreso", () => {
    renderCard();
    expect(screen.getByRole("list", { name: "Estado de cada día de esta semana" })).toBeInTheDocument();
    expect(screen.getAllByText("Éxito")).toHaveLength(2);
    expect(screen.getByText("Fallido")).toBeInTheDocument();
    expect(screen.getByText("Gris: sin prioridades")).toBeInTheDocument();
    expect(screen.getAllByText("Abierto")).toHaveLength(2);
    expect(screen.getByText("Futuro")).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "lunes 7 de diciembre, Éxito, 1 de 1 prioridades completadas" })).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: /jueves 10 de diciembre/ })).toHaveAttribute("aria-current", "date");
    expect(screen.getByText("1/3")).toBeInTheDocument();
    expect(screen.getByText("2 de 5 días exitosos esta semana")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
  });

  it("aísla el error de historial y ofrece reintentar", () => {
    mocked.result = { ...mocked.result as ReturnType<typeof useGamification>, isError: true, prioritiesError: true };
    renderCard();
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar las prioridades para el progreso semanal.");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});
