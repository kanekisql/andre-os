# Migración de eventos de calendario (F5-T1)

## Propósito y estado

Prepara `public.calendar_events` para eventos propios del calendario. La migración está **NO APLICADA** y es local al repositorio. No se ejecutó SQL remoto ni se modificaron datos.

Archivo: `supabase/migrations/20261208000001_calendar_events.sql`. Orden requerido: foundation → `tasks` → `daily_priorities` → `calendar_events`. Las migraciones de `tasks` y `daily_priorities` deben aplicarse antes de esta tabla, aunque los eventos no tengan una FK a tareas. **No se aplicó ninguna migración en F5-T5/T6.**

## Modelo y límites

- Los elementos calendario de tipo tarea son las tareas existentes con `due_date`; no se duplican en `calendar_events`. Estados y atraso proceden de la caché compartida `['tasks', workspaceId]`.
- `calendar_events` contiene solo eventos propios. Cada fila corresponde a un único día: `event_date date` representa una fecha de calendario local, no un instante. No se admiten recurrencias ni eventos de varios días en v1.
- `start_time` y `end_time` son `time` sin zona horaria. Ambos nulos significan todo el día; `end_time` requiere `start_time` y debe ser posterior. Un inicio sin fin es válido.
- Título recortado de 1–200 caracteres; descripción opcional de hasta 2000. Se borran eventos en cascada al borrar workspace o perfil.

## Seguridad e impacto

RLS está habilitado y forzado. Cualquier miembro puede leer eventos del workspace; solo su autor, si sigue siendo miembro, puede insertar, actualizar o borrar. Los GRANTs para `authenticated` son mínimos por columna; `created_by`, `id` y marcas de tiempo no se pueden escribir directamente. `anon` no tiene privilegios. El trigger `private.set_updated_at()` usa la función ya instalada por foundation.

Impacto: una tabla, un índice por `(workspace_id, event_date)`, cuatro políticas y un trigger. No cambia las tareas existentes ni crea copias de ellas.

## Riesgos y pendientes de Fase 5

- Los eventos ocupan un solo día; no hay recurrencia, multi-día ni recordatorios.
- Las horas se guardan como hora local sin zona horaria.
- La UI no distingue al autor. RLS debe permitir lectura a miembros y mutaciones solo al autor; esto no se verificó en remoto.
- El panel de atrasadas usa el resultado de `useTasks`, limitado a 500 filas.
- Mientras `calendar_events` y las tablas previas no estén aplicadas, la UI conserva las tareas y muestra el aviso de indisponibilidad de eventos.
- Queda ejecutar el checklist manual de permisos con dos cuentas después de aplicar las tablas en un entorno de prueba autorizado.

## Aplicación y verificación posterior

Aplicar solo en un entorno autorizado, después de foundation, tasks y daily_priorities. Esta tarea no aplica migraciones. Consultar tablas, constraints, índice, cuatro políticas, `relrowsecurity`/`relforcerowsecurity`, grants de tabla/columna y ausencia de grants a `anon`; comprobar también que `private.set_updated_at()` conserva `search_path` vacío y sus privilegios restringidos.

Ejecutar `supabase/tests/calendar_events_rls_manual.sql` únicamente en una base desechable con dos usuarios; no es una prueba automatizada y no debe ejecutarse en producción. Revisar lectura por membresía, escritura solo por autor, checks de horas, límites de texto, cascadas y actualización de `updated_at`.

## Reversa

Requiere autorización, respaldo y exportar los eventos que deban conservarse. Reversa manual destructiva: `DROP TABLE public.calendar_events CASCADE;`. No retirar `private.set_updated_at()`: la comparten otras tablas.
