import { AppError } from "@/lib/errors/AppError";

export function mapSupabaseError(error: unknown): AppError {
  const item = typeof error === "object" && error !== null ? error as Record<string, unknown> : {};
  const code = String(item.code ?? "");
  const status = Number(item.status ?? 0);
  const message = String(item.message ?? "");
  const lower = message.toLowerCase();
  const make = (key: string, text: string, retryable = false) => new AppError(key, text, { cause: error, retryable });
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return make("network_error", "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.", true);
  if (code === "invalid_credentials") return make(code, "El correo o la contraseña no son correctos.");
  if (code === "email_not_confirmed") return make(code, "Confirma tu correo antes de iniciar sesión.");
  if (code === "signup_disabled") return make(code, "El registro está desactivado temporalmente.");
  if (code === "email_address_invalid") return make(code, "Ingresa un correo válido.");
  if (["over_email_send_rate_limit", "over_request_rate_limit"].includes(code) || status === 429) return make("rate_limited", "Hay demasiados intentos, espera unos minutos.", true);
  if (["user_already_exists", "email_exists"].includes(code) || lower.includes("already registered")) return make("user_exists", "No se pudo crear la cuenta. Revisa el correo o inicia sesión.");
  if (code === "weak_password" || lower.includes("password should be")) return make("weak_password", "La contraseña no cumple los requisitos.");
  if (code === "42501") return make(code, "No tienes permiso para realizar esta acción.");
  if (["PGRST205", "42P01"].includes(code)) return make("database_not_ready", "El servicio no está disponible por ahora. Inténtalo más tarde.", true);
  if (code === "PGRST116") return make(code, "No se encontró la información de tu perfil.");
  if (code === "23514") return make(code, "El dato ingresado no es válido.");
  if (error instanceof TypeError || /failed to fetch|network|offline/i.test(message)) return make("network_error", "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.", true);
  return make("unknown_error", "Ocurrió un error. Inténtalo de nuevo.", true);
}
