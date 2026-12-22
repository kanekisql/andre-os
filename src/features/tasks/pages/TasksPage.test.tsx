import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ useProfile: vi.fn() }));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: mocked.useProfile }));
vi.mock("@/features/tasks/components/TaskBoard", () => ({
  TaskBoard: ({ workspaceId }: { workspaceId: string }) => <div>Tablero para {workspaceId}</div>,
}));
import { TasksPage } from "@/features/tasks/pages/TasksPage";

const profile = { default_workspace_id: "workspace-1", timezone: "America/Lima" };

describe("página de tareas", () => {
  beforeEach(() => vi.clearAllMocks());

  it("muestra estado de carga del perfil", () => {
    mocked.useProfile.mockReturnValue({ isPending: true });
    render(<TasksPage />);
    expect(screen.getByRole("status")).toHaveTextContent("Cargando tu perfil");
  });

  it("permite reintentar cuando falla el perfil", () => {
    mocked.useProfile.mockReturnValue({ isPending: false, isError: true, error: new Error("Perfil no disponible") });
    render(<TasksPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Perfil no disponible");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });

  it("muestra error y reintento si no hay workspace asignado", () => {
    mocked.useProfile.mockReturnValue({ isPending: false, isError: false, data: { ...profile, default_workspace_id: null }, refetch: vi.fn() });
    render(<TasksPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Tu perfil aún no está listo");
  });

  it("muestra el encabezado requerido y carga el tablero del espacio predeterminado", () => {
    mocked.useProfile.mockReturnValue({ isPending: false, isError: false, data: profile });
    render(<TasksPage />);
    expect(screen.getByRole("heading", { name: "Tareas" })).toBeInTheDocument();
    expect(screen.getByText("Organiza tu trabajo en un tablero.")).toBeInTheDocument();
    expect(screen.getByText("Tablero para workspace-1")).toBeInTheDocument();
  });
});
