-- =====================================================================
-- 20261207000001_daily_priorities.sql
--
-- Propósito : prioridades personales diarias vinculadas a tareas abiertas.
-- Tablas    : public.daily_priorities
-- Depende de: 20261122000001_foundation.sql y, obligatoriamente,
--             20261206000001_tasks.sql.
-- Seguridad : RLS habilitado y forzado; lectura/escritura solo del autor
--             miembro del workspace; privilegios mínimos por columna.
-- Gamificación: XP, nivel y racha son derivados; no se almacenan aquí.
-- Reordenar : borrar y volver a insertar la prioridad en el slot destino.
--             Ver docs/MIGRACION_DAILY_PRIORITIES.md; no hay slot temporal.
-- Reversión : manual y destructiva; DROP comentado al final.
-- =====================================================================

begin;

create table public.daily_priorities (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  created_by    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  task_id       uuid not null references public.tasks (id) on delete cascade,
  priority_date date not null,
  slot          smallint not null check (slot between 1 and 3),
  created_at    timestamptz not null default now(),
  constraint daily_priorities_workspace_author_date_slot_unique
    unique (workspace_id, created_by, priority_date, slot),
  constraint daily_priorities_workspace_author_date_task_unique
    unique (workspace_id, created_by, priority_date, task_id)
);

comment on table public.daily_priorities is
  'Selección personal de hasta tres tareas abiertas por día local y workspace. XP, nivel y racha son valores derivados y no se almacenan.';
comment on column public.daily_priorities.priority_date is
  'Fecha de calendario local elegida por el usuario según profiles.timezone.';
comment on column public.daily_priorities.slot is
  'Posición diaria 1–3; junto con la unicidad por fecha garantiza un máximo de tres prioridades.';

create index daily_priorities_workspace_author_date_idx
  on public.daily_priorities (workspace_id, created_by, priority_date);

-- SECURITY INVOKER (predeterminado). La consulta a tasks está sujeta a su RLS:
-- la tarea debe ser visible al autor, pertenecer al mismo workspace y no estar
-- completada al crear o cambiar la referencia de la prioridad.
create or replace function private.validate_daily_priority_task()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_task_status text;
begin
  if tg_op = 'UPDATE' then
    if new.task_id is not distinct from old.task_id
       and new.workspace_id is not distinct from old.workspace_id
       and new.created_by is not distinct from old.created_by then
      return new;
    end if;
  end if;

  if new.created_by is distinct from (select auth.uid()) then
    raise exception 'La prioridad diaria debe pertenecer al usuario autenticado.'
      using errcode = '42501';
  end if;

  select t.status
    into v_task_status
    from public.tasks t
   where t.id = new.task_id
     and t.workspace_id = new.workspace_id;

  if not found then
    raise exception 'La tarea no existe, no pertenece a este workspace o no es visible para el usuario.'
      using errcode = '23503';
  end if;

  if v_task_status = 'done' then
    raise exception 'No se puede priorizar una tarea completada.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

comment on function private.validate_daily_priority_task() is
  'Valida que la tarea de una prioridad sea visible, del mismo workspace y abierta al asociarla.';

revoke all on function private.validate_daily_priority_task() from public, anon, authenticated;

create trigger daily_priorities_validate_task
  before insert or update on public.daily_priorities
  for each row execute function private.validate_daily_priority_task();

revoke all on table public.daily_priorities from public, anon, authenticated;

alter table public.daily_priorities enable row level security;
alter table public.daily_priorities force row level security;

grant select on public.daily_priorities to authenticated;
grant insert (workspace_id, task_id, priority_date, slot)
  on public.daily_priorities to authenticated;
grant update (slot, priority_date)
  on public.daily_priorities to authenticated;
grant delete on public.daily_priorities to authenticated;

create policy daily_priorities_select_own_member
  on public.daily_priorities for select to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy daily_priorities_insert_own_member
  on public.daily_priorities for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy daily_priorities_update_own_member
  on public.daily_priorities for update to authenticated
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

create policy daily_priorities_delete_own_member
  on public.daily_priorities for delete to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

commit;

-- Reversión manual (destructiva; solo tras autorización y respaldo):
-- drop table public.daily_priorities cascade;
-- drop function private.validate_daily_priority_task();
-- =====================================================================
