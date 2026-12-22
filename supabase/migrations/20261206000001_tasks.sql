-- =====================================================================
-- 20261206000001_tasks.sql
--
-- Propósito : tareas de Kanban por espacio de trabajo y conversión única
--             de una idea de Bandeja en tarea.
-- Tablas    : public.tasks
-- Depende de: 20261122000001_foundation.sql, 20261122000002_inbox_items.sql
-- Seguridad : RLS por operación; lectura por membresía y escritura/borrado
--             solo por el creador; privilegios mínimos por columna.
-- Reversión : supabase/rollback (manual; DROP comentado al final)
-- =====================================================================

begin;

create table public.tasks (
  id                    uuid primary key default gen_random_uuid(),
  workspace_id          uuid not null references public.workspaces (id) on delete cascade,
  created_by            uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title                 text not null check (char_length(btrim(title)) between 1 and 200),
  description           text check (description is null or char_length(description) <= 2000),
  status                text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  priority              text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date              date,
  completed_at          timestamptz,
  position              double precision not null default 0,
  source_inbox_item_id  uuid references public.inbox_items (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint tasks_status_completed_at_check
    check ((status = 'done') = (completed_at is not null))
);

comment on table public.tasks is
  'Tareas Kanban pertenecientes a un espacio de trabajo; una idea de Bandeja puede originar una sola tarea.';
comment on column public.tasks.position is
  'Orden numérico dentro de la columna Kanban (workspace_id, status).';
comment on column public.tasks.source_inbox_item_id is
  'Idea de Bandeja que originó la tarea; se conserva nula si la idea se elimina.';

create index tasks_workspace_status_position_idx
  on public.tasks (workspace_id, status, position);

create index tasks_workspace_due_date_open_idx
  on public.tasks (workspace_id, due_date)
  where status <> 'done' and due_date is not null;

create unique index tasks_source_inbox_item_unique_idx
  on public.tasks (source_inbox_item_id)
  where source_inbox_item_id is not null;

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function private.set_updated_at();

-- Al completar se fija la fecha; al reabrir se limpia. SECURITY INVOKER
-- (predeterminado), sin privilegios elevados.
create or replace function private.set_task_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'done' then
    if tg_op = 'INSERT' then
      new.completed_at = now();
    elsif old.status is distinct from 'done' then
      new.completed_at = now();
    elsif new.completed_at is null then
      new.completed_at = now();
    end if;
  else
    new.completed_at = null;
  end if;
  return new;
end;
$$;

revoke all on function private.set_task_completed_at() from public, anon, authenticated;

create trigger tasks_set_completed_at
  before insert or update of status on public.tasks
  for each row execute function private.set_task_completed_at();

revoke all on table public.tasks from public, anon, authenticated;

alter table public.tasks enable row level security;
alter table public.tasks force row level security;

grant select on public.tasks to authenticated;
grant insert (workspace_id, title, description, status, priority, due_date, position, source_inbox_item_id)
  on public.tasks to authenticated;
grant update (title, description, status, priority, due_date, position)
  on public.tasks to authenticated;
grant delete on public.tasks to authenticated;

create policy tasks_select_member
  on public.tasks for select to authenticated
  using (
    workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy tasks_insert_own
  on public.tasks for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
    and (
      source_inbox_item_id is null
      or exists (
        select 1
          from public.inbox_items i
         where i.id = tasks.source_inbox_item_id
           and i.workspace_id = tasks.workspace_id
      )
    )
  );

create policy tasks_update_own
  on public.tasks for update to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  )
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy tasks_delete_own
  on public.tasks for delete to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

commit;

-- Reversión manual (destructiva; ejecutar solo tras aprobación y respaldo):
-- drop table public.tasks;
-- drop function private.set_task_completed_at();
