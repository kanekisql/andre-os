import { createElement } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ useProfile: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ isSupabaseConfigured: true, supabase: null }));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: mocked.useProfile }));
vi.mock("@/features/tasks/components/TaskBoard", () => ({ TaskBoard: () => <div>Tablero Kanban</div> }));
vi.mock("@/components/layout/AppShell", () => ({ AppShell: () => createElement(Outlet) }));
vi.mock("@/features/auth/ProtectedRoute", () => ({ ProtectedRoute: () => createElement(Outlet) }));
vi.mock("@/features/auth/PublicOnlyRoute", () => ({ PublicOnlyRoute: () => createElement(Outlet) }));

import { App } from "@/app/App";
import { primaryNav } from "@/app/navigation";

describe("ruta y navegación de tareas", () => {
  it("incluye Tareas en la navegación principal", () => {
    expect(primaryNav.some(item => item.path === "/tareas" && item.label === "Tareas")).toBe(true);
  });

  it("resuelve /tareas a la página del tablero", async () => {
    mocked.useProfile.mockReturnValue({
      isPending: false,
      isError: false,
      data: { default_workspace_id: "workspace-route", timezone: "America/Lima" },
    });
    render(<MemoryRouter initialEntries={["/tareas"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Tareas" })).toBeInTheDocument();
    expect(screen.getByText("Tablero Kanban")).toBeInTheDocument();
  });
});
