# Seguridad

## Capas

Supabase Auth identifica al usuario; RLS autoriza cada operación; los privilegios por columna limitan qué campos puede cambiar; la aplicación aporta UX, no seguridad. Proteger rutas en React no reemplaza RLS.

## Claves y sesión

La URL del proyecto y la clave publicable `sb_publishable_...` pueden estar en el navegador. Nunca incluir en frontend o repositorio `service_role`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET`, `POSTGRES_PASSWORD` ni `POSTGRES_URL*`. Se ignoran `.env*`, salvo `.env.example` con placeholders. Si se filtra una clave secreta, rotarla de inmediato en Supabase.

Supabase JS persiste la sesión en `localStorage`; el JWT debe estar disponible al código del navegador para autenticar solicitudes y renovar la sesión. Por ese motivo el usuario puede verlo en el almacenamiento local y en las herramientas de desarrollo. XSS puede permitir que código ejecutado en el origen lo lea; RLS reduce el alcance de cada solicitud, pero no evita ese riesgo. No guardar claves de servidor en el navegador y limpiar la caché de consultas al cerrar sesión o cambiar de usuario.

## Estado de la base de datos

Según el propietario, las migraciones 0001 (`foundation`) y 0002 (`inbox_items`) están aplicadas, RLS está activo y las 27 comprobaciones de aislamiento de `supabase/tests/rls_isolation.sql` pasaron. Este estado remoto no es verificable desde el repositorio. La migración opcional 0003 permanece diferida; sus archivos no se han ejecutado aquí.

## Auditoría inicial (2026-12-01)

La auditoría inicial se realizó en esa fecha. Los datos siguientes sobre configuración remota fueron confirmados por el propietario y no se pueden comprobar desde este repositorio:

- La producción en Vercel usaba `main` en `678ed33` y aparecía READY.
- El registro público estaba activo; existen cuentas reales.
- Se indicó que RLS está activo y que las 27 comprobaciones de aislamiento pasaron.

## CSP en Report-Only

Vercel envía `Content-Security-Policy-Report-Only` para observar violaciones sin bloquear recursos. La política restringe scripts al origen propio, conexiones al origen propio y al proyecto Supabase `wcganmheauzpcylfemkk`, imágenes al origen propio o `data:`, y prohíbe objetos incrustados. `style-src` permite `'unsafe-inline'` porque `ProgressBar` usa un atributo `style`; también permite Google Fonts (`fonts.googleapis.com` y `fonts.gstatic.com`).

La URL de Supabase está fijada a ese proyecto. Otros entornos que usen otro proyecto Supabase deberán ajustar `connect-src` antes de desplegar allí. No hay `report-uri` ni endpoint de reportes: las violaciones se observan en la consola del navegador.

Antes de cambiar a una política aplicada, revisar la consola en producción y previews y comprobar dictado por voz, inicio de sesión, Bandeja y recuperación de contraseña. Corregir los recursos legítimos bloqueados y volver a verificar cada flujo.

## Node en Vercel

El repositorio declara `engines.node: 22.x`. La versión de Node configurada actualmente en Vercel no se verifica desde el repositorio. `engines` puede hacer que el próximo despliegue use Node 22.x y sobrescriba la versión configurada en Vercel.

## Funciones privilegiadas

La única función `SECURITY DEFINER` del modelo está en `private`, esquema no expuesto, con `search_path` vacío, nombres calificados y `REVOKE` a `public`, `anon` y `authenticated`.

## Checklist de tablas nuevas

RLS habilitado; `REVOKE ALL` a `public`, `anon` y `authenticated`, seguido de `GRANT` mínimo (por columna cuando aplique); política por operación; pertenencia por `workspace_id`; `created_by default auth.uid()` comprobado en INSERT; índices necesarios; ampliar `supabase/tests/rls_isolation.sql`; ejecutar `get_advisors`.

## Dictado por voz

Se usa Web Speech API del navegador. La app no graba ni envía audio; algunos navegadores, por ejemplo Chrome, procesan la voz en servidores de su proveedor.