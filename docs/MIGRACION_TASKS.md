# Migración de tareas Kanban (F3-T1)

## Propósito y estado

Prepara `public.tasks` para tareas de Kanban ligadas a un workspace y permite convertir una idea de Bandeja en una tarea una sola vez. La migración está **preparada, no aplicada**; su aplicación requiere autorización explícita.

Archivo: `supabase/migrations/20261206000001_tasks.sql`. Depende de foundation (`20261122000001`) e inbox_items (`20261122000002`). La 0003 (`20261122000003_optional_revoke_rls_auto_enable.sql`) es una migración opcional diferida que revoca EXECUTE de `public.rls_auto_enable()` a `public`, `anon` y `authenticated`. Afecta un objeto de plataforma y fue separada para aprobación; no debe fusionarse con tasks, que tiene otro objetivo y riesgo. El nuevo archivo usa timestamp posterior, sin ocupar ni sustituir el ordinal 0003.

## Esquema y seguridad

- `id`, `workspace_id`, `created_by`: UUID. `created_by` toma `auth.uid()` y referencia directamente `auth.users(id)` según el diseño F3-T1.
- `title`: 1–200 caracteres no blancos; `description`: hasta 2000 caracteres.
- `status`: `todo`, `in_progress`, `done`; `priority`: `low`, `medium`, `high`.
- `due_date` es `date`; `completed_at`, `timestamptz`; `position` ordena tareas dentro de una columna.
- `source_inbox_item_id` referencia `inbox_items` con `ON DELETE SET NULL` y un índice único parcial evita conversiones duplicadas.
- Un trigger BEFORE INSERT/UPDATE of status, SECURITY INVOKER, fija `completed_at` al entrar en `done` y lo limpia al salir. Un CHECK protege la coherencia. El trigger compartido `private.set_updated_at()` mantiene `updated_at`.
- Índices para `(workspace_id, status, position)` y vencimientos abiertos con fecha.
- RLS está habilitado y forzado. SELECT permite a miembros del workspace ver tareas; INSERT/UPDATE/DELETE requieren además ser el creador. En workspaces compartidos los miembros pueden leer tareas, pero solo el autor puede modificarlas o borrarlas. INSERT comprueba que la idea de origen pertenezca al mismo workspace.
- `authenticated` recibe SELECT, INSERT solo de las columnas permitidas, UPDATE solo de campos editables y DELETE. Sin acceso a `anon`; REVOKE explícito a `PUBLIC`, `anon` y `authenticated` antes de los GRANT.

## Impacto

Añade una tabla y tres índices cuando se aplique. No modifica datos existentes ni cambia `inbox_items`; no añade RPC ni funciones `SECURITY DEFINER`. Riesgo bajo: tabla nueva y políticas propias. Las tareas se eliminan en cascada al eliminar el workspace; si se elimina una idea, la tarea se conserva y su referencia queda nula.

Diferencia de referencia: `inbox_items.created_by` referencia `public.profiles(id)` con cascada; esta tabla usa la referencia directa solicitada a `auth.users(id)` y no especifica acción de borrado (NO ACTION). Revisar antes de aplicar si se requiere alineación con inbox_items.

## Aplicación autorizada

La documentación del repositorio establece preparar migraciones y esperar aprobación, pero no identifica si las anteriores se aplicaron por MCP o CLI ni registra un comando previo. Cuando se autorice, aplicar únicamente `supabase/migrations/20261206000001_tasks.sql` mediante el flujo MCP `apply_migration`, enviando el nombre y el SQL completo. No ejecutar `supabase db push`: el estado remoto conocido solo incluye foundation e inbox_items con timestamps distintos a los nombres locales y no hay una reconciliación segura documentada. Esta tarea no ha conectado con Supabase.

## Verificación posterior a la autorización

1. Revisar Supabase Security Advisor y Performance Advisor; resolver avisos nuevos.
2. Consultar `pg_policies` para `public.tasks` y confirmar las cuatro políticas y expresiones.
3. Revisar `information_schema.role_table_grants`, `information_schema.column_privileges`, `pg_class.relrowsecurity` y `relforcerowsecurity`; confirmar que anon no tiene permisos.
4. Ejecutar manualmente los casos de `supabase/tests/tasks_rls_manual.sql` en una base de prueba. No ejecutar ese guion en producción.
5. Confirmar el timestamp aplicado en el registro remoto y actualizar el registro local de sincronización. No renombrar migraciones ya aplicadas.

## Reversa y versionado

La reversa manual es `DROP TABLE public.tasks;`, que elimina tareas e índices; se incluye comentada al final del SQL y requiere aprobación. No retirar foundation ni inbox_items. Antes de revertir, exportar las tareas que deban preservarse.

Remotamente solo constan foundation e inbox_items con timestamps distintos a los archivos locales; la 0003 permanece diferida. No asumir que `db push` puede reconciliar esos historiales. Tras autorización, registrar el timestamp remoto realmente aplicado y mantener el SQL versionado localmente sin reescribir los archivos históricos. Conciliar los timestamps existentes en una tarea separada antes de usar un flujo CLI automático.
