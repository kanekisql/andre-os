-- Reversión de 20261122000001. DESTRUCTIVA: borra perfiles, espacios y membresías
-- (y, por cascada, las políticas y claves foráneas que dependan de ellos).
-- Revertir antes 20261122000002 (inbox_items).
-- NO se ejecuta automáticamente: revisar y ejecutar a mano solo si hace falta.
-- Va en una transacción: o se revierte todo o no cambia nada.
begin;

drop trigger if exists on_auth_user_created on auth.users;

-- Las tres tablas se referencian entre sí y sus políticas dependen de workspace_members:
-- se eliminan juntas con CASCADE (solo arrastra políticas y claves foráneas).
drop table if exists public.workspace_members, public.workspaces, public.profiles cascade;

drop function if exists private.handle_new_user();
drop function if exists private.set_updated_at();

-- Falla (a propósito) si el esquema aún contiene otros objetos.
drop schema if exists private;

commit;
