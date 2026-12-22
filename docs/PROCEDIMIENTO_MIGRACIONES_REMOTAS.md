# Procedimiento para migraciones remotas

## 0. Alcance y autorización requerida

Este procedimiento es una guía para una futura aplicación de migraciones de ANDRE OS. No autoriza su ejecución. **No ejecutar consultas de escritura, migraciones, scripts manuales, regeneración remota de tipos ni cambios en Supabase sin autorización explícita del usuario para esa operación.** La revisión F7-T2/T3 solo prepara SQL y documentación local.

No usar este documento como permiso implícito para operar sobre producción. Preferir primero un proyecto de prueba con datos sintéticos y respaldo confirmado.

## 1. Estado remoto conocido y diferencia de IDs

- El repositorio contiene `20261122000001_foundation.sql` y `20261122000002_inbox_items.sql`; `docs/DATABASE.md` documenta esos IDs locales. `docs/WORKLOG.md` dice que, según el propietario, 0001 y 0002 se aplicaron en Supabase, pero no registra herramienta ni timestamps remotos.
- `docs/MIGRACION_TASKS.md` indica que el remoto tiene timestamps distintos y que no se ha conciliado el historial. README no identifica IDs ni método de aplicación. `docs/DATABASE.md:63` conserva una descripción histórica que presenta varias tablas como aún no existentes, y `DATABASE.md:84` dice que no hubo verificación contra Supabase real; esto contrasta con el reporte de `WORKLOG.md:72`. Tratar el estado remoto como no verificado, no resolver la contradicción por inferencia.
- Los IDs remotos reportados para comparar son `20261129064352` (foundation) y `20261129064415` (inbox_items), presuntamente aplicados por MCP. **No están documentados con esos valores en README/docs revisados.** El timeout reportado deja la comparación pendiente; no se intentará conexión remota desde esta revisión.
- La lectura estática de los dos SQL locales coincide en estructura general con la documentación local de perfiles, workspaces, membresías, inbox, RLS y grants. Esto no prueba que el SQL remoto, su historial ni sus objetos sean iguales.

Cuando exista conexión y autorización, comparar primero el historial:

```sql
select version, name
from supabase_migrations.schema_migrations
order by 1;
```

Esperar y registrar si aparecen los dos IDs remotos reportados, qué nombres tienen y si corresponden al contenido esperado. Comparar también el inventario de tablas, columnas, RLS y políticas con las consultas de la sección 4. No corregir ni reparar el historial como parte de la comparación.

## 2. Respaldo previo

- [ ] Confirmar el plan de respaldo/PITR y la retención disponible en el proyecto correcto.
- [ ] Si no hay PITR confirmado, obtener una exportación verificable siguiendo el procedimiento aprobado del proyecto.
- [ ] Registrar hora, proyecto/entorno, alcance y responsable del respaldo; confirmar que puede restaurarse.
- [ ] No continuar mientras el respaldo no esté confirmado y la autorización explícita no cubra el entorno y las migraciones indicadas.

## 3. Comprobaciones previas

- [ ] Confirmar conexión, proyecto, entorno y rol activo; verificar que no sea producción salvo autorización explícita para producción.
- [ ] Leer el historial de migraciones y comparar IDs antes de enviar SQL.
- [ ] Revisar tablas/columnas existentes y detectar colisiones de nombres o datos que incumplan CHECK/UNIQUE/FK.
- [ ] Guardar una línea base de Security Advisor y Performance Advisor para comparar luego.
- [ ] Confirmar que no haya datos reales conflictivos con las restricciones nuevas; usar muestras sintéticas en pruebas.
- [ ] Registrar rama y commit exactos que se aplicarán, incluidos `20261210000001_indexes.sql` y su test/documentación asociados.
- [ ] Confirmar presencia de las variables necesarias sin mostrar ni copiar valores secretos. Este procedimiento no lee variables de entorno.
- [ ] Revisar tamaño de tablas y ventana de mantenimiento: la migración de índices no usa `CONCURRENTLY` porque está dentro de una transacción; los índices sobre foundation/inbox pueden bloquear escrituras durante su construcción.
- [ ] Tener una persona responsable de observar y detener la secuencia si falla una comprobación.

## 4. Orden, dependencias y comprobación tras cada migración

Aplicar únicamente una migración autorizada por vez y verificar su resultado antes de continuar.

| Orden | Archivo | Objetos principales | Dependencia inmediata |
|---:|---|---|---|
| 1 | `20261206000001_tasks.sql` | `public.tasks` | foundation e `inbox_items` |
| 2 | `20261207000001_daily_priorities.sql` | `public.daily_priorities` | Tasks |
| 3 | `20261208000001_calendar_events.sql` | `public.calendar_events` | foundation; por orden operativo, Tasks y Priorities |
| 4 | `20261209000001_goals.sql` | `public.goals`, `public.goal_milestones`, `tasks.goal_id` | Tasks; se conserva el orden documentado después de Priorities y Calendar |
| 5 | `20261210000001_indexes.sql` | índices de consultas/FKs | las cuatro migraciones anteriores y foundation/inbox |

Columnas esperadas (contrastarlas con el SQL versionado):

- `tasks`: `id, workspace_id, created_by, title, description, status, priority, due_date, completed_at, position, source_inbox_item_id, created_at, updated_at, goal_id`.
- `daily_priorities`: `id, workspace_id, created_by, task_id, priority_date, slot, created_at`.
- `calendar_events`: `id, workspace_id, created_by, title, description, event_date, start_time, end_time, created_at, updated_at`.
- `goals`: `id, workspace_id, created_by, title, description, category, start_date, target_date, status, completed_at, archived_at, created_at, updated_at`.
- `goal_milestones`: `id, goal_id, workspace_id, created_by, title, due_date, done, done_at, position, created_at, updated_at`.

Después de **cada** aplicación, consultar solo lectura y guardar el resultado:

```sql
-- Tablas presentes y RLS enabled/forced
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = any (array['tasks','daily_priorities','calendar_events','goals','goal_milestones']);

-- Columnas y tipos reales de las tablas presentes
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = any (array['tasks','daily_priorities','calendar_events','goals','goal_milestones'])
order by table_name, ordinal_position;

-- Políticas, roles, operación, USING y WITH CHECK
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = any (array['tasks','daily_priorities','calendar_events','goals','goal_milestones'])
order by tablename, policyname;

-- Privilegios de tabla y de columna para anon/authenticated
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = any (array['tasks','daily_priorities','calendar_events','goals','goal_milestones'])
  and grantee in ('anon','authenticated','PUBLIC')
order by table_name, grantee, privilege_type;

select table_name, column_name, grantee, privilege_type
from information_schema.column_privileges
where table_schema = 'public'
  and table_name = any (array['tasks','daily_priorities','calendar_events','goals','goal_milestones'])
  and grantee in ('anon','authenticated','PUBLIC')
order by table_name, column_name, grantee, privilege_type;

-- Triggers e índices existentes
select event_object_table, trigger_name, event_manipulation, action_timing, action_statement
from information_schema.triggers
where event_object_schema = 'public'
  and event_object_table = any (array['tasks','daily_priorities','calendar_events','goals','goal_milestones'])
order by event_object_table, trigger_name;

select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = any (array['profiles','workspaces','inbox_items','tasks','daily_priorities','calendar_events','goals','goal_milestones'])
order by tablename, indexname;
```

Comprobar también en el historial que figura exactamente la migración recién autorizada y que no se avanzó ninguna posterior. Para la migración de índices, confirmar además los 13 nombres declarados en `20261210000001_indexes.sql`, incluido que no haya índices homónimos con definición distinta. No avanzar ante discrepancia de grants, política, trigger, índice, tabla o columna.

## 5. Validación manual de RLS con dos usuarios y dos workspaces

Usar exclusivamente datos sintéticos creados para la prueba. Preparar usuarios A y B y workspaces W1 y W2: A y B miembros de W1 para comprobar escritura por autor; A miembro de W2 y B no miembro para comprobar aislamiento de workspace. Nunca usar filas reales. Los archivos `supabase/tests/*_manual.sql` son guiones comentados/checklists, no pruebas automáticas; ejecutarlos solo con autorización explícita y en una base de prueba. Registrar IDs de filas de prueba y limpiar al final.

- [ ] Como A, crear tarea, evento y objetivo en W1. Como B, miembro de W1, confirmar lectura según políticas; intentar editar/borrar filas creadas por A y confirmar que no cambian.
- [ ] Como A, crear filas en W2. Como B, no miembro de W2, confirmar que SELECT no devuelve filas y que INSERT/UPDATE/DELETE están denegados o no afectan filas.
- [ ] Como B (rol `anon`, sin JWT autenticado), intentar SELECT/INSERT/UPDATE/DELETE en las cinco tablas. Confirmar ausencia de privilegios.
- [ ] Intentar falsificar `created_by` de A al insertar como B en cada tabla; confirmar denegación por columna y/o RLS/trigger.
- [ ] Intentar actualizar `workspace_id` de una fila de W1 a W2. Debe denegarse por privilegios/política; confirmar que no se movió.
- [ ] Intentar vincular una tarea de W1 a un objetivo de W2; debe fallar por el trigger de workspace.
- [ ] Intentar insertar una prioridad en W2 que referencia una tarea de W1; debe fallar por validación del trigger.
- [ ] Probar FK y cascadas: eliminar una tarea sintética debe retirar sus prioridades; eliminar un objetivo sintético debe retirar hitos y dejar su tarea con `goal_id NULL`.
- [ ] Usar `tasks_rls_manual.sql`, `daily_priorities_rls_manual.sql`, `calendar_events_rls_manual.sql` y `goals_rls_manual.sql` como listas de pasos para sus tablas.
- [ ] Limpiar solo filas sintéticas por los IDs registrados, en orden hijo→padre; verificar que el conteo de datos previos no cambió. No borrar workspaces ni usuarios de prueba compartidos.

## 6. Regenerar tipos TypeScript y compararlos

Después de validar el esquema, y solo con autorización/conexión confirmadas, generar tipos hacia un archivo temporal con el CLI y project ref aprobado; no imprimir secretos ni reemplazar el archivo manual a ciegas. Comparar `Row`, `Insert`, `Update`, nulabilidad, defaults y `Relationships` con las cinco tablas y sus FKs. Confirmar que `tasks.goal_id` sea nullable y que `daily_priorities`, `calendar_events`, `goals` y `goal_milestones` coincidan con SQL. Revisar el diff, typecheck y servicios; incorporar el tipo generado únicamente tras revisión. El repositorio marca esos tipos como manuales en `src/types/database.ts`.

## 7. Pruebas funcionales de la aplicación

- [ ] Tasks: crear, editar, mover por estado, completar/reabrir, fecha, orden, vínculo Inbox y vínculo Goal; verificar autor/workspace y persistencia tras recarga.
- [ ] Priorities: seleccionar hasta tres tareas abiertas por fecha/workspace, reordenar, cambiar fecha y eliminar; comprobar rechazo de tareas completadas y rollback visual en error.
- [ ] Calendar: leer intervalo de fechas, crear/editar/eliminar eventos y completar/reprogramar tareas; revisar fechas locales y permisos.
- [ ] Goals: crear/editar, cambiar estado manualmente, hitos, progreso derivado, vínculo/desvínculo de tareas y borrado que conserva tarea.
- [ ] Repetir con A/B y W1/W2; revisar errores RLS sin exponer datos de otra cuenta.
- [ ] Comparar Security Advisor y Performance Advisor contra la línea base; registrar nuevos avisos sin ocultarlos.

## 8. Recuperación ante fallos

```text
¿Falló durante una migración?
  ├─ Sí: detener secuencia. La transacción debe revertir esa migración.
  │      Confirmar estado de tablas/índices e historial; diagnosticar causa.
  │      No avanzar ni volver a enviar a ciegas.
  └─ No, pero hay fallo funcional tras aplicar:
         Preferir una migración correctiva nueva, revisada y autorizada.
         Si la corrección hacia adelante no es viable:
           evaluar rollback manual como último recurso, paso a paso,
           con respaldo restaurado/verificado y revisión de dependencias.
           La restauración desde respaldo/PITR es otra opción documentada;
           confirmar alcance y pérdida temporal de datos antes de elegirla.
```

Nunca ejecutar rollback automático ni en bloque. No reparar el historial sin entender por qué diverge. No usar `supabase db push`. No editar migraciones ya aplicadas. No ejecutar `DROP ... CASCADE` sin inspeccionar dependencias y obtener autorización explícita. Si el resultado no es inequívoco, detenerse y escalar con logs redactados.

## 9. Criterio de cierre y registro

Cerrar solo cuando las migraciones autorizadas aparezcan en el historial, las consultas de catálogo/grants/RLS/triggers/índices pasen, los dos usuarios y dos workspaces superen el checklist, la app pase las pruebas, advisors tengan comparación registrada y los tipos estén revisados.

Registrar en `docs/WORKLOG.md`: fecha/entorno, rama y commit, IDs/nombres remotos observados, respaldo confirmado, migraciones aplicadas en orden, resultados de cada comprobación, pruebas, diferencias de advisors, incidentes/recuperación y pendientes. No registrar secretos ni datos personales.

### Comprobaciones pendientes

- [ ] Comparar `20261129064352` y `20261129064415` con `supabase_migrations.schema_migrations`; pendiente por timeout reportado. No se intentó conectar desde F7-T2/T3.
- [ ] Confirmar contra catálogo remoto que foundation/inbox tienen exactamente las columnas, políticas y grants descritos por los SQL locales.
- [ ] Confirmar respaldo/PITR, advisors, carga de tablas, permisos y resultados RLS reales antes de autorizar cualquier aplicación.
