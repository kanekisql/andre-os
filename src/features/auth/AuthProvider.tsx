import { createContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { queryClient } from "@/lib/query/queryClient";
import { AppError } from "@/lib/errors/AppError";
import { authService } from "@/features/auth/services/authService";
import { hasAuthParams, stripAuthParams } from "@/features/auth/authCallback";
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";
export interface AuthState { status: AuthStatus; session: Session | null; user: User | null; }
export interface AuthContextValue extends AuthState { signIn: typeof authService.signIn; signUp: typeof authService.signUp; signOut: typeof authService.signOut; }
export const AuthContext = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", session: null, user: null });
  const navigate = useNavigate();
  useEffect(() => {
    if (!supabase) { setState({ status: "unauthenticated", session: null, user: null }); return; }
    let active = true;
    let authEventReceived = false;
    let lastUserId: string | null = null;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (!authEventReceived) {
        const session = error ? null : data.session;
        lastUserId = session?.user.id ?? null;
        setState({ status: session ? "authenticated" : "unauthenticated", session, user: session?.user ?? null });
      }
      if (hasAuthParams(window.location.href)) window.history.replaceState(window.history.state, "", stripAuthParams(window.location.href));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      authEventReceived = true;
      const nextUserId = session?.user.id ?? null;
      if (lastUserId && nextUserId !== lastUserId) queryClient.clear();
      lastUserId = nextUserId;
      setState({ status: session ? "authenticated" : "unauthenticated", session, user: session?.user ?? null });
      if (event === "PASSWORD_RECOVERY") navigate("/restablecer", { replace: true });
      if (event === "SIGNED_OUT") queryClient.clear();
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [navigate]);
  const value = useMemo<AuthContextValue>(() => ({ ...state, signIn: authService.signIn, signUp: authService.signUp, signOut: async () => { if (!supabase) throw new AppError("config_missing", "Falta configurar la conexión."); await authService.signOut(); queryClient.clear(); navigate("/login", { replace: true }); } }), [state, navigate]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
