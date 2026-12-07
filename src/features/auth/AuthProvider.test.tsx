import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useContext } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@supabase/supabase-js";
import { AuthContext, AuthProvider } from "@/features/auth/AuthProvider";
import { queryClient } from "@/lib/query/queryClient";
import { useQuery } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { inboxService } from "@/features/inbox/services/inboxService";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  authCallback: undefined as ((event: string, session: Session | null) => void) | undefined,
  countInboxItems: vi.fn(async ({ workspaceId }: { workspaceId: string }) => workspaceId === "workspace-a" ? 3 : 5),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: mocks.getSession, onAuthStateChange: mocks.onAuthStateChange } },
}));

vi.mock("@/features/auth/services/authService", () => ({
  authService: { signIn: mocks.signIn, signUp: mocks.signUp, signOut: mocks.signOut },
}));

vi.mock("@/features/inbox/services/inboxService", () => ({
  inboxService: { countInboxItems: (input: { workspaceId: string }) => mocks.countInboxItems(input) },
}));

function session(userId: string) {
  return {
    access_token: "test-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: 1,
    refresh_token: "test-refresh-token",
    user: {
      id: userId,
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: "2026-01-01T00:00:00Z",
    },
  } as Session;
}

function Harness() {
  const auth = useContext(AuthContext)!;
  const location = useLocation();
  return (
    <>
      <span data-testid="auth-state">{auth.status}:{auth.user?.id ?? "sin-usuario"}</span>
      <span data-testid="location">{location.pathname}</span>
      <button onClick={() => void auth.signOut().catch(() => undefined)}>Cerrar sesión</button>
    </>
  );
}

function renderProvider() {
  return render(
    <MemoryRouter initialEntries={["/privado"]}>
      <AuthProvider>
        <Harness />
      </AuthProvider>
    </MemoryRouter>,
  );
}

function InboxCountHarness() {
  const auth = useContext(AuthContext)!;
  const workspaceId = auth.user?.id === "usuario-a" ? "workspace-a" : "workspace-b";
  const count = useQuery({
    queryKey: ["inbox-count", workspaceId],
    queryFn: () => inboxService.countInboxItems({ workspaceId }),
    enabled: auth.status === "authenticated",
  });
  return <span data-testid="inbox-count">{count.data ?? "cargando"}</span>;
}

function emit(event: string, nextSession: Session | null) {
  act(() => mocks.authCallback?.(event, nextSession));
}

describe("AuthProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
    window.history.replaceState({}, "", "/");
    mocks.authCallback = undefined;
    mocks.getSession.mockResolvedValue({ data: { session: session("usuario-a") }, error: null });
    mocks.onAuthStateChange.mockImplementation((callback) => {
      mocks.authCallback = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    mocks.signOut.mockResolvedValue(undefined);
  });

  it("cierra sesión, limpia la caché y navega al login", async () => {
    renderProvider();
    await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-a"));
    queryClient.setQueryData(["privado"], "dato del usuario");

    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/login"));
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(["privado"])).toBeUndefined();
  });

  it("limpia la caché cuando Supabase informa SIGNED_OUT", async () => {
    renderProvider();
    await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-a"));
    queryClient.setQueryData(["privado"], "dato del usuario");

    emit("SIGNED_OUT", null);

    expect(queryClient.getQueryData(["privado"])).toBeUndefined();
  });

  it("limpia la caché al cambiar de usuario", async () => {
    renderProvider();
    await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-a"));
    queryClient.setQueryData(["privado"], "dato del usuario A");

    emit("SIGNED_IN", session("usuario-b"));

    expect(queryClient.getQueryData(["privado"])).toBeUndefined();
  });

  it("vuelve a pedir el conteo al servicio al abrir una sesión distinta", async () => {
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}><AuthProvider><InboxCountHarness /></AuthProvider></QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByTestId("inbox-count")).toHaveTextContent("3"));
    expect(mocks.countInboxItems).toHaveBeenCalledWith({ workspaceId: "workspace-a" });

    emit("SIGNED_OUT", null);
    emit("SIGNED_IN", session("usuario-b"));

    await waitFor(() => expect(screen.getByTestId("inbox-count")).toHaveTextContent("5"));
    expect(mocks.countInboxItems).toHaveBeenCalledWith({ workspaceId: "workspace-b" });
    expect(mocks.countInboxItems).toHaveBeenCalledTimes(2);
  });

  it("si signOut falla, conserva la sesión y no navega al login", async () => {
    const signOutError = new Error("No se pudo cerrar sesión");
    mocks.signOut.mockRejectedValue(signOutError);
    const onError = vi.fn();
    render(
      <MemoryRouter initialEntries={["/privado"]}>
        <AuthProvider>
          <ErrorHarness onError={onError} />
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-a"));

    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    await waitFor(() => expect(onError).toHaveBeenCalledWith(signOutError));
    expect(screen.getByTestId("location")).toHaveTextContent("/privado");
    expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-a");
  });

  it("ignora getSession obsoleto si llega un evento Auth concurrente", async () => {
    let resolveSession!: (result: { data: { session: Session }; error: null }) => void;
    mocks.getSession.mockReturnValue(new Promise((resolve) => { resolveSession = resolve; }));
    renderProvider();

    emit("SIGNED_IN", session("usuario-b"));
    await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-b"));

    await act(async () => resolveSession({ data: { session: session("usuario-a") }, error: null }));

    expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-b");
  });

  it("limpia los parámetros de Auth aunque el evento llegue antes que getSession", async () => {
    let resolveSession!: (result: { data: { session: Session }; error: null }) => void;
    mocks.getSession.mockReturnValue(new Promise((resolve) => { resolveSession = resolve; }));
    window.history.replaceState({}, "", "/auth/callback?code=auth-code&error=access_denied#access_token=token&refresh_token=refresh");
    renderProvider();

    emit("SIGNED_IN", session("usuario-b"));
    await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-b"));
    await act(async () => resolveSession({ data: { session: session("usuario-a") }, error: null }));

    expect(window.location.pathname).toBe("/auth/callback");
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("");
    expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-b");
  });

  it("limpia los parámetros de Auth cuando getSession se resuelve primero", async () => {
    window.history.replaceState({}, "", "/auth/callback?code=auth-code&error=access_denied#access_token=token&refresh_token=refresh");
    renderProvider();

    await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated:usuario-a"));

    expect(window.location.pathname).toBe("/auth/callback");
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("");
  });
});

function ErrorHarness({ onError }: { onError: (error: unknown) => void }) {
  const auth = useContext(AuthContext)!;
  const location = useLocation();
  return (
    <>
      <span data-testid="auth-state">{auth.status}:{auth.user?.id ?? "sin-usuario"}</span>
      <span data-testid="location">{location.pathname}</span>
      <button onClick={() => void auth.signOut().catch(onError)}>Cerrar sesión</button>
    </>
  );
}
