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
  if (status === 429 || code === "over_request_rate_limit") return make("rate_limited", "Hay demasiados intentos. Espera un momento e inténtalo de nuevo.", true);
  if (code === "user_already_exists" || lower.includes("already registered")) return make("user_exists", "Ya existe una cuenta con ese correo.");
  if (code === "weak_password" || lower.includes("password should be")) return make("weak_password", "La contraseña no cumple los requisitos.");
  if (code === "42501") return make(code, "No tienes permiso para realizar esta acción.");
  if (["PGRST205", "42P01"].includes(code)) return make("database_not_ready", "La base de datos aún no está preparada (migraciones pendientes)");
  if (code === "PGRST116") return make(code, "No se encontró la información de tu perfil.");
  if (code === "23514") return make(code, "El dato ingresado no es válido.");
  if (error instanceof TypeError || /failed to fetch|network|offline/i.test(message)) return make("network_error", "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.", true);
  return make("unknown_error", "Ocurrió un error. Inténtalo de nuevo.", true);
}
