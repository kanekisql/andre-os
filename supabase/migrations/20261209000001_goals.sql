-- =====================================================================
-- 20261209000001_goals.sql
--
-- Propósito : objetivos, hitos y vínculo opcional desde tasks.
-- Tablas    : public.goals, public.goal_milestones; ALTER public.tasks.
-- Depende de: foundation, tasks, daily_priorities y calendar_events.
-- Seguridad : RLS habilitado y forzado; lectura por membresía y escritura
--             solo por el autor; privilegios mínimos por columna.
-- Progreso  : derivado en cliente desde hitos o tareas vinculadas.
-- Reversión : manual y destructiva; DROP comentado al final.
-- =====================================================================

begin;

create table public.goals (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  created_by    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  description   text check (description is null or char_length(description) <= 2000),
  category      text not null default 'Otro'
                  check (category in ('Personal', 'Trabajo', 'Salud', 'Finanzas', 'Aprendizaje', 'Otro')),
  start_date    date not null default current_date,
  target_date   date,
  status        text not null default 'active' check (status in ('active', 'completed', 'archived')),
  completed_at  timestamptz,
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint goals_target_date_check check (target_date is null or target_date >= start_date),
  constraint goals_status_timestamps_check check (
    (status = 'completed') = (completed_at is not null)
    and (status = 'archived') = (archived_at is not null)
  )
);

comment on table public.goals is
  'Objetivos propios de un workspace. Su progreso se deriva de hitos o tareas vinculadas y no se almacena.';
comment on column public.goals.category is
  'Categoría fija de producto: Personal, Trabajo, Salud, Finanzas, Aprendizaje u Otro.';
comment on column public.goals.target_date is
  'Fecha objetivo opcional; si existe, no puede ser anterior a start_date.';
comment on column public.goals.completed_at is
  'Marca temporal de finalización manual; los objetivos no se completan automáticamente por porcentaje.';
comment on column public.goals.archived_at is
  'Marca temporal de archivo; se limpia al reabrir el objetivo.';

create index goals_workspace_status_target_idx
  on public.goals (workspace_id, status, target_date);

create table public.goal_milestones (
  id            uuid primary key default gen_random_uuid(),
  goal_id       uuid not null references public.goals (id) on delete cascade,
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  created_by    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  due_date      date,
  done          boolean not null default false,
  done_at       timestamptz,
  position      double precision not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint goal_milestones_done_at_check check (done = (done_at is not null))
);

comment on table public.goal_milestones is
  'Hitos ordenables de un objetivo; al borrar el objetivo, sus hitos se borran en cascada.';
comment on column public.goal_milestones.position is
  'Orden numérico de presentación dentro del objetivo.';

create index goal_milestones_workspace_goal_position_idx
  on public.goal_milestones (workspace_id, goal_id, position);

create trigger goals_set_updated_at
  before update on public.goals
  for each row execute function private.set_updated_at();

create trigger goal_milestones_set_updated_at
  before update on public.goal_milestones
  for each row execute function private.set_updated_at();

create or replace function private.set_goal_status_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' then
    if tg_op = 'INSERT' or old.status is distinct from 'completed' or new.completed_at is null then
      new.completed_at = now();
    end if;
  else
    new.completed_at = null;
  end if;
  if new.status = 'archived' then
    if tg_op = 'INSERT' or old.status is distinct from 'archived' or new.archived_at is null then
      new.archived_at = now();
    end if;
  else
    new.archived_at = null;
  end if;
  return new;
end;
$$;

revoke all on function private.set_goal_status_timestamps() from public, anon, authenticated;

create trigger goals_set_status_timestamps
  before insert or update of status on public.goals
  for each row execute function private.set_goal_status_timestamps();

create or replace function private.set_goal_milestone_done_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.done then
    if tg_op = 'INSERT' or old.done is distinct from true or new.done_at is null then
      new.done_at = now();
    end if;
  else
    new.done_at = null;
  end if;
  return new;
end;
$$;

revoke all on function private.set_goal_milestone_done_at() from public, anon, authenticated;

create trigger goal_milestones_set_done_at
  before insert or update of done on public.goal_milestones
  for each row execute function private.set_goal_milestone_done_at();

create or replace function private.validate_goal_milestone_workspace()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  goal_workspace uuid;
begin
  select g.workspace_id into goal_workspace from public.goals g where g.id = new.goal_id;
  if goal_workspace is null or goal_workspace is distinct from new.workspace_id then
    raise exception using errcode = '23514', message = 'El hito y el objetivo deben pertenecer al mismo espacio.';
  end if;
  return new;
end;
$$;

revoke all on function private.validate_goal_milestone_workspace() from public, anon, authenticated;

create trigger goal_milestones_validate_workspace
  before insert or update of goal_id, workspace_id on public.goal_milestones
  for each row execute function private.validate_goal_milestone_workspace();

alter table public.tasks
  add column goal_id uuid references public.goals (id) on delete set null;

comment on column public.tasks.goal_id is
  'Objetivo opcional de esta tarea. La FK nullable modela una tarea en cero o un objetivo, no una relación muchos-a-muchos.';

create index tasks_goal_id_idx on public.tasks (goal_id) where goal_id is not null;

create or replace function private.validate_task_goal_workspace()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  goal_workspace uuid;
begin
  if new.goal_id is null then
    return new;
  end if;
  select g.workspace_id into goal_workspace from public.goals g where g.id = new.goal_id;
  if goal_workspace is null or goal_workspace is distinct from new.workspace_id then
    raise exception using errcode = '23514', message = 'La tarea y el objetivo deben pertenecer al mismo espacio.';
  end if;
  return new;
end;
$$;

revoke all on function private.validate_task_goal_workspace() from public, anon, authenticated;

create trigger tasks_validate_goal_workspace
  before insert or update of goal_id, workspace_id on public.tasks
  for each row execute function private.validate_task_goal_workspace();

revoke all on table public.goals from public, anon, authenticated;
revoke all on table public.goal_milestones from public, anon, authenticated;

alter table public.goals enable row level security;
alter table public.goals force row level security;
alter table public.goal_milestones enable row level security;
alter table public.goal_milestones force row level security;

grant select on public.goals to authenticated;
grant insert (workspace_id, title, description, category, start_date, target_date)
  on public.goals to authenticated;
grant update (title, description, category, start_date, target_date, status)
  on public.goals to authenticated;
grant delete on public.goals to authenticated;

grant select on public.goal_milestones to authenticated;
grant insert (goal_id, workspace_id, title, due_date, position)
  on public.goal_milestones to authenticated;
grant update (title, due_date, done, position)
  on public.goal_milestones to authenticated;
grant delete on public.goal_milestones to authenticated;

-- Añade exclusivamente la columna opcional a los privilegios por columna ya concedidos para tasks.
grant insert (goal_id) on public.tasks to authenticated;
grant update (goal_id) on public.tasks to authenticated;

create policy goals_select_member
  on public.goals for select to authenticated
  using (
    workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy goals_insert_own_member
  on public.goals for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy goals_update_own_member
  on public.goals for update to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  )
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy goals_delete_own_member
  on public.goals for delete to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy goal_milestones_select_member
  on public.goal_milestones for select to authenticated
  using (
    workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy goal_milestones_insert_own_member
  on public.goal_milestones for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.goals g
       where g.id = goal_milestones.goal_id
         and g.workspace_id = goal_milestones.workspace_id
    )
  );

create policy goal_milestones_update_own_member
  on public.goal_milestones for update to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  )
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy goal_milestones_delete_own_member
  on public.goal_milestones for delete to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

commit;

-- Reversión manual y destructiva: primero retirar funciones/triggers/índice/FK.
-- No ejecutar sin aprobación y respaldo.
-- drop trigger tasks_validate_goal_workspace on public.tasks;
-- drop function private.validate_task_goal_workspace();
-- drop index public.tasks_goal_id_idx;
-- alter table public.tasks drop column goal_id;
-- drop table public.goal_milestones cascade;
-- drop table public.goals cascade;
-- drop function private.validate_goal_milestone_workspace();
-- drop function private.set_goal_milestone_done_at();
-- drop function private.set_goal_status_timestamps();
