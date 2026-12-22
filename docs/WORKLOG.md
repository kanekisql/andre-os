# WORKLOG — ANDRE OS

## Fase 6

- F6-T1 (2026-12-12): modelo local de objetivos e hitos; migración `20261209000001_goals.sql` y guion RLS manual preparados, NO APLICADOS. Categorías fijas por ausencia de catálogo en `docs/`/`src/`; progreso y avisos derivados localmente. Se añade `tasks.goal_id` opcional con validación de workspace y sincronización en la caché compartida. Verificación: typecheck aprobado; suite completa en serie, 53 archivos/347 pruebas aprobados; lint 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto con 2446 módulos y 2 avisos Rollup de Zod; `git diff --check` limpio; UTF-8/mojibake sin hallazgos. Sin red ni ejecución de SQL. Riesgos, impacto y orden local en `docs/MIGRACION_GOALS.md`.

- F6-T2 (2026-12-12): pantalla `/objetivos` conectada a la ruta autenticada; formulario inline validado con schemas, filtros accesibles con estado en URL, progreso derivado de hitos/tareas, recordatorios y acciones manuales con confirmación/rollback. Pruebas RTL de la página: 18/18; cierre global: 54 archivos/365 pruebas en serie. Typecheck correcto; lint 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto con 2456 módulos y 2 avisos Rollup de Zod. Checklist manual en `docs/QA_FASE6.md`; ADR-031 en `docs/DECISIONS.md`. No se gestionan hitos ni vínculos de tareas (F6-T3); sin migraciones, consultas remotas ni acceso a red.

- F6-T3 (2026-12-12): detalle inline de objetivos con gestión de hitos, vencimientos, edición, confirmación de borrado y reordenamiento por posición fraccionaria con actualización optimista, rollback y compensación secuencial. Se añadieron vinculación/desvinculación/búsqueda de tareas y creación/completado mediante hooks y caché compartidos con Tareas/Kanban; mover tareas desde otro objetivo se permite con aviso. Pruebas de Objetivos: 39/39; suite completa serial: 54 archivos/386 pruebas. Typecheck correcto; lint 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto con 2460 módulos y 2 avisos Rollup de Zod. Checklist manual F6-T3 y ADR-032 añadidos; sin migraciones ni acceso remoto.

## Inicio de Fase 4

- F4-T6b (2026-12-10): cierre local de Fase 4. Flujo completo del Dashboard con timeout de 20 s; suite completa aprobada dos veces (41 archivos/258 pruebas cada vez), typecheck y build correctos (2429 módulos, 2 avisos Rollup de Zod), lint con 0 errores y exactamente 9 avisos de Auth. `git diff --check` y UTF-8/mojibake correctos. Migraciones tasks y `daily_priorities` no aplicadas; checklist de dos cuentas y verificación remota de RLS quedan pendientes. Riesgos y checklist en `docs/QA_FASE4.md`; orden de migración en `docs/MIGRACION_DAILY_PRIORITIES.md`.

## Fase 5

- F5-T5/T6 (2026-12-11): flujo integrado Calendario → Tareas/Kanban → Dashboard con servicios en memoria, reloj America/Lima fijo, QueryClient compartido y deep link de semana. Cubre navegación, eventos con/sin horas, edición a otro día, borrado, tarea rápida, completar y sincronizar métricas, reprogramación, atrasadas, errores, workspace y restauración de URL; añadió verificaciones de roles, foco, anuncios, memo y presentación responsive. Cierre verificado: typecheck correcto; suite completa ejecutada dos veces en serie, ambas con 48 archivos y 319 pruebas aprobados; lint con 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto (2446 módulos, 2 avisos Rollup de Zod); `git diff --check` y escaneo UTF-8/mojibake limpios. Commits `9af5f34` (flujo) y `cbec537` (memo). Sin migraciones ni acceso remoto; ver checklist y riesgos en `docs/QA_FASE5.md` y `docs/MIGRACION_CALENDAR_EVENTS.md`.

- F5-T1 (2026-12-10): modelo y capa de datos local para eventos de calendario, sin UI. Las tareas con `due_date` se conservan en su caché y no se duplican; los eventos son de un día y guardan fecha/hora local sin zona. Incluye schemas, servicio, hooks optimistas con rollback, aislamiento de caché por workspace/rango y pruebas. Verificación: typecheck correcto; Vitest 44 archivos/275 pruebas; lint 0 errores y exactamente 9 avisos de Auth; build correcto (2429 módulos, 2 avisos Rollup de Zod); `git diff --check` y UTF-8/mojibake correctos. Migración `calendar_events` NO APLICADA; guion RLS manual no ejecutado. Decisiones en `docs/ADR-027.md` y orden/procedimiento en `docs/MIGRACION_CALENDAR_EVENTS.md`.

- F5-T2 (2026-12-10): calendario de mes, semana y día con navegación y URL compartible; tareas con `due_date` leídas desde la caché compartida y eventos del rango visible. Incluye errores aislados, estados vacíos, orden visual accesible y pruebas RTL. Verificación: typecheck correcto; Vitest 46 archivos/295 pruebas; lint 0 errores y exactamente 9 avisos de Auth; build correcto (2439 módulos, 2 avisos Rollup de Zod); `git diff --check` y UTF-8/mojibake correctos. El checklist manual está en `docs/QA_FASE5.md`; ADR-028 define URL, orden y semana lunes–domingo. Migración de eventos aún no aplicada.

- F5-T3 (2026-12-11): acciones de tareas en el calendario de día y semana: completar/reabrir con `useMoveTask` y `planColumnMove`, reprogramar con `useUpdateTask`, crear tarea rápida con `useCreateTask` y panel de atrasadas alimentado por `useTasks` fuera del rango visible. El mes permanece de solo lectura e indica vencidas; las tareas sin fecha siguen en Tareas. Pruebas RTL cubren rollback, fechas, panel, creación, caché compartida con Kanban y aislamiento por workspace. Verificación local: typecheck correcto; Vitest 46 archivos/304 pruebas; lint 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto (2441 módulos, 2 avisos Rollup de Zod); `git diff --check` y UTF-8/mojibake correctos. No se aplicaron migraciones ni se consultó Supabase remoto.

- F5-T4 (2026-12-11): gestión local de eventos desde el calendario con formulario inline reutilizable, creación de día completo o con horas, edición y eliminación confirmada; usa los hooks y la caché optimista de F5-T1. El mes permanece de solo lectura para eventos; la edición está disponible en día y semana. ADR-029 complementa sin cambiar ADR-027. Pruebas RTL incluyen validación/foco, doble envío, rollback, tabla no disponible y aislamiento por workspace/rango. Verificación: typecheck correcto; Vitest 47 archivos/316 pruebas; lint 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto (2446 módulos, 2 avisos Rollup de Zod); `git diff --check` y UTF-8/mojibake correctos. Sin migraciones ni acceso remoto.

- F4-T5b (2026-12-10): Dashboard conectado a estadísticas de tareas y Bandeja; progreso semanal de lunes a domingo con fechas accesibles, estado textual y resaltado de hoy; tarjeta real de nivel/XP con avance semanal y estado de carga/error aislado. Se eliminó `PendingIdeasStat` al migrar su integración a `DashboardPage`. Cobertura local de cifras, actualización optimista compartida y errores; checklist manual en `docs/QA_FASE4.md`.

- F4-T5a (2026-12-10): hook local de estadísticas/gamificación con fechas del perfil, tareas y prioridades en ventana de 180 días; el error de prioridades no bloquea las estadísticas de tareas. El mensaje de día completado distingue una prioridad de tres. ADR-026 define cifras y límites; sin cambios a UI de Dashboard ni consultas remotas.

- F4-T4 (2026-12-10): tarjeta real «Prioridades de hoy» en Dashboard, con fecha por zona horaria del perfil, selector de tareas, completar sincronizado con la caché del Kanban, quitar y reordenar. La consulta fallida queda aislada en la tarjeta. Verificación local: typecheck correcto; Vitest 37 archivos/244 pruebas correctos; lint 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto (2427 módulos, 2 avisos Rollup en anotaciones de Zod); `git diff --check` y UTF-8/mojibake correctos. Checklist manual con datos reales pendiente de aplicar `daily_priorities`; ver `docs/QA_FASE4.md`. Sin llamadas remotas.

- F4-T3 (2026-12-08): capa local de prioridades diarias, validación Zod, servicio Supabase, hooks optimistas con rollback y reglas puras; invalidación de prioridades al borrar o cambiar el estado de tareas. Reordenamiento secuencial con intento de restauración documentado. Pruebas locales añadidas; migración sin aplicar y sin llamadas remotas.

- F4-T1: se inicia la capa pura de reglas de gamificación (fechas locales, estado diario, racha, nivel y XP), con ADR-024. Sin UI, persistencia ni conexión remota; `daily_priorities` queda para F4-T2 y `xp_events` para Fase 7.
- F4-T2: migración local preparada para `daily_priorities`, con RLS personal, trigger de integridad con tasks, tipos manuales, guion RLS manual y ADR-025. No aplicada; requiere autorización y aplicar tasks primero.

## Estado actual

### Cierre de Fase 3 (2026-12-07)

- Fase 3 queda implementada localmente: datos y hooks de tareas, tablero Kanban con fechas y atraso, conversión de ideas con vínculo, y movimiento/reordenamiento persistente. ADR-021 y ADR-022 registran conversión y arrastre; ADR-023 aclara permisos en workspaces compartidos.
- Commits de Fase 3 (`3204553..HEAD` al cierre): `dfad25e` prepara migración local con RLS; `7f64ad4` alinea `created_by` con profiles; `8536240` añade capa de datos; `139da53` añade fechas límite y atraso; `407522a` añade tablero Kanban; `70a3cbf` añade vínculo entre ideas y tareas; `1677d33` permite conversión; `d62b125` conserva formulario y error al fallar conversión; `063ceaa` añade planificación de movimientos; `0c8ced1` añade arrastre y persistencia; `d8f135c` añade prueba de flujo completo.
- Última verificación local: `npm.cmd run typecheck` satisfactorio; `npm.cmd test`, 31 archivos y 193 pruebas aprobados; `npm.cmd run lint`, 0 errores y exactamente 9 avisos en Auth; `npx.cmd vite --configLoader runner build --outDir dist-check --emptyOutDir false` satisfactorio, con 2 avisos Rollup en anotaciones `@__PURE__` de Zod; `git diff --check` y UTF-8/mojibake satisfactorios.
- Pendiente: autorización explícita para aplicar la migración mediante MCP `apply_migration`, revisión de advisors y grants/RLS, generación de tipos, ejecución del guion RLS solo en base de prueba y checklist manual con dos cuentas reales. La migración no se ha aplicado y no se probó Supabase remoto.
- El detalle de matriz automatizada, checklist, procedimiento y limitaciones está en `docs/QA_FASE3.md`.

- Fase 2 (T1–T4), rama local `feat/fase2-inbox`: T1 quedó en la base `5fbeb0b` (2026-12-04); T2 `f64134d` (2026-12-05); T3 `0deae1b` y T3b `fe24e4e`, `35eea2a` (2026-12-05/06). T3b fue revisado y aprobado. T4 cerró localmente el 2026-12-06 en `8435467` y `46cdced`; documentación en el commit siguiente. No se publicaron commits.
- Alcance T4: comentario de extensión restaurado; pruebas de sesión y recarga del servicio, caché/listas por workspace, captura → Bandeja → edición → borrado y estabilidad de paginación tras borrar.

- H2-B está commiteado como `678ed33` en `main` y en la rama `feat/auth-inbox-supabase`.
- Según el propietario, no verificable desde el repositorio: el despliegue de producción de `main` en `678ed33` estaba en estado READY en Vercel el 2026-12-01.
- Según el propietario, Vercel se mantiene en Node 26.x. `package.json` no declara `engines.node`; fijarlo queda como decisión futura.
- Según el propietario, no verificable desde el repositorio: el registro público está activo y existen cuentas reales.
- La auditoría inicial de seguridad se realizó el 2026-12-01. Los resultados de Supabase se describen en `SECURITY.md`; su estado remoto no puede verificarse desde este repositorio.
- Fase 1 de endurecimiento: rama `feat/fase1-endurecimiento`, preparada como serie de parches a aplicar sobre `main` (`678ed33`) en el clon local `andre-os-fase1`. Los parches se exportan aparte; el commit base local del clon no forma parte de la serie.

## Estado de implementación

- F3-T3 (2026-12-06): tablero Kanban de tres columnas sin drag and drop ni conversión desde Bandeja; fechas por timezone, crear/editar/mover/eliminar y pruebas accesibles implementadas. Commit `139da53` añade fechas y atraso; el commit de UI contiene tablero, ruta y pruebas. Verificación: typecheck correcto; Vitest 28 archivos/157 pruebas correctos; lint 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto (2417 módulos, 2 avisos Rollup en anotaciones de Zod); `git diff --check` y revisión UTF-8/mojibake correctos.

- F3-T4 (2026-12-07): conversión explícita de idea a tarea con vínculo `source_inbox_item_id`; la idea permanece en Bandeja y su insignia deriva de la caché compartida de tareas. Incluye prevención de duplicados por índice único existente, formulario inline reutilizado, enlace de vuelta a Bandeja y ADR-021. El listado compartido conserva el límite conocido de 500 tareas. Commits `70a3cbf` y el commit de conversión. Verificación local: typecheck correcto; Vitest 29 archivos/167 pruebas correctos; lint 0 errores y exactamente 9 avisos de Auth; build correcto (2418 módulos, 2 avisos Rollup en anotaciones de Zod); `git diff --check` y revisión UTF-8/mojibake correctos. Sin comprobaciones contra Supabase remoto.

- F3-T4 fix (2026-12-07): commit `d62b125` mantiene montado el formulario durante la creación optimista; un rechazo conserva los valores editados y el error en el panel. La prueba usa QueryClient real y una promesa controlada.

- F3-T5 (2026-12-07): planificador puro de posiciones fraccionales, rebalanceo, arrastre HTML5 nativo con persistencia secuencial por `moveTask`, alternativa de selector para teclado/táctil, marcas de inserción y anuncios accesibles. ADR-022 documenta las limitaciones. Verificación local: typecheck correcto; Vitest 30 archivos/185 pruebas correctos; lint 0 errores y exactamente 9 avisos de Auth; build correcto (2419 módulos, 2 avisos Rollup en anotaciones de Zod); `git diff --check` y revisión UTF-8/mojibake correctos. Sin comprobaciones contra Supabase remoto.

- F3-T1 (2026-12-06): ajuste local `created_by → public.profiles(id) ON DELETE CASCADE`, alineado con `inbox_items`; migración sigue preparada y **no aplicada** (commit `7f64ad4`). F3-T2: capa de datos local de tareas sin UI, schemas, posiciones, servicio y hooks optimistas (commit `8536240`). Verificación: typecheck correcto; Vitest 22 archivos/125 pruebas correctos; lint 0 errores y 9 avisos preexistentes de Auth; build correcto con 2 avisos Rollup en anotaciones de Zod; `git diff --check` y revisión UTF-8/mojibake correctos.

- Autenticación y Bandeja usan Supabase. Los datos de Bandeja y perfil se consultan con la sesión del usuario.
- Prioridades, progreso semanal, nivel, objetivos, hábitos y logros siguen siendo vistas previas sin datos.
- Las migraciones 0001 y 0002 están en el repositorio. Según el propietario, ambas se aplicaron en Supabase, RLS está activo y las 27 comprobaciones de aislamiento pasaron. La migración 0003 es opcional y quedó diferida.

## Verificación local

En T4, resultados locales: `npm.cmd run typecheck` satisfactorio; `npm.cmd test`, 18 archivos y 99 pruebas aprobados; `npm.cmd run lint`, 0 errores y exactamente 9 avisos `react-hooks` de autenticación; `npx.cmd vite --configLoader runner build --outDir dist-check --emptyOutDir false` satisfactorio (2 avisos Rollup en comentarios de Zod); `git diff --check` satisfactorio. No se ejecutaron pruebas contra Supabase remoto. El checklist de cuentas reales sigue pendiente.

Los resultados históricos de H2-B y sus comprobaciones remotas, consignados en la entrada anterior de esta bitácora, no sustituyen estas verificaciones locales.

## Riesgos y trabajo pendiente

- Ver `docs/QA_FASE2.md` para el checklist de dos cuentas, los resultados de QA manual pendientes y los riesgos abiertos de Fase 2.

- Revisar los parches de Fase 1 y aplicarlos sobre `main` mediante el flujo habitual de revisión.
- Probar en navegador real el registro, inicio de sesión, persistencia de sesión y recuperación de contraseña.
- Revisar CSP Report-Only en producción y previews antes de considerar una política aplicada.
- No aplicar migraciones ni cambiar Supabase/Vercel sin aprobación explícita del propietario.

- F3-T1 (2026-12-06): migración local de public.tasks, guion RLS manual y documentación de impacto preparados; **no aplicada**. Pendiente revisión y autorización para aplicar.

- F6-T4 (2026-12-12): la tarjeta "Objetivos activos" del Dashboard muestra hasta tres objetivos activos, ordenados por recordatorios derivados y fecha; incluye progreso con fuente, contador de avisos y enlaces a Objetivos. El aviso "Sin avance" exige progreso 0 %, ausencia de aviso por fecha y al menos siete días desde el inicio; si hitos o tareas fallan se muestra progreso parcial con reintento. Verificación local: typecheck correcto; Vitest 55 archivos/398 pruebas correctos; lint 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto (2460 módulos, 2 avisos Rollup en anotaciones de Zod); git diff --check y revisión UTF-8/mojibake correctos.


- F6-T5/T6 (2026-12-21): integrado selector y badge de objetivo en tareas, filtro URL con arrastre deshabilitado, memoizacion de progreso y prueba de flujo Goals -> TaskForm -> Kanban -> Calendario -> Dashboard. Calendario no tenia bug: el fixture pretendia completar una tarea ya completada en Kanban; se anadio una segunda tarea vinculada para completar desde Calendario. La prueba de tablas ausentes elimina la query cacheada antes de comprobar el error. Ver docs/QA_FASE6.md. Typecheck correcto; dos suites seriales de 56 archivos/409 pruebas aprobadas; lint 0 errores/9 avisos Auth; build 2460 modulos, 2 avisos Rollup de Zod; git diff --check y UTF-8 correctos.

- F7-T2/T2b (2026-12-21): migración local independiente con índices de consultas reales y FKs en cascada/SET NULL; Tasks.goal_id ya estaba indexado. Añadidos tres tests estáticos de orden/timestamps/seguridad referencial. No se consultó remoto; DATABASE/WORKLOG documentan localmente los IDs 20261122000001/2, mientras MIGRACION_TASKS advierte que los timestamps remotos difieren. Procedimiento y comparación remota pendiente en docs/PROCEDIMIENTO_MIGRACIONES_REMOTAS.md.
