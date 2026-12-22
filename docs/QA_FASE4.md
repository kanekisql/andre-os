# QA manual de Fase 4

Fase 4 queda cerrada en código local. La tabla `daily_priorities` está preparada en el repositorio, pero no está aplicada en Supabase; por ello la comprobación con datos reales, persistencia y RLS sigue pendiente. Las pruebas automatizadas locales no verifican esos puntos remotos.

## Estado de cierre

- Flujo automatizado de Dashboard, prioridades, Kanban, XP y aislamiento de workspace cubierto localmente.
- `npm.cmd run typecheck`: correcto.
- `npm.cmd test`: 41 archivos y 258 pruebas aprobados en dos ejecuciones consecutivas.
- `npm.cmd run lint`: 0 errores y exactamente 9 avisos existentes en Auth.
- `npm.cmd run build`: correcto; 2429 módulos transformados y 2 avisos de Rollup sobre anotaciones `@__PURE__` de Zod.
- `git diff --check` y revisión de UTF-8/mojibake: correctos.

Los resultados locales no sustituyen la validación manual con dos cuentas ni la revisión de RLS después de aplicar las tablas en el entorno previsto.

## F4-T4 — Prioridades de hoy en Dashboard

Ejecutar los puntos con datos reales solo después de aplicar y verificar la migración `daily_priorities` en el entorno previsto. Confirmar la zona horaria del perfil y crear tareas pendientes, completadas y vencidas.

- [ ] Abrir Dashboard y comprobar que muestra «Prioridades de hoy» con los espacios ordenados del 1 al 3.
- [ ] Confirmar que una tarea con vencimiento anterior a hoy muestra «Vencida» según la zona horaria del perfil y que una completada no aparece vencida.
- [ ] En un espacio vacío, abrir «Elegir tarea», buscar por título, elegir una tarea y confirmar que queda en el espacio seleccionado.
- [ ] Comprobar que la lista de selección no ofrece tareas completadas ni tareas que ya sean prioridad de hoy; verificar que el buscador limita a ocho las opciones visibles y que Escape cierra el selector.
- [ ] Completar una prioridad desde Dashboard. Debe quedar tachada y marcada como completada sin desaparecer; el tablero Kanban debe mostrar el mismo estado sin recargar.
- [ ] Completar una tarea desde Kanban y confirmar que Dashboard la muestra completada sin recargar.
- [ ] Quitar una prioridad y comprobar que se libera su espacio.
- [ ] Subir y bajar prioridades con teclado y comprobar que el orden persiste tras recargar.
- [ ] Completar las tres prioridades y verificar «¡Tres de tres! Día completado»; confirmar que el mensaje no aparece sin prioridades o si alguna sigue pendiente.
- [ ] Sin tareas elegibles, comprobar «No tienes tareas pendientes. Crea una en Tareas» y abrir el enlace.
- [ ] Simular o provocar un error de lectura y comprobar «Reintentar», con el resto de Dashboard y «Mi siguiente acción» disponibles.
- [ ] En una concurrencia controlada, intentar ocupar un espacio, repetir una tarea o priorizar una tarea completada; confirmar que los mensajes de conflicto/duplicado/completada aparecen como alerta y que el estado optimista se revierte al fallar.
- [ ] Repetir con dos cuentas y verificar aislamiento de prioridades por workspace y las políticas RLS aplicadas.

**Estado F4-T4:** cobertura automatizada local añadida; checklist con datos reales pendiente de aplicar `daily_priorities`. No se han realizado llamadas a Supabase remoto.

## F4-T5b — Estadísticas, progreso semanal y nivel

La comprobación local usa datos del usuario en la aplicación. Las pruebas automatizadas no sustituyen esta revisión visual/accesible. No se requiere aplicar una migración nueva; las prioridades necesitan que `daily_priorities` esté disponible en el entorno usado.

- [ ] Confirmar que «Pendientes» cuenta tareas `todo` y `in_progress`; su pista muestra por separado «N ideas en la Bandeja» y cambia al capturar/eliminar una idea sin recargar.
- [ ] Completar una tarea desde «Prioridades de hoy» y comprobar que «Pendientes» baja, «Completadas» (hoy) sube y «Atrasadas» baja si tenía vencimiento anterior. Verificar también completado desde Kanban.
- [ ] Comprobar «Completadas» con tareas finalizadas hoy y antes de hoy: la cifra principal es de hoy y la pista refleja el total cargado.
- [ ] Cambiar temporalmente la zona horaria del perfil y comprobar que «Completadas hoy», fechas y vencimientos siguen el día local.
- [ ] En «Progreso semanal», verificar siete columnas de lunes a domingo, etiquetas completas anunciadas por lector de pantalla, iconos y texto de éxito/fallido/gris/abierto/futuro, progreso de prioridades cuando hay alguna, y resaltado de hoy.
- [ ] Comprobar el contador «x de 5 días exitosos esta semana» y que los días futuros no se presentan como días completados.
- [ ] En «Nivel y experiencia», verificar nivel, XP total, semanas superadas, barra anunciada como progreso con máximo cinco, días restantes hasta el cierre del domingo y la nota de evaluación semanal.
- [ ] Con `prefers-reduced-motion: reduce`, verificar que la barra y skeletons no animan/transicionan.
- [ ] Provocar errores separados de tareas, Bandeja y prioridades. El error de Bandeja no debe ocultar cifras de tareas; el error de prioridades debe conservar las cifras de tareas y dejar racha en «—». Usar «Reintentar» y comprobar recuperación por tarjeta.
- [ ] Confirmar que el Dashboard y «Mi siguiente acción» siguen visibles durante cada error, sin mostrar «Ideas recientes».

## Riesgos y pendientes de Fase 4

- La lista actual limita el cómputo a 500 tareas.
- La racha, el nivel, las prioridades puntuables y los éxitos semanales derivan de una ventana de historial de 180 días.
- El reordenamiento borra y vuelve a insertar filas en operaciones separadas; no es atómico y la restauración puede fallar.
- El historial de gamificación es derivado: borrar tareas puede cambiar resultados históricos.
- El XP derivado no es un libro mayor inmutable.
- RLS y persistencia no están verificadas en un entorno remoto.
- Las tablas de Fase 3/4 aún no están aplicadas; el Dashboard debe mostrar un error elegante y recuperable cuando no estén disponibles.

## Cierre de Fase 4

La verificación local cubre código y pruebas con servicios simulados. Cuando las tablas estén aplicadas en un entorno de prueba autorizado, completar con dos cuentas distintas:

- [ ] Con la cuenta A, crear tareas y prioridades; confirmar que la cuenta B no ve ni modifica las prioridades de A.
- [ ] Confirmar que cada cuenta solo puede leer, insertar, reordenar y borrar sus propias prioridades dentro de sus workspaces permitidos.
- [ ] Verificar aislamiento de tareas y prioridades entre workspaces y que las restricciones rechacen duplicados, slots fuera de 1–3 y tareas completadas.
- [ ] Revisar las políticas/grants RLS desplegados y registrar el resultado por entorno, sin usar cuentas o datos de producción para pruebas destructivas.
- [ ] Confirmar persistencia tras recargar y el comportamiento del Dashboard ante errores de permisos o disponibilidad.

La migración sigue **NO aplicada**. Su orden y dependencias están documentados en `docs/MIGRACION_DAILY_PRIORITIES.md` (`tasks` → `daily_priorities`).
