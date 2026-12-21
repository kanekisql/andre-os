# Migración de objetivos (F6-T1)

## Estado y orden

La migración `supabase/migrations/20261209000001_goals.sql` es local y **NO APLICADA**. Orden requerido: `tasks` → `daily_priorities` → `calendar_events` → `goals`, después de foundation. Esta migración presupone que las tres tablas previas existen.

## Impacto del cambio

- Añade `public.goals` y `public.goal_milestones`, con RLS habilitado y forzado, lectura por membresía del workspace y escritura solo por el autor.
- Añade `tasks.goal_id uuid null`, una FK `ON DELETE SET NULL` e índice parcial. La reversión local elimina primero el vínculo para no borrar tareas.
- El vínculo es nullable y singular: una tarea puede pertenecer a cero o un objetivo. No se modela N:M porque cada tarea conserva una única clasificación de seguimiento; si una tarea necesitara apoyar varios objetivos se requeriría una decisión de producto explícita y una tabla de relación posterior.
- Un trigger `private` valida que la tarea y el objetivo tengan el mismo `workspace_id`. Otro trigger valida la coincidencia de workspace entre hito y objetivo.
- Los objetivos usan fechas locales `date`. El progreso se calcula desde hitos o tareas en el cliente; no se almacena ni completa automáticamente un objetivo.
- Categorías fijas: Personal, Trabajo, Salud, Finanzas, Aprendizaje y Otro. No se encontró un catálogo existente en código ni documentación.

## Privilegios y seguridad

`authenticated` recibe SELECT, INSERT/UPDATE por columnas editables y DELETE, sujeto a RLS. `anon` y `public` no reciben privilegios. En `tasks` solo se agregan `GRANT INSERT (goal_id)` y `GRANT UPDATE (goal_id)` a los grants por columna existentes. `created_by`, marcas temporales derivadas y claves no son editables directamente.

Los triggers fijan `completed_at`, `archived_at` y `done_at` según el estado; también actualizan `updated_at` mediante `private.set_updated_at()`. Los timestamps de estado mantienen consistencia: completar y archivar son estados mutuamente excluyentes; reabrir limpia ambas marcas.

## Verificación después de aplicar

Aplicar solo en entorno autorizado y después de las tablas dependientes. Verificar ambas tablas, columnas, constraints, FK `ON DELETE SET NULL` y `CASCADE`, índice parcial `tasks_goal_id_idx`, índices de goals/hitos, ocho políticas RLS, `relrowsecurity` y `relforcerowsecurity`, grants por columna y ausencia de grants a `anon`. Revisar que todas las funciones de `private` usan `set search_path = ''` y no son ejecutables por `public`, `anon` ni `authenticated`.

Ejecutar `supabase/tests/goals_rls_manual.sql` únicamente en una base local desechable con dos usuarios A/B, espacios compartidos y separados. Debe verificar lectura por membresía; escritura y borrado por autor; rechazo de tareas/hitos entre workspaces; límites de texto/categoría/fechas; timestamps; cascada de hitos; `SET NULL` de `tasks.goal_id`; y falta de acceso anónimo. No ejecutar en producción ni usar Supabase remoto en F6-T1.

## Reversión

Requiere autorización y respaldo. Reversión destructiva sugerida, en ese orden: retirar trigger/índice y columna `tasks.goal_id`; eliminar `goal_milestones`; eliminar `goals`; y retirar funciones `private` creadas por esta migración, después de confirmar que ningún otro objeto depende de ellas. Los pasos SQL están comentados al final de la migración.

## Riesgos y pendientes

El progreso depende de la carga de datos disponible en el cliente. Los recordatorios son derivados y no envían notificaciones; su presentación pertenece a F6-T3/T4. La visibilidad/escritura RLS no se verificó contra una base remota.


## Dependencias y ALTER de tasks

Orden local requerido: tasks -> daily_priorities -> calendar_events -> goals. Esta migracion permanece NO APLICADA. Incluye ALTER TABLE public.tasks ADD COLUMN goal_id uuid NULL REFERENCES public.goals(id) ON DELETE SET NULL, con guardas idempotentes en el SQL, su indice parcial y grants de columna. No aplicar antes de existir las tres tablas anteriores ni desde este checklist.
