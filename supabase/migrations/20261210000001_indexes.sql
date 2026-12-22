-- =====================================================================
-- 20261210000001_indexes.sql
--
-- Propósito : completar índices de consultas verificadas y claves foráneas.
-- Depende de: tasks (20261206000001), daily_priorities (20261207000001),
--             calendar_events (20261208000001), goals (20261209000001),
--             además de foundation e inbox_items.
-- Índices   : consultas reales de listado y cascadas por claves foráneas.
-- Operación : se ejecuta en una transacción; no usar CONCURRENTLY porque no
--             puede ejecutarse dentro de ella. Las tablas de features aún no
--             aplicadas se esperan vacías; foundation/inbox pueden tener filas,
--             por lo que se debe confirmar volumen y ventana antes de aplicar.
-- Rollback  : retirar únicamente estos índices con DROP INDEX IF EXISTS.
-- =====================================================================

begin;

-- Profiles.default_workspace_id usa ON DELETE SET NULL; indexar el lado hijo.
create index if not exists profiles_default_workspace_id_idx
  on public.profiles (default_workspace_id);

-- workspaces.created_by tiene ON DELETE CASCADE; el índice único existente
-- solo cubre kind='personal', no todos los espacios del usuario.
create index if not exists workspaces_created_by_idx
  on public.workspaces (created_by);

-- La eliminación de un perfil borra sus filas de Bandeja; workspace/fecha ya
-- cubre la consulta paginada real de inboxService.
create index if not exists inbox_items_created_by_idx
  on public.inbox_items (created_by);

-- taskService.listTasks filtra por workspace y ordena por position, created_at.
create index if not exists tasks_workspace_position_created_idx
  on public.tasks (workspace_id, position, created_at);

-- ON DELETE CASCADE desde profiles hacia filas creadas por el usuario.
create index if not exists tasks_created_by_idx
  on public.tasks (created_by);

-- ON DELETE CASCADE desde tasks; los índices únicos existentes empiezan por
-- workspace_id/created_by/priority_date y no indexan task_id como prefijo.
create index if not exists daily_priorities_task_id_idx
  on public.daily_priorities (task_id);

-- ON DELETE CASCADE desde profiles; el índice de lectura empieza por workspace.
create index if not exists daily_priorities_created_by_idx
  on public.daily_priorities (created_by);

-- eventService filtra por workspace/event_date y ordena también por start_time.
create index if not exists calendar_events_workspace_date_start_idx
  on public.calendar_events (workspace_id, event_date, start_time);

-- ON DELETE CASCADE desde profiles hacia filas creadas por el usuario.
create index if not exists calendar_events_created_by_idx
  on public.calendar_events (created_by);

-- goalService lista por workspace, excluye archivados opcionalmente y ordena
-- por target_date, created_at; el índice actual antepone status a ese orden.
create index if not exists goals_workspace_target_created_idx
  on public.goals (workspace_id, target_date, created_at);

-- ON DELETE CASCADE desde profiles hacia filas creadas por el usuario.
create index if not exists goals_created_by_idx
  on public.goals (created_by);

-- ON DELETE CASCADE desde goals; el índice compuesto existente empieza por
-- workspace_id y no sirve como prefijo para búsquedas solo por goal_id.
create index if not exists goal_milestones_goal_id_idx
  on public.goal_milestones (goal_id);

-- ON DELETE CASCADE desde profiles hacia filas creadas por el usuario.
create index if not exists goal_milestones_created_by_idx
  on public.goal_milestones (created_by);

commit;

-- Rollback manual no destructivo: elimina solo los índices creados arriba.
-- drop index if exists public.goal_milestones_created_by_idx;
-- drop index if exists public.goal_milestones_goal_id_idx;
-- drop index if exists public.goals_created_by_idx;
-- drop index if exists public.goals_workspace_target_created_idx;
-- drop index if exists public.calendar_events_created_by_idx;
-- drop index if exists public.calendar_events_workspace_date_start_idx;
-- drop index if exists public.daily_priorities_created_by_idx;
-- drop index if exists public.daily_priorities_task_id_idx;
-- drop index if exists public.tasks_created_by_idx;
-- drop index if exists public.tasks_workspace_position_created_idx;
-- drop index if exists public.inbox_items_created_by_idx;
-- drop index if exists public.workspaces_created_by_idx;
-- drop index if exists public.profiles_default_workspace_id_idx;
