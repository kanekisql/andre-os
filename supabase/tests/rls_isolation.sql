-- =====================================================================
-- rls_isolation.sql — Prueba de aislamiento entre usuarios (RLS)
--
-- Requiere aplicadas 20261122000001 y 20261122000002.
--
-- Cómo funciona: es UN SOLO bloque DO que crea dos usuarios de prueba
-- (A y B) en auth.users, simula sus sesiones con SET LOCAL ROLE + claims JWT
-- y comprueba lo que cada uno puede y NO puede hacer. Termina SIEMPRE con una
-- excepción, así que PostgreSQL revierte todo: no deja datos ni usuarios.
--
--   Mensaje "RLS_TESTS_OK: N comprobaciones" => todo correcto.
--   Mensaje "RLS_TEST_FAILED[...]"          => hay una brecha: revisar.
--
-- Ejecutar con psql o desde el editor SQL de Supabase (rol postgres).
-- =====================================================================
do $$
declare
  v_a        uuid := gen_random_uuid();
  v_b        uuid := gen_random_uuid();
  v_ws_a     uuid;
  v_ws_b     uuid;
  v_item_a   uuid;
  v_cnt      int;
  v_content  text;
  n          int := 0;
begin
  -- ----- Preparación (como postgres): dos usuarios, el trigger crea lo demás -----
  insert into auth.users (id, email) values
    (v_a, 'usuario-a@prueba.invalid'),
    (v_b, 'usuario-b@prueba.invalid');

  select default_workspace_id into v_ws_a from public.profiles where id = v_a;
  select default_workspace_id into v_ws_b from public.profiles where id = v_b;

  if v_ws_a is null or v_ws_b is null or v_ws_a = v_ws_b then
    raise exception 'RLS_TEST_FAILED[1]: el alta automática no creó espacios personales distintos';
  end if;
  n := n + 1;

  select count(*) into v_cnt from public.workspace_members
   where (workspace_id = v_ws_a and user_id = v_a and role = 'owner')
      or (workspace_id = v_ws_b and user_id = v_b and role = 'owner');
  if v_cnt <> 2 then
    raise exception 'RLS_TEST_FAILED[2]: faltan membresías owner (%)', v_cnt;
  end if;
  n := n + 1;

  -- ===================== Sesión del usuario A =====================
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', v_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);

  select count(*) into v_cnt from public.profiles;
  if v_cnt <> 1 then raise exception 'RLS_TEST_FAILED[3]: A ve % perfiles (esperado 1)', v_cnt; end if;
  n := n + 1;

  select count(*) into v_cnt from public.workspaces;
  if v_cnt <> 1 then raise exception 'RLS_TEST_FAILED[4]: A ve % espacios (esperado 1)', v_cnt; end if;
  n := n + 1;

  select count(*) into v_cnt from public.workspace_members;
  if v_cnt <> 1 then raise exception 'RLS_TEST_FAILED[5]: A ve % membresías (esperado 1)', v_cnt; end if;
  n := n + 1;

  -- A inserta en su espacio: permitido. created_by lo pone la base de datos.
  insert into public.inbox_items (workspace_id, content, source)
  values (v_ws_a, 'Idea de A', 'text')
  returning id into v_item_a;
  n := n + 1;

  -- A intenta insertar en el espacio de B: debe fallar por RLS.
  begin
    insert into public.inbox_items (workspace_id, content) values (v_ws_b, 'intruso');
    raise exception 'RLS_TEST_FAILED[6]: A pudo insertar en el espacio de B';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  -- A intenta fijar created_by (columna no concedida): debe fallar.
  begin
    insert into public.inbox_items (workspace_id, content, created_by) values (v_ws_a, 'suplantación', v_b);
    raise exception 'RLS_TEST_FAILED[7]: A pudo fijar created_by';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  -- A intenta mover su idea a otro espacio (columna no concedida): debe fallar.
  begin
    update public.inbox_items set workspace_id = v_ws_b where id = v_item_a;
    raise exception 'RLS_TEST_FAILED[8]: A pudo cambiar workspace_id';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  -- A edita el contenido de lo suyo: permitido.
  update public.inbox_items set content = 'Idea de A (editada)' where id = v_item_a;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 1 then raise exception 'RLS_TEST_FAILED[9]: A no pudo editar su idea'; end if;
  n := n + 1;

  -- Validaciones de contenido: vacío o solo espacios, y demasiado largo.
  begin
    insert into public.inbox_items (workspace_id, content) values (v_ws_a, '   ');
    raise exception 'RLS_TEST_FAILED[10]: se aceptó contenido en blanco';
  exception when check_violation then
    n := n + 1;
  end;

  begin
    insert into public.inbox_items (workspace_id, content) values (v_ws_a, repeat('x', 2001));
    raise exception 'RLS_TEST_FAILED[11]: se aceptó contenido de más de 2000 caracteres';
  exception when check_violation then
    n := n + 1;
  end;

  -- A intenta apuntar su espacio predeterminado al de B: debe fallar por RLS.
  begin
    update public.profiles set default_workspace_id = v_ws_b where id = v_a;
    raise exception 'RLS_TEST_FAILED[12]: A pudo fijar como predeterminado el espacio de B';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  -- A intenta cambiar su id de perfil (columna no concedida): debe fallar.
  begin
    update public.profiles set id = v_b where id = v_a;
    raise exception 'RLS_TEST_FAILED[13]: A pudo cambiar profiles.id';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  -- A no puede crear espacios, membresías ni borrar su perfil desde el cliente.
  begin
    insert into public.workspaces (name, created_by) values ('colado', v_a);
    raise exception 'RLS_TEST_FAILED[14]: A pudo crear un espacio';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  begin
    insert into public.workspace_members (workspace_id, user_id, role) values (v_ws_b, v_a, 'owner');
    raise exception 'RLS_TEST_FAILED[15]: A pudo auto-añadirse al espacio de B';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  begin
    delete from public.profiles where id = v_a;
    raise exception 'RLS_TEST_FAILED[16]: A pudo borrar su perfil';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  -- ===================== Sesión del usuario B =====================
  perform set_config('request.jwt.claim.sub', v_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);

  select count(*) into v_cnt from public.inbox_items;
  if v_cnt <> 0 then raise exception 'RLS_TEST_FAILED[17]: B ve % ideas de A', v_cnt; end if;
  n := n + 1;

  select count(*) into v_cnt from public.profiles where id = v_a;
  if v_cnt <> 0 then raise exception 'RLS_TEST_FAILED[18]: B ve el perfil de A'; end if;
  n := n + 1;

  select count(*) into v_cnt from public.workspaces where id = v_ws_a;
  if v_cnt <> 0 then raise exception 'RLS_TEST_FAILED[19]: B ve el espacio de A'; end if;
  n := n + 1;

  -- B intenta editar y borrar la idea de A: no afecta a ninguna fila.
  update public.inbox_items set content = 'hackeada' where id = v_item_a;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 0 then raise exception 'RLS_TEST_FAILED[20]: B pudo editar la idea de A'; end if;
  n := n + 1;

  delete from public.inbox_items where id = v_item_a;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 0 then raise exception 'RLS_TEST_FAILED[21]: B pudo borrar la idea de A'; end if;
  n := n + 1;

  -- B intenta renombrar el espacio de A: no afecta a ninguna fila.
  update public.workspaces set name = 'robado' where id = v_ws_a;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 0 then raise exception 'RLS_TEST_FAILED[22]: B pudo renombrar el espacio de A'; end if;
  n := n + 1;

  -- ===================== Visitante sin sesión (anon) =====================
  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  begin
    perform 1 from public.inbox_items limit 1;
    raise exception 'RLS_TEST_FAILED[23]: anon pudo leer inbox_items';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  begin
    perform 1 from public.profiles limit 1;
    raise exception 'RLS_TEST_FAILED[24]: anon pudo leer profiles';
  exception when insufficient_privilege then
    n := n + 1;
  end;

  -- ===================== De vuelta como A: lo suyo sigue intacto =====================
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', v_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);

  select content into v_content from public.inbox_items where id = v_item_a;
  if v_content is distinct from 'Idea de A (editada)' then
    raise exception 'RLS_TEST_FAILED[25]: la idea de A cambió o desapareció (%).', v_content;
  end if;
  n := n + 1;

  -- A borra lo suyo: permitido.
  delete from public.inbox_items where id = v_item_a;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 1 then raise exception 'RLS_TEST_FAILED[26]: A no pudo borrar su propia idea'; end if;
  n := n + 1;

  reset role;

  -- La excepción final revierte TODO (usuarios y datos de prueba incluidos).
  raise exception 'RLS_TESTS_OK: % comprobaciones superadas (todo se revirtió)', n;
end
$$;
