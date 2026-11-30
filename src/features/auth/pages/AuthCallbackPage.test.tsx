import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ verifyOtp: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { verifyOtp: mocked.verifyOtp } } }));

async function renderCallback(href: string, authenticated = false) {
  window.history.replaceState({}, "", href);
  vi.resetModules();
  const callback = await import("@/features/auth/authCallback");
  const { AuthCallbackPage } = await import("@/features/auth/pages/AuthCallbackPage");
  const React = await import("react");
  const { render } = await import("@testing-library/react");
  const { MemoryRouter, Route, Routes } = await import("react-router-dom");
  window.history.replaceState({}, "", callback.stripAuthParams(window.location.href));
  const { AuthContext } = await import("@/features/auth/AuthProvider");
  const status = authenticated ? "authenticated" as const : "unauthenticated" as const;
  const state = { status, user: authenticated ? ({ id: "user-1" } as never) : null, session: null, signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn() };
  const element = React.createElement(AuthContext.Provider, { value: state }, React.createElement(MemoryRouter, { initialEntries: ["/auth/callback"] }, React.createElement(Routes, null,
    React.createElement(Route, { path: "/auth/callback", element: React.createElement(AuthCallbackPage) }),
    React.createElement(Route, { path: "/", element: React.createElement("p", null, "Panel") }),
    React.createElement(Route, { path: "/restablecer", element: React.createElement("p", null, "Restablecer") }),
  )));
  return { ...render(element), testing: await import("@testing-library/react") };
}

describe("AuthCallbackPage", () => {
  beforeEach(() => { mocked.verifyOtp.mockReset().mockResolvedValue({ data: { session: null }, error: null }); });

  it("conserva y muestra otp_expired aunque el provider haya limpiado la URL", async () => {
    const { testing } = await renderCallback("/auth/callback#error=access_denied&error_code=otp_expired");
    expect(await testing.screen.findByText("El enlace expiró o ya se usó. Solicita uno nuevo.")).toBeInTheDocument();
  });

  it("verifica token_hash una sola vez y deja la URL limpia", async () => {
    const { testing } = await renderCallback("/auth/callback#token_hash=abc123&type=signup");
    await testing.waitFor(() => expect(mocked.verifyOtp).toHaveBeenCalledTimes(1));
    expect(mocked.verifyOtp).toHaveBeenCalledWith({ token_hash: "abc123", type: "signup" });
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("");
  });

  it("redirige al panel si ya existe una sesión", async () => {
    const { testing } = await renderCallback("/auth/callback?code=ignored", true);
    expect(await testing.screen.findByText("Panel")).toBeInTheDocument();
  });
});
