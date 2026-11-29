# Base de datos

## Principios

ANDRE OS usa una aplicación y una base de datos multiusuario con aislamiento lógico. Todo dato privado pertenece a un `workspace_id`. PostgreSQL aplica la seguridad mediante RLS; el frontend solo presenta la experiencia. El cliente no elige al propietario: `created_by` toma `auth.uid()` en la base de datos.

## Modelo implementado

Las migraciones están preparadas, pero **aún no se han ejecutado en Supabase**.

| Tabla | Columnas y reglas principales | Relaciones y borrado |
|---|---|---|
| `profiles` | `id`, `display_name`, `timezone`, `locale`, `default_workspace_id`, `created_at`, `updated_at`; UUID de usuario, textos acotados; preferencias editables por el titular. | `id` referencia `auth.users(id)` con `ON DELETE CASCADE`; el espacio predeterminado referencia `workspaces(id)` con `ON DELETE SET NULL`. |
| `workspaces` | `id`, `name`, `kind` (`personal`/`shared`), `created_by`, marcas de tiempo; máximo un espacio `personal` por creador mediante índice único parcial. | `created_by` referencia `profiles(id)` con cascada. |
| `workspace_members` | `workspace_id`, `user_id`, `role` (`owner`/`admin`/`member`/`viewer`), `created_at`; clave primaria compuesta. | Referencias a `workspaces` y `profiles`, ambas con cascada. |
| `inbox_items` | `id`, `workspace_id`, `created_by`, `content` (1–2000 caracteres no blancos), `source` (`text`/`voice`), marcas de tiempo. | Espacio y creador referencian sus tablas con cascada. Se permite borrado físico de ideas propias. |

```text
auth.users 1 ── 1 profiles
profiles   1 ── N workspaces       (created_by)
workspaces 1 ── N workspace_members N ── 1 profiles
workspaces 1 ── N inbox_items
profiles   1 ── N inbox_items       (created_by)
profiles   N ── 0..1 workspaces     (default_workspace_id)
```

Un trigger `SECURITY DEFINER`, situado en el esquema interno `private`, crea al registrarse el perfil, el espacio personal y la membresía `owner`. Usa `search_path` vacío y nombres calificados. El alta elige un nombre de respaldo para entradas raras del registro.

## RLS y privilegios

RLS está habilitado en las cuatro tablas. `anon` no tiene acceso. Las nueve políticas son:

| Política | Tabla | Operación | Regla |
|---|---|---|---|
| `profiles_select_own` | `profiles` | SELECT | Solo `id = auth.uid()`. |
| `profiles_update_own` | `profiles` | UPDATE | Solo el perfil propio; el espacio predeterminado debe ser nulo o una membresía propia. |
| `workspaces_select_member` | `workspaces` | SELECT | Solo espacios con membresía del usuario. |
| `workspaces_update_admin` | `workspaces` | UPDATE | Solo espacios propios donde el rol es `owner` o `admin`. |
| `workspace_members_select_own` | `workspace_members` | SELECT | Solo las membresías cuyo `user_id` sea el usuario. |
| `inbox_items_select_member` | `inbox_items` | SELECT | Solo ideas de espacios donde es miembro. |
| `inbox_items_insert_own` | `inbox_items` | INSERT | `created_by` debe ser el usuario y el espacio debe ser suyo. |
| `inbox_items_update_own` | `inbox_items` | UPDATE | Solo ideas propias en espacios propios, también después del cambio. |
| `inbox_items_delete_own` | `inbox_items` | DELETE | Solo ideas propias en espacios propios. |

| Tabla | Privilegios de `authenticated` |
|---|---|
| `profiles` | SELECT; UPDATE solo `display_name`, `timezone`, `locale`, `default_workspace_id`. |
| `workspaces` | SELECT; UPDATE solo `name`. |
| `workspace_members` | SELECT. |
| `inbox_items` | SELECT; INSERT solo `workspace_id`, `content`, `source`; UPDATE solo `content`; DELETE. |

El patrón de pertenencia es `workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = (select auth.uid()))`. La forma `(select auth.uid())` permite que PostgreSQL la evalúe una vez por consulta.

## Convenciones

- UUID con `gen_random_uuid()` para identificadores generados; instantes en `timestamptz`.
- Fechas de calendario (vencimientos, días de hábitos y fechas de movimientos) en `date`, interpretadas con `profiles.timezone`, por defecto `America/Lima`. La aplicación valida nombres IANA.
- Dinero en `numeric(14,2)` y `currency char(3) default 'PEN'`; nunca en coma flotante.
- Borrado físico por defecto; usar borrado lógico solo si se justifica. Checks de longitud para textos. Nombres de tablas y columnas en inglés `snake_case`.

## Modelo planificado

Estas tablas aún no existen; se diseñarán y revisarán en sus fases: `task_categories`, `tasks` (`status`, `priority`, `due_date`, `estimated_minutes`, `goal_id`), `goals`, `habits`, `habit_logs` (único por `habit_id` y `log_date`), `transactions` (`amount numeric`, `kind`, `occurred_on date`, `business`) y gamificación con `xp_events` append-only, único por (`user_id`, `source_type`, `source_id`, `reason`), además de `achievements` y `user_achievements`. No se crea `user_settings`: sus campos viven en `profiles` hasta que crezcan. Cada tabla futura tendrá `workspace_id`, `created_by` y políticas de pertenencia equivalentes.

## Rendimiento y paginación

La bandeja usa keyset por (`created_at desc`, `id desc`), respaldada por `inbox_items_workspace_created_idx`. Los índices actuales son `workspace_members_user_id_idx`, `workspaces_one_personal_per_user` e `inbox_items_workspace_created_idx`. En una prueba local con 60.000 ideas y RLS activo, la página de 20 filas usó el índice compuesto y tardó 0,076 ms; la pertenencia se evaluó una vez mediante un hashed subplan.

## Migraciones y reversión

Orden: `20261122000001` (foundation), `20261122000002` (inbox_items) y `20261122000003` (opcional, con aprobación separada). La tercera revoca `EXECUTE` de `public.rls_auto_enable()` a `public`, `anon` y `authenticated`. Es una función de la plataforma ligada al trigger de evento `ensure_rls`; Supabase Advisor la marca WARN 0028/0029.

Los archivos `supabase/rollback/*_down.sql` son manuales, destructivos y nunca automáticos. Se revierten en orden inverso; foundation requiere revertir antes inbox_items.

### Verificación posterior

1. Ejecutar `supabase/tests/rls_isolation.sql` y esperar `RLS_TESTS_OK`.
2. Consultar `get_advisors` y confirmar que no haya avisos nuevos.
3. Tras 0003, crear una tabla de prueba dentro de una transacción, comprobar `relrowsecurity` y hacer rollback para confirmar que `ensure_rls` sigue activando RLS.
4. Registrar dos cuentas reales y comprobar desde la app que sus datos permanecen aislados.

## Evidencia y límites

Las migraciones y la prueba se ejecutaron en PostgreSQL 16 local descartable, con sustituto mínimo de `auth` y los roles `anon`, `authenticated` y `service_role`. Se reportaron 27 comprobaciones correctas; la prueba detectó cuatro brechas introducidas a propósito. También se probó el alta con un rol sin privilegios (sin correo, correo raro, nombre vacío y nombre de 200 caracteres) y el ciclo aplicar, probar, revertir y repetir. **No se ha probado contra Supabase real**, PostgREST, GoTrue ni el trigger `ensure_rls`; la verificación posterior es obligatoria.

Riesgos: un fallo del trigger en `auth.users` bloquearía registros, aunque se mitigó y probó el manejo de entradas raras. Las cascadas borran datos al borrar un usuario; antes de crear espacios compartidos habrá que revisar la transferencia de propiedad. La base no valida la zona horaria.
