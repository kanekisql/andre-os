export interface AuthUrlParams { code?: string; tokenHash?: string; type?: string; error?: { code: string; description: string } }
const sensitive = ["code", "token_hash", "type", "access_token", "refresh_token", "expires_at", "expires_in", "error", "error_code", "error_description", "provider_token", "provider_refresh_token"];
export function parseAuthUrl(href: string): AuthUrlParams {
  const url = new URL(href); const query = url.searchParams; const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const get = (key: string) => query.get(key) ?? hash.get(key) ?? undefined;
  const errorCode = get("error_code") ?? get("error");
  return { code: get("code"), tokenHash: get("token_hash"), type: get("type"), ...(errorCode ? { error: { code: errorCode, description: get("error_description") ?? "" } } : {}) };
}
export function captureAuthParams(href?: string): AuthUrlParams {
  if (typeof window === "undefined" && href === undefined) return {};
  return parseAuthUrl(href ?? window.location.href);
}
// Captured during module evaluation, before AuthProvider removes credentials/errors from the address bar.
export const initialAuthParams: AuthUrlParams = captureAuthParams();
export function stripAuthParams(href: string): string {
  const url = new URL(href); for (const key of sensitive) { url.searchParams.delete(key); }
  const hash = new URLSearchParams(url.hash.replace(/^#/, "")); for (const key of sensitive) hash.delete(key);
  url.hash = hash.size ? `#${hash.toString()}` : ""; return url.toString();
}
export function authUrlErrorMessage(code: string): string { if (code === "otp_expired") return "El enlace expiró o ya se usó. Solicita uno nuevo."; if (code === "access_denied") return "No se pudo validar el enlace. Solicita uno nuevo e inténtalo otra vez."; return "El enlace no es válido o ya no está disponible."; }
export function hasAuthParams(href: string): boolean { const url = new URL(href); return [...url.searchParams.keys(), ...new URLSearchParams(url.hash.replace(/^#/, "")).keys()].some(key => sensitive.includes(key)); }
