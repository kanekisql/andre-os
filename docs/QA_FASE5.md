# QA manual de Fase 5

Checklist inicial para F5-T2. La migración `calendar_events` todavía no está aplicada en Supabase; sin esa tabla, el aviso de error de eventos es un estado esperado y las tareas deben seguir visibles. Las verificaciones remotas/RLS quedan pendientes de autorización y de un entorno de prueba.

## Calendario: mes, semana y día

- [ ] Abrir `/calendario`, comprobar que la URL contiene `vista` y `fecha`, y recargar para confirmar que conserva la selección.
- [ ] Probar Anterior, Hoy y Siguiente en mes, semana y día; confirmar que el 31 de enero avanza al último día de febrero y que los rangos cruzan año correctamente.
- [ ] Cambiar vistas con mouse y teclado; comprobar radiogroup, flechas, foco visible y `aria-current="date"` según la zona horaria del perfil.
- [ ] En mes, revisar lunes–domingo, hoy resaltado, días externos atenuados, máximo tres elementos y `+N más`; abrir el día desde la fecha y desde `+N más`.
- [ ] En semana, verificar los siete días apilados en móvil y en columnas en escritorio. En día vacío, confirmar «Nada programado para este día».
- [ ] Comprobar orden: eventos con hora ascendente, eventos de todo el día y tareas; distinguir evento/tarea también por icono/texto, no solo por color.
- [ ] Verificar fechas límite vencidas, tareas completadas tachadas sin badge «Vencida» y que tareas sin `due_date` no aparezcan.
- [ ] Provocar por separado error de tareas y error de eventos. Reintentar cada fuente; cuando falle `calendar_events`, tareas y navegación deben seguir disponibles con el aviso «No se pudieron cargar los eventos».
- [ ] Con `prefers-reduced-motion: reduce`, confirmar que los skeletons no pulsan y los controles no animan.

## Datos y límites

Las tareas siguen usando `['tasks', workspaceId]` y se filtran por el rango visible. La consulta existente de tareas tiene un máximo de 500 filas, por lo que vencimientos fuera de ese conjunto no aparecerán. Los eventos se consultan por workspace y rango. El acceso remoto y RLS no se validaron en esta tarea.
