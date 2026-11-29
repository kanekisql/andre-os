-- =====================================================================
-- 20261122000001_foundation.sql
--
-- Propósito : identidad multiusuario. Un perfil por usuario, espacios de
--             trabajo (uno "personal" por usuario; "shared" queda reservado
--             para el futuro) y membresías. Todo lo demás cuelga de
--             workspace_id, de modo que compartir espacios más adelante no
--             obligue a rehacer el esquema.
-- Tablas    : public.profiles, public.workspaces, public.workspace_members
-- Objetos   : esquema private (no expuesto por la API), private.set_updated_at(),
--             private.handle_new_user() y el trigger on_auth_user_created
-- Seguridad : RLS activado con políticas explícitas por operación; anon sin
--             acceso; privilegios por columna para que nadie pueda cambiar
--             propietarios ni identificadores.
-- Reversión : supabase/rollback/20261122000001_foundation_down.sql
-- =====================================================================

-- Esquema interno: no se expone por PostgREST ni lo puede usar anon/authenticated.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Utilidad: mantiene updated_at
-- ---------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  display_name         text not null check (char_length(display_name) between 1 and 80),
  -- Zona horaria IANA del usuario. Define qué es "hoy" para fechas locales.
  -- La validez del nombre la comprueba la aplicación (zod + Intl).
  timezone             text not null default 'America/Lima' check (char_length(timezone) between 1 and 64),
  locale               text not null default 'es-PE' check (char_length(locale) between 2 and 16),
  default_workspace_id uuid,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.workspaces (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  kind       text not null default 'personal' check (kind in ('personal', 'shared')),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Como máximo un espacio personal por usuario.
create unique index workspaces_one_personal_per_user
  on public.workspaces (created_by)
  where kind = 'personal';

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'admin', 'member', 'viewer')),
  created_at   timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- Búsqueda inversa "¿a qué espacios pertenece este usuario?" (la usan todas las políticas RLS).
create index workspace_members_user_id_idx on public.workspace_members (user_id);

alter table public.profiles
  add constraint profiles_default_workspace_fk
  foreign key (default_workspace_id) references public.workspaces (id) on delete set null;

-- ---------------------------------------------------------------------
-- Triggers de updated_at
-- ---------------------------------------------------------------------
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Alta automática: cada usuario nuevo recibe perfil + espacio personal.
-- SECURITY DEFINER porque el usuario aún no tiene permisos sobre estas tablas.
-- search_path vacío y nombres totalmente calificados. Nunca debe fallar por
-- datos raros del registro (un error aquí bloquearía el alta del usuario).
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name         text;
  v_workspace_id uuid;
begin
  v_name := coalesce(
    nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80), ''),
    nullif(left(btrim(split_part(coalesce(new.email, ''), '@', 1)), 80), ''),
    'Usuario'
  );

  insert into public.profiles (id, display_name)
  values (new.id, v_name);

  insert into public.workspaces (name, kind, created_by)
  values ('Mi espacio', 'personal', new.id)
  returning id into v_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, new.id, 'owner');

  update public.profiles
     set default_workspace_id = v_workspace_id
   where id = new.id;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------
-- Privilegios (mínimos) y RLS
-- ---------------------------------------------------------------------
revoke all on table public.profiles, public.workspaces, public.workspace_members
  from public, anon, authenticated;

alter table public.profiles          enable row level security;
alter table public.workspaces        enable row level security;
alter table public.workspace_members enable row level security;

-- profiles: leer el propio; editar solo campos de preferencias.
-- No hay INSERT (lo hace el trigger) ni DELETE (cascada desde auth.users).
grant select on public.profiles to authenticated;
grant update (display_name, timezone, locale, default_workspace_id) on public.profiles to authenticated;

create policy profiles_select_own
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_own
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and (
      default_workspace_id is null
      or exists (
        select 1
          from public.workspace_members m
         where m.workspace_id = default_workspace_id
           and m.user_id = (select auth.uid())
      )
    )
  );

-- workspaces: ver los espacios de los que se es miembro; renombrar si owner/admin.
-- No hay INSERT/DELETE desde el cliente: la creación de espacios compartidos
-- llegará más adelante mediante una función RPC revisada.
grant select on public.workspaces to authenticated;
grant update (name) on public.workspaces to authenticated;

create policy workspaces_select_member
  on public.workspaces for select to authenticated
  using (
    id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
    )
  );

create policy workspaces_update_admin
  on public.workspaces for update to authenticated
  using (
    id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
         and m.role in ('owner', 'admin')
    )
  )
  with check (
    id in (
      select m.workspace_id
        from public.workspace_members m
       where m.user_id = (select auth.uid())
         and m.role in ('owner', 'admin')
    )
  );

-- workspace_members: cada usuario solo ve sus propias membresías (evita
-- recursión en RLS). Listar compañeros de un espacio compartido se resolverá
-- con una función revisada cuando exista esa función. Sin escritura desde el cliente.
grant select on public.workspace_members to authenticated;

create policy workspace_members_select_own
  on public.workspace_members for select to authenticated
  using (user_id = (select auth.uid()));
