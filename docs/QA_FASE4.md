# QA manual de Fase 4

Este checklist se amplía por tarea conforme avance la Fase 4. La tabla `daily_priorities` está preparada en el repositorio, pero todavía no se ha aplicado en Supabase. Por eso la comprobación con datos reales queda pendiente; las pruebas locales no verifican RLS ni persistencia remota.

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

**Límites:** La lista actual de tareas limita los totales a 500 filas. La racha, nivel, prioridades puntuables y éxitos semanales solo consideran el historial de prioridades de los últimos 180 días. La validación de RLS y persistencia requiere un entorno remoto autorizado; no se incluye en este checklist local.

## F4-T6

Pendiente de definición e implementación; se añadirá aquí su checklist cuando corresponda.
