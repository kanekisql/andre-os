-- SOLO ejecutar manualmente en una base desechable; nunca en producción.
-- Requiere foundation, tasks, daily_priorities, calendar_events y goals,
-- dos usuarios autenticados A/B, un workspace compartido y otro separado.
-- NO ejecutar durante pruebas automatizadas ni contra Supabase remoto.

-- Como A, crear objetivo e hitos en su workspace; B miembro puede leerlos,
-- pero editar/borrar filas creadas por A debe ser rechazado por RLS.
-- Intentar insertar created_by de otra cuenta debe rechazarse (la columna no
-- se concede para INSERT). Como anon, SELECT/INSERT/UPDATE/DELETE carecen de acceso.

-- Como A, enlazar su tarea a un objetivo del mismo workspace: debe funcionar.
-- Enlazar a un objetivo de otro workspace o actualizar workspace_id/goal_id
-- para romper la coincidencia debe fallar por private.validate_task_goal_workspace.
-- Una tarea puede tener un único goal_id nullable; borrar el objetivo debe
-- conservar la tarea con goal_id NULL. No hay relación N:M.

-- Deben rechazarse: título vacío o >200, descripción >2000, categoría ajena
-- al enum, fecha real inválida y target_date anterior a start_date.
-- status=completed fija completed_at; archived fija archived_at; reabrir limpia
-- ambas marcas. Ningún porcentaje completa un objetivo automáticamente.

-- Hitos: título vacío o >200 falla; due_date puede ser NULL. Un milestone cuyo
-- goal_id y workspace_id no coincidan (incluido objetivo de otra cuenta/espacio)
-- debe fallar. done=true fija done_at; done=false lo limpia. Borrar el objetivo
-- elimina hitos en cascada. Confirmar updated_at, RLS enabled + forced, índices,
-- grants por columna y ausencia total de permisos anon.
-- Ver docs/MIGRACION_GOALS.md para consultas posteriores. NO EJECUTAR en producción.
