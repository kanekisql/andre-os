-- =====================================================================
-- 20261208000001_calendar_events.sql
--
-- Propósito : eventos personales de calendario por workspace.
-- Tablas    : public.calendar_events
-- Depende de: 20261122000001_foundation.sql y, obligatoriamente,
--             20261206000001_tasks.sql y 20261207000001_daily_priorities.sql.
-- Seguridad : RLS habilitado y forzado; lectura por membresía y escritura
--             solo por el autor; privilegios mínimos por columna.
-- Fechas    : fecha local de calendario; horas locales sin zona horaria.
-- Reversión : manual y destructiva; DROP comentado al final.
-- =====================================================================

begin;

create table public.calendar_events (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  created_by    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  description   text check (description is null or char_length(description) <= 2000),
  event_date    date not null,
  start_time    time,
  end_time      time,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint calendar_events_time_range_check
    check (
      (start_time is null and end_time is null)
      or (start_time is not null and (end_time is null or end_time > start_time))
    )
);

comment on table public.calendar_events is
  'Eventos propios de un solo día local de calendario; no incluye tareas, que conservan su due_date.';
comment on column public.calendar_events.event_date is
  'Fecha del calendario local del usuario; no se convierte desde timestamptz.';
comment on column public.calendar_events.start_time is
  'Hora local sin zona; null junto con end_time representa un evento de todo el día.';
comment on column public.calendar_events.end_time is
  'Hora local exclusiva de fin; si existe, start_time debe existir y ser anterior.';

create index calendar_events_workspace_event_date_idx
  on public.calendar_events (workspace_id, event_date);

create trigger calendar_events_set_updated_at
  before update on public.calendar_events
  for each row execute function private.set_updated_at();

revoke all on table public.calendar_events from public, anon, authenticated;

alter table public.calendar_events enable row level security;
alter table public.calendar_events force row level security;

grant select on public.calendar_events to authenticated;
grant insert (workspace_id, title, description, event_date, start_time, end_time)
  on public.calendar_events to authenticated;
grant update (title, description, event_date, start_time, end_time)
  on public.calendar_events to authenticated;
grant delete on public.calendar_events to authenticated;

create policy calendar_events_select_member
  on public.calendar_events for select to authenticated
  using (
    workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy calendar_events_insert_own_member
  on public.calendar_events for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy calendar_events_update_own_member
  on public.calendar_events for update to authenticated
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

create policy calendar_events_delete_own_member
  on public.calendar_events for delete to authenticated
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
-- drop table public.calendar_events cascade;
-- =====================================================================
