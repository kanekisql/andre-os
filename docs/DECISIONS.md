# Registro de decisiones

## ADR-001 — Multi-tenant compartido con aislamiento lógico

**Contexto:** Una aplicación y una base atenderán a varios usuarios.  
**Decisión:** Separar sus datos mediante RLS.  
**Consecuencia:** PostgreSQL controla el acceso a cada fila.

## ADR-002 — `workspace_id` en cada tabla privada

**Contexto:** Se empieza con espacios personales y se prevén espacios compartidos.  
**Decisión:** Incluir `workspace_id` desde el inicio en cada tabla privada.  
**Consecuencia:** Compartir espacios después no exige rehacer el esquema.

## ADR-003 — Sin tabla `user_settings`

**Contexto:** Las preferencias iniciales son pocas.  
**Decisión:** Guardarlas en `profiles`.  
**Consecuencia:** Se separarán en otra tabla si el modelo crece.

## ADR-004 — Privilegios por columna además de RLS

**Contexto:** Las políticas de filas no bastan para impedir cambiar identificadores o propietarios.  
**Decisión:** Conceder escritura solo en las columnas editables.  
**Consecuencia:** El cliente no puede modificar campos protegidos aunque acceda a su fila.

## ADR-005 — Esquema `private` para `SECURITY DEFINER`

**Contexto:** El alta necesita crear datos que el usuario todavía no puede escribir.  
**Decisión:** Ubicar la función privilegiada en `private`, con `search_path` vacío y nombres calificados.  
**Consecuencia:** El esquema no se expone por la API y se revoca ejecución a los roles del cliente.

## ADR-006 — Borrado físico en `inbox_items`

**Contexto:** La bandeja no requiere conservar ideas eliminadas.  
**Decisión:** Permitir hard delete de ideas propias.  
**Consecuencia:** El borrado elimina la fila; el borrado lógico se reserva para casos justificados.

## ADR-007 — Variables cliente con prefijo `VITE_`

**Contexto:** Vite solo expone al navegador variables con ese prefijo.  
**Decisión:** Usar `VITE_` para la URL y la clave publicable de Supabase.  
**Consecuencia:** Las variables `NEXT_PUBLIC_*` creadas por la integración de Vercel no bastan.

## ADR-008 — Zod sí; React Hook Form no

**Contexto:** Hay tres o cuatro formularios sencillos.  
**Decisión:** Validar con Zod sin incorporar React Hook Form.  
**Consecuencia:** Se evita una dependencia que no se justifica por el tamaño actual.

## ADR-009 — Acceso a datos por funcionalidad

**Contexto:** Las consultas deben mantenerse separadas de la interfaz.  
**Decisión:** Organizar el acceso con `services/` y `hooks/` por funcionalidad; no poner SQL ni llamadas a Supabase en componentes.  
**Consecuencia:** Los componentes se ocupan de la interfaz y consumen esa capa.

## ADR-010 — Paginación keyset

**Contexto:** La bandeja puede crecer y ordena por creación.  
**Decisión:** Paginar por (`created_at`, `id`) en orden descendente.  
**Consecuencia:** El índice compuesto respalda el avance estable entre páginas.

## ADR-011 — Instantes y fechas de calendario

**Contexto:** Un instante y una fecha local representan conceptos distintos.  
**Decisión:** Usar `timestamptz` para instantes y `date` más `profiles.timezone` para fechas de calendario.  
**Consecuencia:** La aplicación interpreta cada fecha en la zona horaria del usuario.

## ADR-012 — Flujo Claude/Codex

**Contexto:** Arquitectura e implementación se revisan entre colaboradores.  
**Decisión:** Usar ramas `claude/<tema>` y `codex/<tema>`, una por tarea, evitar ediciones simultáneas de los mismos archivos e integrar mediante PR con revisión cruzada.  
**Consecuencia:** Nadie hace push ni despliega sin autorización del dueño.

## ADR-013 — Migraciones preparadas, no ejecutadas

**Contexto:** El dueño debe aprobar cambios de Supabase.  
**Decisión:** Preparar y revisar migraciones antes de aplicarlas; esperar aprobación explícita.  
**Consecuencia:** Los archivos SQL no cambian la base hasta que el dueño autorice su ejecución.

## ADR-014 — Conversión de idea a tarea conserva la entrada de Bandeja

**Estado:** Aprobada; implementada en F3-T4.
**Contexto:** Una idea de la Bandeja puede convertirse en una tarea y debe conservar su origen sin crear duplicados.
**Decisión:** Mantener la entrada en Bandeja y marcarla como convertida. La unicidad de `tasks.source_inbox_item_id` deriva que una entrada solo origine una tarea.
**Consecuencia:** La idea conserva su historial y no se crean tareas duplicadas para la misma entrada.

## ADR-015 — Un día sin prioridades rompe la racha

**Estado:** Aprobada, aún no implementada.
**Contexto:** La racha diaria se calcula a partir del cumplimiento de las prioridades del día.
**Decisión:** Un día gris, sin prioridades, rompe la racha.
**Consecuencia:** Solo los días con prioridades y resultado exitoso mantienen la continuidad.

## ADR-016 — Evaluación semanal del nivel

**Estado:** Aprobada, aún no implementada.
**Contexto:** El nivel se calcula por semana y debe respetar el calendario de cada usuario.
**Decisión:** Evaluar de lunes a domingo en la zona horaria del usuario. Cinco o más días exitosos suben un nivel; entre cero y cuatro no lo suben.
**Consecuencia:** El cambio de nivel se decide al cerrar la semana local del usuario.

## ADR-017 — Mantener el registro público actual por ahora

**Contexto:** El registro público está activo según la configuración de Supabase confirmada por el propietario.
**Decisión:** Mantenerlo sin CAPTCHA, SMTP personalizado ni confirmación obligatoria de correo por ahora.
**Consecuencia:** Revisar esta decisión si cambian el volumen, el riesgo o los requisitos de acceso.

## ADR-018 — CSP inicialmente en Report-Only

**Contexto:** Es necesario observar recursos incompatibles antes de bloquearlos en producción.
**Decisión:** Publicar la CSP como `Content-Security-Policy-Report-Only`.
**Consecuencia:** Revisar consola en producción y previews, corregir violaciones legítimas y evaluar luego si pasa a modo aplicado.

## ADR-019 — No fijar `engines.node` en Fase 1

**Contexto:** El desarrollo local requiere Node 22.13 como mínimo por jsdom 29; Vitest 5 también admite Node 24 y 26+. Vercel se mantiene en Node 26.x según el ajuste del proyecto.

**Decisión:** No declarar `engines.node` en esta fase. Fijarlo más adelante queda como decisión futura.

**Consecuencia:** El entorno local debe usar Node 22.13 o posterior dentro de la rama 22, Node 24 o Node 26; Vercel conserva Node 26.x.

## ADR-020 — Bandeja, conteo y paginación de Fase 2

**Estado:** Aprobada para Fase 2; las verificaciones contra cuentas reales quedan pendientes.

**Contexto:** El Dashboard necesita una cifra coherente con la Bandeja y la lista puede crecer sin cargar todas las filas a la vez.

**Decisión:** Paginar por cursor en páginas de 20 y mostrar «Mostrando X de Y». «Pendientes» representa las ideas que siguen en la Bandeja durante Fase 2; en Fase 3/4 se redefinirá como tareas abiertas, con sus estados, y la cifra de Bandeja podrá mostrarse por separado. Una idea convertida se conserva y se marca a través de `tasks.source_inbox_item_id`, único por entrada; Fase 2 no requiere migración para habilitar conversión.

La política de lectura de `inbox_items` se revisará si se habilitan espacios compartidos, para confirmar que la membresía y el acceso por `workspace_id` expresen el modelo esperado.

El borrado es optimista: se retira la fila y se ajusta el conteo antes de recibir respuesta; si falla, se revierte y el error se comunica a nivel de lista. El componente `Button` comparte un indicador de foco visible para navegación por teclado.

**Consecuencia:** El cursor evita paginación por desplazamiento y la invalidación de consultas mantiene la vista sincronizada. Las cifras aún no implican comprobación en Supabase remoto ni en cuentas reales.

## ADR-021 — Conversión explícita de ideas de Bandeja a tareas

**Estado:** Aprobada e implementada localmente en F3-T4; no requiere cambios de base de datos.

**Contexto:** Una idea puede convertirse en tarea sin desaparecer de la Bandeja. La relación está representada por `tasks.source_inbox_item_id` y un índice único parcial limita a una tarea por idea.

**Decisión:** La conversión se inicia explícitamente desde cada idea. La idea permanece en Bandeja; la insignia «Convertida» se deriva de la caché de `useTasks(workspaceId)`, clave `['tasks', workspaceId]`, agrupada por `source_inbox_item_id`. La consulta de tareas no bloquea la Bandeja: mientras carga o si falla, la lista sigue disponible y omite las marcas. La protección contra duplicados es el índice único `tasks_source_inbox_item_unique_idx`; un conflicto `23505` se comunica como «Esta idea ya se convirtió en tarea.» y la mutación invalida/refresca la caché.

La consulta comparte el límite de 500 tareas de `/tareas`. Una tarea vinculada que quede fuera de esas primeras 500 puede no marcarse en Bandeja; si se intenta convertir de nuevo, el índice único sigue rechazándolo, pero la tarea puede no aparecer hasta que la consulta la incluya. Este es un límite conocido del listado, no una garantía de estado completo.

Al borrar la tarea, la idea permanece y deja de aparecer como convertida; puede volver a convertirse. Al borrar la idea, la tarea permanece: la FK existente usa `ON DELETE SET NULL`, así que desaparece el vínculo y la insignia «Desde la Bandeja». El borrado de una idea convertida informa que la tarea se conserva. Editar el contenido de una idea convertida no modifica su tarea.

**Consecuencia:** Bandeja y Tareas muestran el estado derivado de datos compartidos en caché; un cambio de columna se refleja en la insignia sin guardar estado duplicado. La bandeja conserva su conteo independiente de ideas. No se convierte nada automáticamente ni en lote.

## ADR-022 — Arrastrar y soltar nativo para el tablero Kanban

**Estado:** Aprobada e implementada localmente en F3-T5.

**Contexto:** Las tarjetas necesitan ordenarse dentro de una columna y moverse entre columnas con persistencia, sin añadir dependencias ni perder una alternativa accesible para pantallas táctiles.

**Decisión:** Usar la API HTML5 Drag and Drop del navegador, sin librería adicional. El selector «Mover tarea a» permanece como alternativa de teclado y táctil, y usa la misma planificación que el arrastre. Las posiciones son fraccionales usando los vecinos; cuando la separación queda por debajo de `1e-6`, se rebalancea la columna destino. Cada cambio planificado se persiste mediante `useMoveTask`/`moveTask`, en secuencia, con actualización optimista y rollback del movimiento que falla.

El tablero anuncia éxitos y errores mediante una región `aria-live`. Solo se aceptan arrastres que incluyan el tipo de dato propio de una tarea. El estado completado sigue delegando en `useMoveTask` el ajuste local de `completed_at` y en el trigger existente el valor persistido.

**Limitaciones:** HTML5 Drag and Drop no es una interacción táctil fiable; en esas pantallas se usa el selector. En un rebalanceo con varias escrituras secuenciales, una falla posterior revierte esa mutación, mientras que escrituras anteriores ya confirmadas se conservan. El listado continúa limitado a 500 tareas. No se amplía el esquema ni se cambia la base de datos.

**Consecuencia:** No se agrega dependencia ni se cambia el contrato de persistencia de tareas; las operaciones siguen pasando por los hooks y servicios existentes.

## ADR-023 — Permisos de tareas en workspaces compartidos

**Estado:** Aprobada para el modelo de Fase 3; pendiente verificación RLS remota.

**Contexto:** Un workspace puede tener varios miembros y las tareas pertenecen al workspace, pero cada fila conserva un autor.

**Decisión:** Los miembros del workspace pueden leer sus tareas; solo `created_by` puede insertar, actualizar o borrar una tarea. La conversión solo puede enlazar una idea del mismo workspace.

**Consecuencia:** Las vistas de espacios compartidos pueden mostrar tareas que el usuario no puede modificar. La migración fuerza RLS y limita permisos de columna; hay que confirmar políticas y grants con consultas de solo lectura y el guion RLS en una base de prueba antes de habilitar datos reales.

## ADR-024 — Reglas de racha, nivel y XP (Fase 4)

**Estado:** Aprobada para F4-T1; reglas puras derivadas localmente, sin persistencia de gamificación.

**Contexto:** El Dashboard necesita reglas consistentes para prioridades diarias, rachas, progreso semanal, nivel y XP antes de conectar UI o datos en F4-T2.

**Decisión:** Cada día admite hasta tres prioridades (`DAILY_PRIORITIES_MAX = 3`), elegidas entre tareas abiertas. Un día gris es un día cerrado sin prioridades y rompe la racha. Un día es exitoso si tiene al menos una prioridad y todas las tareas asociadas se completaron ese mismo día local; se compara la fecha local de `completed_at` con la fecha de prioridad. Completar después no acredita el día. Un día cerrado con alguna prioridad incompleta es fallido y rompe la racha. El día actual es abierto mientras falten prioridades por completar, exitoso si todas están completas y no rompe una racha mientras siga abierto; las fechas futuras son futuras.

La semana va de lunes a domingo en la zona horaria del perfil. El nivel empieza en 1 y se deriva del historial: cada semana cerrada con al menos cinco días exitosos (`LEVEL_WEEK_TARGET = 5`) suma un nivel; de cero a cuatro no suma. Una semana solo se considera cerrada cuando el domingo local ya pasó; la semana en curso no sube de nivel y presenta su progreso de días exitosos sobre cinco.

El XP también se deriva, sin libro mayor: 10 por tarea completada (`XP_PER_TASK`), 5 adicionales por prioridad completada dentro de su día (`XP_PER_PRIORITY`) y 25 por día exitoso (`XP_PER_SUCCESS_DAY`). El nivel y XP no se almacenan. El libro append-only `xp_events`, con controles contra duplicados, se difiere a Logros/Fase 7. En F4-T2 se almacenarán las selecciones diarias en `daily_priorities`.

**Límites conocidos:** El historial se deriva de tareas y prioridades; borrar una tarea puede borrar en cascada su prioridad y cambiar resultados históricos. El XP derivado no es un libro mayor y puede cambiar si cambia o se elimina el historial. Los helpers reciben `today` y zona horaria explícitos, no leen el reloj ni tienen efectos. La idempotencia se aplica por `id` cuando está disponible; los registros sin ID siempre cuentan individualmente. El origen real de estos IDs será `daily_priorities` en F4-T2.

**Consecuencia:** F4-T1 fija reglas puras comprobables sin UI, datos remotos ni cambios de esquema. La conexión y persistencia de prioridades quedan para F4-T2; el registro auditable de XP queda para Fase 7.

## ADR-025 — Prioridades diarias personales

**Estado:** Aprobada para F4-T2; migración local preparada, no aplicada.

**Decisión:** Guardar selecciones en `daily_priorities`, separadas de `tasks`, porque son una selección personal por fecha y slot, no un atributo estable de la tarea. Cada autor miembro de un workspace dispone de tres slots diarios (1–3), con unicidad de tarea por fecha. Las prioridades son privadas por autor incluso en workspaces compartidos. XP, nivel y racha se derivan y no se almacenan.

**Consecuencia:** La migración depende de `tasks` y debe aplicarse después. El reordenamiento F4-T2 usará borrar e insertar el slot destino; si falla el INSERT, la UI deberá restaurar la prioridad anterior.

## ADR-026 — Definiciones de estadísticas del Dashboard

**Estado:** Aprobada para F4-T5a; derivación local mediante tareas y prioridades.

**Contexto:** Las cifras del Dashboard deben conservar los calendarios del perfil y coincidir con las reglas puras de gamificación de ADR-024.

**Decisión:** «Pendientes» cuenta las tareas con estado `todo` o `in_progress`; la cifra de ideas pendientes de Bandeja se mantiene separada y puede aparecer como pista/contexto de Bandeja. «Completadas hoy» cuenta tareas `done` cuya `completed_at`, convertida a la zona horaria del perfil, cae en la fecha local de hoy. «Completadas» total cuenta las tareas `done` cargadas. «Atrasadas» cuenta tareas abiertas con `due_date` anterior a hoy local.

El historial de prioridades usado para racha, semana, nivel y XP cubre desde hoy menos 179 días hasta hoy, ambos inclusive (180 fechas locales). Su clave de consulta tiene el rango completo y es distinta de la consulta de prioridades de hoy de `DailyPrioritiesCard`. Racha, semana y nivel usan las reglas de ADR-024; el XP se deriva con 10 por tarea completada cargada, más puntos por prioridades completadas a tiempo y días exitosos del historial disponible. Si falla la consulta de prioridades, las estadísticas de tareas siguen disponibles y los cálculos de gamificación se neutralizan.

**Límites:** La consulta de tareas conserva su límite de 500 filas; el total de tareas y el XP por tarea se calculan sobre esas filas cargadas. Racha, nivel, prioridades puntuables y días exitosos no consideran prioridades anteriores a la ventana de 180 días, por lo que son cifras históricas parciales. El XP y el nivel siguen derivados y pueden variar al cambiar o borrar tareas/prioridades; no son un libro mayor.

**Consecuencia:** El Dashboard presenta conteos de tareas con fechas locales coherentes y gamificación reconstruible, sin persistir agregados ni incluir el conteo de Bandeja en «Pendientes».

## ADR-028 — Estado y orden de las vistas del calendario

**Estado:** Aprobada e implementada localmente en F5-T2.

**Contexto:** Las vistas de mes, semana y día deben poder compartirse por URL y mostrar tareas y eventos en un orden predecible.

**Decisión:** La vista y su fecha ancla se representan en la URL mediante `?vista=<mes|semana|dia>&fecha=YYYY-MM-DD`. La semana comienza el lunes y termina el domingo. Dentro de cada día, los elementos se ordenan por hora de inicio ascendente; los elementos sin hora van después, manteniendo un orden estable por tipo y título.

**Consecuencia:** Navegar o compartir la URL conserva la vista y la fecha seleccionadas. Las tareas sin fecha quedan fuera del calendario y se consultan en Tareas.

## ADR-029 — Gestión de eventos desde el calendario

**Estado:** Aprobada e implementada localmente en F5-T4; conserva el modelo de un día de ADR-027.

**Decisión:** Crear y editar eventos en un panel inline reutilizable. «Todo el día» está marcado por defecto y guarda horas nulas. La UI no distingue al autor ni anticipa permisos: RLS permite editar o borrar solo al autor; los errores del servicio se muestran en contexto.

**Consecuencia:** La gestión mantiene el flujo en la vista actual sin modal complejo. Los eventos continúan siendo de un solo día, sin zona horaria, recurrencia ni intervalos entre fechas.

## ADR-030 — Modelo local de objetivos y progreso derivado

**Estado:** Aprobada para F6-T1; migración local preparada, no aplicada.

**Contexto:** Los objetivos necesitan organizar hitos y tareas sin duplicar el estado de las tareas, guardar agregados de progreso o atribuir permisos distintos a los establecidos para workspaces.

**Decisión:** Un objetivo tiene título de 1–200 caracteres, descripción opcional de hasta 2000, categoría fija, `start_date` con fecha local del cliente por defecto, fecha objetivo nula o igual/posterior al inicio y estado `active`, `completed` o `archived`. Las categorías son Personal, Trabajo, Salud, Finanzas, Aprendizaje y Otro: no se encontró un catálogo en `docs/` ni `src/`, por eso se usa `text` con `CHECK`. Completar es una acción manual; hitos o tareas al 100 % no completan el objetivo.

Cada hito pertenece a un objetivo y workspace, y conserva `done_at` derivado. Una tarea tiene `goal_id` nullable singular: representa cero o un objetivo de seguimiento estable; no se crea N:M porque vincular la misma tarea a varios objetivos requiere una regla de producto explícita. La FK usa `ON DELETE SET NULL` para conservar la tarea y un trigger `private` exige el mismo workspace. Los hitos se eliminan en cascada con su objetivo.

El progreso no se almacena: si existen hitos se calcula su fracción de completados; en ausencia de hitos, usa la fracción de tareas vinculadas en `done`; sin elementos vale 0 %. La interfaz futura mostrará porcentaje y conteos completados/total. Recordatorios serán avisos derivados en cliente (vencido, próximo en siete días o sin avance), sin notificaciones push ni tabla propia.

Lectura por membresía y escritura por autor siguen ADR-023. RLS, triggers `private`, permisos mínimos por columna y ausencia de grants `anon` se definen localmente y quedan por validar en base de prueba. Orden de migración: tasks → daily_priorities → calendar_events → goals.

**Consecuencia:** El progreso puede cambiar con las tareas/hitos cargados y no deja registros históricos; una tarea sigue existiendo al borrar su objetivo. El objetivo no cambia de estado automáticamente. La UI de avisos y las pruebas manuales con dos cuentas quedan para F6-T3/T4 y después de aplicar la migración en un entorno autorizado.

## ADR-031 — Pantalla y acciones de objetivos

**Estado:** Aprobada e implementada localmente en F6-T2.

**Decisión:** El filtro de estado se representa en `?estado=`; valores ausentes o inválidos se normalizan a `activos`. Completar, archivar y reabrir son acciones manuales; el progreso no cambia el estado del objetivo. Eliminar un objetivo borra sus hitos y desvincula sus tareas, que se conservan.

**Consecuencia:** Los filtros se pueden compartir mediante URL, y las tareas conservan su historial al eliminar objetivos. Los hitos y vínculos se gestionarán en F6-T3.

## ADR-032 — Detalle inline de hitos y tareas vinculadas

**Estado:** Aprobada e implementada localmente en F6-T3.

**Decisión:** El detalle se expande dentro de `GoalCard`; hitos y tareas muestran carga, error/recuperación y vacío por separado. Se permite mover una tarea abierta desde otro objetivo y se avisa antes de confirmar el cambio. Los hitos se reordenan mediante posiciones fraccionarias; si falta espacio entre posiciones, se rebalancea la lista.

**Consecuencia:** El detalle conserva contexto y los cambios de tareas se reflejan en la caché compartida con Tareas/Kanban. Objetivos completados o archivados presentan detalle de solo lectura.

## ADR-033 — Objetivos activos en Dashboard

**Estado:** Aprobada e implementada localmente en F6-T4.

**Decisión:** La tarjeta muestra hasta tres objetivos activos: vencidos, próximos por días restantes y luego por fecha objetivo/creación. Los recordatorios son textuales y derivados; nunca generan notificaciones. "Sin avance" requiere 0 % y al menos siete días desde el inicio, sin aviso de fecha.

**Consecuencia:** Los recordatorios no persisten ni interrumpen el flujo. Si falta la consulta de hitos o tareas, el progreso se marca parcial y se ofrece reintento.


## ADR-034 - Filtro por objetivo en Tareas

**Estado:** Aprobada e implementada localmente en F6-T5.

**Decision:** El tablero acepta ?objetivo=<uuid> y ofrece Todos, Sin objetivo y cada objetivo activo. Un valor invalido se normaliza a Todos. Si el filtro esta activo, el arrastre y la persistencia de posiciones quedan deshabilitados y se informa: Quita el filtro para reordenar.

**Consecuencia:** Filtrar permite localizar tareas sin que una operacion de orden altere posiciones. Cambiar el selector actualiza la URL; el filtro no cambia el estado ni el vinculo de una tarea.

## Riesgos y pendientes de Fase 6

- El progreso es derivado del conjunto cargado y no mantiene historial; tareas y hitos se limitan a 500 filas por consulta. No hay paginacion en esta fase.
- Reordenar hitos realiza varias escrituras y no es atomico.
- Una tarea se vincula a un solo objetivo.
- El tope de consulta de hitos es 500; verificar comportamiento y necesidad de paginacion si se supera.
- Completar objetivos es manual, incluso con progreso del 100 %.
- La escritura queda restringida al autor por diseno SQL; RLS y grants aun no se verificaron en remoto.
- Hay cuatro migraciones locales sin aplicar; aplicar en entorno autorizado y en el orden documentado.

## ADR-035 — Índices locales de rendimiento y claves foráneas

**Estado:** Aprobada; preparada localmente en F7-T2, no aplicada.

**Contexto:** El recorrido de servicios confirmó consultas por workspace/orden en Tasks, Calendar y Goals, y cascadas por FK a tasks, goals y profiles. Algunas FKs carecen de índice en la columna referenciante; `tasks.goal_id`, en cambio, ya cuenta con índice en la migración de Goals.

**Decisión:** Añadir los índices justificados en una migración independiente posterior a `goals`, con `CREATE INDEX IF NOT EXISTS` dentro de transacción. Conservar los índices previos. No usar `CONCURRENTLY`, incompatible con esta transacción; confirmar volumen y ventana de bloqueo antes de aplicar, sobre todo para tablas fundacionales con datos.

**Consecuencia:** Se aceleran búsquedas de cascada/SET NULL y órdenes de listado verificados sin borrar datos ni reescribir migraciones anteriores. El rollback comentado elimina solo los índices de esta migración. El estado remoto de los IDs fundacionales sigue pendiente de comparación.
