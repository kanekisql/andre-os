# Seguridad

## Capas

Supabase Auth identifica al usuario; RLS autoriza cada operación; los privilegios por columna limitan qué campos puede cambiar; la aplicación aporta UX, no seguridad. Proteger rutas en React no reemplaza RLS.

## Claves y configuración

La URL del proyecto y la clave publicable `sb_publishable_...` pueden estar en el navegador. Nunca incluir en frontend o repositorio `service_role`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET`, `POSTGRES_PASSWORD` ni `POSTGRES_URL*`. El repositorio es público. Se ignoran `.env*`, salvo `.env.example` con placeholders. Si se filtra una clave secreta, rotarla de inmediato en Supabase.

## Auditoría del 2026-11-22

- **A — Pendiente del dueño:** la integración Supabase-Vercel creó `NEXT_PUBLIC_SUPABASE_*` y `SUPABASE_*` solo para production. Vite expone variables con prefijo `VITE_`; faltan `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en Vercel para production, preview y development. Requiere aprobación del dueño.
- **B — Decisión del dueño pendiente:** Vercel Authentication/SSO está activa con `all_except_custom_domains`. Sin cuenta de Vercel no se abre la app en `*.vercel.app`. Hay que desactivarla para producción o usar dominio propio antes de invitar a otra persona.
- **C:** Supabase Advisor muestra WARN 0028/0029 para `public.rls_auto_enable()`; se contempla la migración opcional 0003.
- **D:** la base está vacía y sin migraciones; no hay tablas expuestas.
- **E:** Node en Vercel está en 26.x y local en 22; conviene fijar `engines`/`.nvmrc` a 22.x.

## Funciones privilegiadas

La única función `SECURITY DEFINER` del modelo está en `private`, esquema no expuesto, con `search_path` vacío, nombres calificados y `REVOKE` a `public`, `anon` y `authenticated`.

## Checklist de tablas nuevas

RLS habilitado; `REVOKE ALL` a `public`, `anon` y `authenticated`, seguido de `GRANT` mínimo (por columna cuando aplique); política por operación; pertenencia por `workspace_id`; `created_by default auth.uid()` comprobado en INSERT; índices necesarios; ampliar `supabase/tests/rls_isolation.sql`; ejecutar `get_advisors`.

## Pruebas de aislamiento

`supabase/tests/rls_isolation.sql` contiene 27 comprobaciones con dos usuarios y anon. Al terminar lanza una excepción para revertir usuarios y datos de prueba. También se requiere la prueba manual con dos cuentas reales.

## Dictado por voz

Se usa Web Speech API del navegador. La app no graba ni envía audio; algunos navegadores, por ejemplo Chrome, procesan la voz en servidores de su proveedor.
