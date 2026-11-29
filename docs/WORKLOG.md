# WORKLOG — ANDRE OS (última actualización: 2026-11-28)

## Estado actual

Fase 2 hecha; auth + Bandeja implementadas en código, sin probar contra la BD real. Las migraciones 0001 y 0002 siguen SIN aplicar en Supabase; la migración 0003 queda diferida.

## Hito actual

HITO H1 (verificación del código) completado en la rama `feat/auth-inbox-supabase`; build, typecheck y tests verificados. Las migraciones 0001/0002 siguen pendientes de aprobación y aplicación; 0003 diferida.

## Última tarea completada

HITO H1 (resultado: typecheck OK; Vitest OK — 6 archivos y 27 pruebas pasadas; build de producción OK en `dist-check`). El comando `npx.cmd vite build --outDir dist-check` directo falló al cargar la configuración por acceso denegado del entorno; `npm.cmd run build -- --outDir dist-check` completó correctamente. `npm.cmd run build` también completó correctamente en `dist/`; no reprodujo EPERM.

## Archivos

Grupos: supabase/ (3 migraciones, 3 rollback, tests/rls_isolation.sql); docs/ (DATABASE, SECURITY, AUTHENTICATION, DECISIONS, DEVELOPMENT, ARCHITECTURE, WORKLOG); src/features/{auth,profile,inbox}; src/lib/{errors,query}; src/types/database.ts (escrito a mano); src/test; ui nuevos (ConfirmButton, FormError, Spinner, TextField).

## Decisiones técnicas

Ver docs/DECISIONS.md (ADR-001..013).

## Codex

Tarea A (SQL + 4 docs, hashes verificados), Tarea B (auth+Bandeja), Tarea de verificación (esta).

## Pruebas

HITO H1: `npm.cmd run typecheck` OK; `npx.cmd tsc --noEmit` OK; Vitest: 6 archivos y 27 pruebas pasadas, 0 falladas; build en `dist-check` OK (2395 módulos transformados). `npm.cmd run build` OK en `dist/`. Prueba SQL local histórica: 27 comprobaciones de aislamiento OK (PostgreSQL 16 local con sustituto de auth). Migraciones 0001/0002 NO aplicadas en Supabase; 0003 diferida.

## Problemas pendientes

(1) Migraciones 0001/0002 pendientes de aprobación y aplicación; 0003 diferida; (2) faltan variables públicas de Supabase en Vercel; (3) Vercel Authentication/SSO bloquea *.vercel.app a quien no tenga cuenta de Vercel; (4) ajustes de Supabase Auth pendientes (desactivar registro abierto, Site URL y Redirect URLs); (5) HITO H1 en rama `feat/auth-inbox-supabase`; (6) Node en Vercel 26.x vs 22 local; (7) src/types/database.ts es manual hasta generar tipos tras aplicar las migraciones.

## Próximo paso exacto

Completar el HITO H1 en `feat/auth-inbox-supabase`; después, aprobación explícita del dueño antes de aplicar 0001/0002, ejecutar supabase/tests/rls_isolation.sql (esperar RLS_TESTS_OK), generar tipos y prueba E2E con dos cuentas reales. Mantener 0003 diferida.
