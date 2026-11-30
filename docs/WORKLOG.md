# WORKLOG — ANDRE OS (última actualización: 2026-11-29)

## Estado actual

- Supabase `andre-os` (exclusivo de ANDRE OS, PostgreSQL 17.12): migraciones 0001 (foundation) y 0002 (inbox_items) APLICADAS el 2026-11-29 con apply_migration (historial 20261129064352 `foundation`, 20261129064415 `inbox_items`). 4 tablas con RLS, 9 políticas, trigger `on_auth_user_created`. `supabase/tests/rls_isolation.sql`: 27 comprobaciones superadas (RLS_TESTS_OK, todo revertido, sin usuarios de prueba residuales). Advisors: solo los avisos preexistentes 0028/0029 de `public.rls_auto_enable()`; la migración 0003 sigue DIFERIDA.
- Auth en Supabase configurado por el dueño: Site URL de producción, URLs de redirección y usuarios anónimos desactivados. El registro abierto está DESACTIVADO en Supabase: hay que activarlo para el registro público.
- Existe 1 cuenta (del dueño), confirmada, con contraseña, identidad, perfil, espacio personal y membresía owner (el trigger funcionó con GoTrue real). El error `otp_expired` de la invitación fue por reutilizar un enlace de un solo uso.
- Commit publicado en GitHub: 8737316 en `feat/auth-inbox-supabase` (H1). `main` sigue en 08ba4f2. Producción (andre-os-bay.vercel.app) sigue sirviendo `main` (versión antigua); existe un preview READY de 8737316.
- Código H2-B (local, SIN commit): PKCE, callback /auth/callback con captura inicial de parámetros, registro público, recuperación, tipos regenerados del esquema real, Bandeja con editar y Dashboard conectado a la Bandeja.

## Hito actual

H2 (activación real de Supabase y autenticación pública). Backend aplicado y verificado; código H2-B implementado y verificado localmente, pendiente de revisión del dueño, commit y despliegue.

## Última tarea completada

H2-B, verificación: typecheck OK; Vitest 8 archivos y 41 pruebas OK; build de producción OK en `dist-check` (2398 módulos; avisos de Zod sobre comentarios @__PURE__). Corregidos tras revisión: parámetros del callback perdidos al limpiar la URL, mensajes de error engañosos y consulta de Bandeja con workspaceId vacío. Codificación UTF-8 verificada en 83 archivos de src/ y docs/.

## Archivos

H2-B: src/types/database.ts (regenerado); src/lib/supabase.ts (PKCE); src/features/auth/{authCallback.ts,pages/AuthCallbackPage.tsx,AuthProvider.tsx,PublicSignupRoute.tsx,pages/LoginPage.tsx,pages/SignUpPage.tsx,pages/ResetPasswordPage.tsx,services/authService.ts}; src/lib/errors/mapSupabaseError.ts; src/features/inbox/{services,hooks,components,schemas,types}; src/features/dashboard/CaptureIdeaCard.tsx; src/main.tsx; src/app/{App,providers}.tsx; .env.example; docs/AUTHENTICATION.md; pruebas asociadas. Ver `git status` para la lista completa.

## Decisiones técnicas

Ver docs/DECISIONS.md (ADR-001..013). H2-B: el canje PKCE lo realiza `detectSessionInUrl` (no hay canje manual); los parámetros de enlace se capturan al importar `authCallback.ts` y se limpian de la URL; el registro público está activo salvo VITE_ALLOW_PUBLIC_SIGNUP=false; los CHECK de Postgres se estrechan en los tipos de cada feature.

## Codex

Implementó H2-B; Claude revisó el diff y pidió 4 correcciones, ya verificadas.

## Pruebas

Typecheck OK, 41 pruebas OK, build en dist-check OK (2026-11-29). Prueba SQL de aislamiento en Supabase real: 27/27. NO probados en navegador real: registro con confirmación por correo, recuperación de contraseña, login y persistencia de sesión.

## Problemas pendientes

(1) Activar el registro público en Supabase Auth y decidir confirmación de correo; (2) SMTP propio y CAPTCHA antes de abrir al público; (3) plantillas de correo con token_hash (PKCE solo funciona en el mismo navegador del registro); (4) faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en Vercel; (5) Vercel SSO bloquea *.vercel.app a quien no tenga cuenta de Vercel; (6) producción sigue en `main`; (7) Node de Vercel 26.x frente a 22 local; (8) no hay script lint; (9) archivo suelto `a` sin seguimiento en la raíz: no incluir en commits; (10) avisos Supabase 0028/0029 hasta aplicar 0003.

## Próximo paso exacto

Revisión del dueño de H2-B; commit y push de `feat/auth-inbox-supabase` con rutas explícitas (sin `a`, sin .env*); configurar Supabase Auth y Vercel (con autorización); desplegar y probar registro, confirmación, login y recuperación con una cuenta real. No empezar H3 hasta la aprobación.
