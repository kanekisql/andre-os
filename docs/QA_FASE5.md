# QA manual de Fase 5

Checklist manual para F5-T2 y F5-T3. La migración `calendar_events` todavía no está aplicada en Supabase; sin esa tabla, el aviso de error de eventos es un estado esperado y las tareas deben seguir visibles. Las verificaciones remotas/RLS quedan pendientes de autorización y de un entorno de prueba.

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

## Acciones de tareas: día, semana y atrasadas (F5-T3)

- [ ] En vista día y semana, completar una tarea con la casilla; verificar que pasa a Completadas en Tareas/Kanban sin recargar y que queda tachada en el calendario. Reabrirla y confirmar que vuelve a Pendientes.
- [ ] Simular un error de actualización/movimiento; comprobar que la tarea recupera su estado/fecha anterior y que el error aparece en una alerta accesible.
- [ ] En vista día, cambiar la fecha con el selector manual, usar «Mañana» y «Siguiente lunes»; comprobar que cada tarea sale del día de origen y aparece al abrir su nuevo día. Una fecha inválida debe mostrar error y conservar la fecha previa.
- [ ] Con la fecha ancla en hoy, revisar el panel «Atrasadas», su contador accesible y tareas cuyo vencimiento queda fuera del día/rango visible. «Pasar a hoy» debe moverlas a la lista del día; «Completar» debe quitarlas de atrasadas.
- [ ] En una semana que incluye hoy, verificar que «Atrasadas» aparece aunque la fecha ancla no sea hoy. En días/ semanas sin hoy, el panel no debe mostrarse.
- [ ] Crear tarea desde «Nueva tarea para este día»: verificar título obligatorio, fecha de vencimiento igual al día ancla, estado Pendiente y posición al final. Provocar error del servicio y confirmar el mensaje y que no queda una fila optimista residual.
- [ ] En vista mes, confirmar que las tareas siguen siendo de solo lectura y que cada tarea vencida lleva icono y texto accesible. Las tareas sin fecha no aparecen en ninguna vista del calendario y permanecen en Tareas.
- [ ] Repetir completar y reprogramar con la página Tareas/Kanban abierta; comprobar que ambas vistas comparten la caché del mismo workspace. Cambiar de workspace y comprobar que no se mezclan las filas.

## Datos y límites

Las tareas siguen usando `['tasks', workspaceId]`; las filas con fecha se filtran por el rango para las vistas, mientras que «Atrasadas» usa la lista completa devuelta por `useTasks` para no limitarse al rango visible. La consulta existente tiene un máximo de 500 filas, así que los elementos fuera de ese límite no aparecerán. Los eventos se consultan por workspace y rango. El acceso remoto y RLS no se validaron en esta tarea. Las tareas sin `due_date` se consultan y organizan desde Tareas.
