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

## F4-T5 y F4-T6

Pendientes de definición e implementación; se añadirán aquí sus checklists cuando correspondan.
