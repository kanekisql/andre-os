# Migración de prioridades diarias (F4-T2)

## Propósito y estado

Prepara `public.daily_priorities` para que cada usuario miembro de un workspace guarde hasta tres tareas abiertas por fecha local. La migración está **NO APLICADA**: solo está preparada localmente y no modifica datos existentes. Orden requerido: `tasks` → `daily_priorities`; aplicar `daily_priorities` antes de `tasks` no es válido.

Archivo: `supabase/migrations/20261207000001_daily_priorities.sql`. Depende de foundation (`20261122000001`) y de tasks (`20261206000001_tasks.sql`), que **debe aplicarse antes**. No se ha aplicado ninguna migración como parte del cierre de Fase 4.

## Esquema, integridad y seguridad

- UUID `id`, `workspace_id`, `created_by`, `task_id`, `priority_date`, `slot` 1–3 y `created_at`.
- `created_by` usa `auth.uid()` por defecto. La tarea y workspace se validan en un trigger `private` SECURITY INVOKER con `search_path` vacío. La tarea debe ser visible bajo el RLS de tasks, pertenecer al mismo workspace y no tener `status = 'done'` al asociarla.
- Dos restricciones únicas limitan a tres slots por usuario/workspace/fecha y evitan repetir la misma tarea en el día. Índice de lectura por `(workspace_id, created_by, priority_date)`.
- RLS está habilitado y forzado. Cada operación requiere que `created_by = auth.uid()` y que el usuario pertenezca al workspace. Las prioridades son personales: otro miembro no las ve aunque pueda leer la tarea.
- GRANTs mínimos: SELECT y DELETE de tabla; INSERT solo de `workspace_id`, `task_id`, `priority_date`, `slot`; UPDATE solo de `slot`, `priority_date`. No se concede acceso a `anon`.
- XP, nivel y racha no se almacenan en esta tabla; se derivan del historial.

## Reordenamiento de slots

No hay slot temporal: el CHECK solo acepta 1–3 y la unicidad del slot es inmediata. Las llamadas PostgREST individuales no pueden intercambiar dos slots de forma atómica. Para F4-T2 se usará borrar la prioridad del slot anterior y después insertarla en el slot nuevo. Si el INSERT falla, el cliente deberá restaurar la fila anterior; puede existir un intervalo breve sin esa prioridad. No se añade RPC en esta migración.

En F4-T3, `reorderPriorities` lee las filas del día, las borra y las inserta de nuevo en el orden solicitado, asignando slots consecutivos desde 1. Si la inserción falla, intenta restaurar todas las filas originales y devuelve un error que distingue entre restauración correcta e incompleta. El borrado y la inserción son llamadas separadas, no una transacción: durante el intervalo puede faltar el día completo y la restauración también puede fallar (por ejemplo, si cambia el acceso o hay una caída de red). En ese caso el error indica que se debe actualizar la lista y revisar el día. La operación valida que los IDs solicitados correspondan exactamente a las filas leídas, pero no evita una escritura concurrente entre lectura y borrado; al fallar una restricción única se intenta restaurar la lectura original.

## Impacto y riesgos

Añade una tabla, un índice, cuatro políticas RLS, un trigger y una función auxiliar privada. Borrar una tarea, workspace o perfil elimina sus prioridades por cascada. Las prioridades son personales incluso en workspaces compartidos. El trigger bloquea prioridades nuevas o cambios de referencia a tareas completadas; las filas históricas permanecen si una tarea priorizada se completa posteriormente.

## Aplicación cuando exista autorización

Aplicar ambas migraciones mediante MCP `apply_migration`, en este orden y usando el SQL completo de cada archivo:

1. `supabase/migrations/20261206000001_tasks.sql`
2. `supabase/migrations/20261207000001_daily_priorities.sql`

No usar `supabase db push`: el historial remoto conocido tiene timestamps diferentes a los archivos locales y requiere conciliación separada. Esta tarea solo prepara archivos locales.

## Verificación posterior

1. Revisar Supabase Security Advisor y Performance Advisor.
2. Consultar `pg_policies` y confirmar las cuatro políticas, autor y pertenencia al workspace.
3. Revisar `information_schema.role_table_grants`, `information_schema.column_privileges`, `pg_class.relrowsecurity` y `relforcerowsecurity`; confirmar RLS forzado, grants por columna y ausencia de privilegios `anon`.
4. Confirmar que `private.validate_daily_priority_task()` tenga `search_path` vacío y EXECUTE revocado a `public`, `anon` y `authenticated`.
5. Ejecutar manualmente `supabase/tests/daily_priorities_rls_manual.sql` solo en una DB desechable. No ejecutar en producción.
6. Regenerar tipos TypeScript desde la base aplicada y reemplazar el tipo manual de `daily_priorities` en `src/types/database.ts`.

## Reversa

La reversa manual es `DROP TABLE public.daily_priorities CASCADE;`, que elimina prioridades, políticas, índice y trigger. La función auxiliar debe retirarse también con `DROP FUNCTION private.validate_daily_priority_task();`. Exportar primero cualquier historial que deba conservarse. Requiere autorización y respaldo; no retirar tasks ni foundation.
