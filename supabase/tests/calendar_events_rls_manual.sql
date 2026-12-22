-- SOLO ejecutar manualmente en una base desechable; nunca en producción.
-- Requiere foundation, tasks, daily_priorities y calendar_events aplicadas,
-- dos usuarios autenticados A/B, y workspaces compartidos y separados.
-- No ejecutar este archivo como parte de las pruebas automatizadas.

-- Como A, crear un evento de todo el día y otro con horas. Como miembro del
-- workspace, B puede leerlos; como autor A puede editarlos y borrarlos.
-- Como B, intentar editar o borrar eventos creados por A: no deben cambiar.
-- Como A, intentar insertar indicando created_by de B: debe rechazarse; la
-- columna tampoco está incluida en el GRANT de INSERT.
-- Como anon, SELECT/INSERT/UPDATE/DELETE deben carecer de privilegios.

-- Restricciones que deben rechazarse al probar INSERT como authenticated:
-- title vacío o solo espacios; title > 200; description > 2000;
-- end_time sin start_time; end_time <= start_time.
-- Deben aceptarse horas nulas (todo el día), start_time sin end_time, y un
-- intervalo donde end_time > start_time. event_date es una fecha local date;
-- no se interpreta como instante ni se convierte según timezone.

-- Verificar actualización automática de updated_at, cascada al borrar el
-- workspace o perfil, las cuatro políticas de RLS, RLS enabled + forced,
-- GRANTs por columna, ausencia de privilegios anon e índice por workspace y
-- fecha. Consultar docs/MIGRACION_CALENDAR_EVENTS.md para el procedimiento.
