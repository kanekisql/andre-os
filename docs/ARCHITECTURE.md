# Arquitectura de ANDRE OS

Filosofía: **capturar todo, priorizar poco y ejecutar todos los días.**

## Stack y flujo

React 19, Vite, TypeScript estricto, Tailwind CSS v4, React Router, TanStack Query y Supabase Auth/PostgREST con PostgreSQL y RLS. La clave pública es la única credencial del navegador; los datos privados dependen de las políticas RLS.

```text
INTERFAZ → VALIDACIÓN (Zod) → SERVICIO → SUPABASE → POSTGRESQL
    ↑                                             ↓
    └──────── RESPUESTA ← TANSTACK QUERY ←────────┘
```

Los formularios validan antes de llamar servicios; los servicios son el único lugar que consulta tablas. TanStack Query administra caché, reintentos y estados remotos. No se usa LocalStorage como base de datos. Si faltan variables de configuración, se muestra una pantalla clara; si faltan las tablas, se presenta el error de migraciones pendientes. No hay datos de ejemplo presentados como reales.

## Estructura

```text
src/
  app/ App.tsx, providers.tsx, navigation.ts
  components/ui/ controles reutilizables y estados accesibles
  components/layout/ AppShell, Sidebar, PageHeader
  features/auth/ proveedor, guardas, servicios, esquemas y páginas
  features/profile/ consulta del perfil autenticado
  features/inbox/ esquemas, servicio, hooks, componentes y página
  features/dashboard/ Dashboard visual existente
  hooks/ utilidades compartidas como reconocimiento de voz
  lib/ cliente Supabase, errores, QueryClient y utilidades
  pages/ PlaceholderPage para módulos aún no implementados
  types/database.ts tipos manuales según el contrato de migraciones
```

Las páginas se cargan con `React.lazy`. AuthProvider escucha cambios sin hacer llamadas asíncronas a Supabase desde el callback. El perfil del usuario determina `default_workspace_id`; el cliente nunca envía `created_by` ni timestamps al crear entradas. La bandeja pagina con cursor keyset y conserva literalmente el timestamp devuelto por PostgREST.

## Decisiones

| Decisión | Motivo |
|---|---|
| Cliente Supabase nulo sin variables | La aplicación informa la configuración que falta, sin exponer valores. |
| Servicios por funcionalidad | Centralizan consultas y el mapeo de errores. |
| TanStack Query | Mantiene estado remoto y actualizaciones optimistas. |
| Estados vacíos honestos | No aparentar que existen datos antes de que el usuario los cree. |
| Zod | Compartir contratos de validación entre interfaz y servicios. |

## Privacidad de voz

La captura por voz usa Web Speech API del navegador. ANDRE OS no graba ni envía audio a un servicio propio; algunos navegadores pueden procesarlo con su proveedor. Si no hay soporte, queda el ingreso por teclado.

## Fases

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Inspección de entorno e integraciones | Hecha |
| 2 | Proyecto React, Vite, TypeScript, Tailwind, diseño y navegación | Hecha |
| 3 | Migraciones, RLS y contratos de autenticación | Migraciones preparadas pendientes de aprobación del dueño; autenticación implementada en código |
| 4 | Bandeja de entrada y Dashboard | Bandeja implementada en código; Dashboard visual existente. No se ha probado contra la base real; migraciones aún no aplicadas |
| 5 | Kanban, calendario y prioridades | Pendiente |
| 6 | Objetivos y hábitos | Pendiente |
| 7 | Gamificación y XP | Pendiente |
| 8 | Voz y temporizador | Voz base disponible; temporizador pendiente |
| 9 | Finanzas | Pendiente |
| 10 | Seguridad, pruebas y optimización integral | En curso |
| 11 | GitHub y Vercel | Pendiente de autorización del dueño |
