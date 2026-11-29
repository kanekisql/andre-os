-- =====================================================================
-- 20261122000002_inbox_items.sql
--
-- Propósito : Bandeja de entrada (captura rápida de ideas y pendientes).
--             Primer flujo funcional de extremo a extremo.
-- Tablas    : public.inbox_items
-- Depende de: 20261122000001_foundation.sql
-- Seguridad : RLS con políticas por operación. El cliente solo puede insertar
--             (workspace_id, content, source): created_by lo fija la base de
--             datos con auth.uid() y la política lo verifica. Solo puede
--             actualizar content. Borrado físico (hard delete) de lo propio.
-- Paginación: keyset por (created_at desc, id desc); el índice la respalda.
-- Reversión : supabase/rollback/20261122000002_inbox_items_down.sql
-- =====================================================================

create table public.inbox_items (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_by   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content      text not null check (char_length(btrim(content)) between 1 and 2000),
  source       text not null default 'text' check (source in ('text', 'voice')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index inbox_items_workspace_created_idx
  on public.inbox_items (workspace_id, created_at desc, id desc);

create trigger inbox_items_set_updated_at
  before update on public.inbox_items
  for each row execute function private.set_updated_at();

-- Privilegios mínimos
revoke all on table public.inbox_items from public, anon, authenticated;

alter table public.inbox_items enable row level security;

grant select on public.inbox_items to authenticated;
grant insert (workspace_id, content, source) on public.inbox_items to authenticated;
grant update (content) on public.inbox_items to authenticated;
grant delete on public.inbox_items to authenticated;

-- Pertenencia: el espacio debe ser uno de los del usuario autenticado.
create policy inbox_items_select_member
  on public.inbox_items for select to authenticated
  using (
    workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy inbox_items_insert_own
  on public.inbox_items for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy inbox_items_update_own
  on public.inbox_items for update to authenticated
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

create policy inbox_items_delete_own
  on public.inbox_items for delete to authenticated
  using (
    created_by = (select auth.uid())
    and workspace_id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );
