import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FormError, Spinner } from "@/components/ui";
import { authUrlErrorMessage, initialAuthParams, stripAuthParams } from "@/features/auth/authCallback";
import { useAuth } from "@/features/auth/useAuth";
import { supabase } from "@/lib/supabase";

const validOtpTypes = ["email", "signup", "recovery", "invite", "email_change"] as const;
type OtpType = typeof validOtpTypes[number];

export function AuthCallbackPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const paramsRef = useRef(initialAuthParams);
  const params = paramsRef.current;
  const started = useRef(false);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    let active = true;
    const clean = () => window.history.replaceState(window.history.state, "", stripAuthParams(window.location.href));
    if (auth.status === "loading") return;
    if (auth.user) { clean(); navigate(params.type === "recovery" ? "/restablecer" : "/", { replace: true }); return; }
    if (started.current) return;
    started.current = true;

    if (params.error) { clean(); setError(authUrlErrorMessage(params.error.code)); return; }
    if (params.tokenHash && params.type) {
      clean();
      if (!validOtpTypes.includes(params.type as OtpType)) { setError("El enlace no es válido o ya no está disponible."); return; }
      setWaiting(true);
      void supabase?.auth.verifyOtp({ token_hash: params.tokenHash, type: params.type as OtpType }).then(({ error: verifyError }) => {
        if (active && verifyError) { setWaiting(false); setError(authUrlErrorMessage(verifyError.code ?? "")); }
      });
    } else if (params.code) {
      // detectSessionInUrl canjea el código PKCE; no hacemos un canje manual.
      clean();
      setWaiting(true);
    } else { clean(); setError("El enlace no es válido o ya no está disponible."); }
    return () => { active = false; };
  }, [auth.status, auth.user, navigate, params.type, params.tokenHash, params.error]);

  useEffect(() => {
    if (!waiting || error || auth.status === "authenticated") return;
    const timer = setTimeout(() => setError("El enlace no es válido o ya no está disponible."), 8000);
    return () => clearTimeout(timer);
  }, [waiting, error, auth.status]);

  useEffect(() => {
    if (auth.status === "authenticated" && !error) navigate(params.type === "recovery" ? "/restablecer" : "/", { replace: true });
  }, [auth.status, error, navigate, params.type]);

  return <main className="mx-auto max-w-md p-6">{error ? <><h1 className="text-2xl font-semibold">No se pudo validar el enlace</h1><FormError>{error}</FormError><div className="mt-4 flex gap-4"><Link to="/login" className="text-brand">Iniciar sesión</Link><Link to="/recuperar" className="text-brand">Solicitar otro enlace</Link></div></> : <Spinner label="Validando enlace" />}</main>;
}
