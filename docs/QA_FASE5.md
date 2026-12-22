# QA manual de Fase 5

## Cierre F5-T5/T6

Estado local: calendario integrado con tareas y eventos, con caché compartida entre Calendario, Tareas/Kanban y Dashboard. Los resultados automatizados de cierre se registran en WORKLOG al finalizar. La tabla de eventos sigue sin aplicar. La revisión estática confirma mes compacto con siete columnas `min-w-0` y truncado, y semana apilada en móvil (`grid-cols-1`) que pasa a siete columnas desde `md`; no se observó overflow horizontal obvio en esas clases. El filtrado de tareas por rango y su agrupación por fecha usan memo. Los errores visibles están redactados en español y la UI no presenta detalles crudos de infraestructura.

Verificación final: typecheck aprobado; suite completa en serie dos veces, 48 archivos y 319 pruebas aprobados en cada corrida; lint con 0 errores y exactamente 9 avisos preexistentes de Auth; build correcto con 2446 módulos y 2 avisos Rollup de Zod; `git diff --check` limpio; 207 archivos rastreados decodificados como UTF-8 válido, sin mojibake.

### Riesgos y pendientes de Fase 5

- Eventos limitados a un día; sin recurrencia, eventos de varios días ni recordatorios.
- La consulta de tareas conserva el límite de 500 filas; el panel de atrasadas depende de las filas que devuelve `useTasks` y puede omitir tareas fuera de ese límite.
- La UI no distingue quién creó un evento; RLS debe permitir escritura solo a su autor. El comportamiento RLS no se verificó en remoto.
- Las migraciones de tareas, prioridades diarias y eventos no se aplicaron en este ciclo. Si `calendar_events` no existe, el calendario mantiene las tareas y muestra el aviso de indisponibilidad.
- Las horas son hora local sin zona horaria almacenada.
- Checklist manual con dos cuentas pendiente hasta disponer de tablas aplicadas y un entorno de prueba autorizado.

Checklist manual para F5-T2 a F5-T6. La migración `calendar_events` todavía no está aplicada en Supabase; sin esa tabla, el aviso de error de eventos es un estado esperado y las tareas deben seguir visibles. Las verificaciones remotas/RLS quedan pendientes de autorización y de un entorno de prueba.

## Cierre integrado: Calendario, Tareas y Dashboard

- [ ] Recorrer mes siguiente/anterior/Hoy, abrir un día y probar alta de evento con horas y de todo el día, editarlo a otro día y eliminarlo con confirmación.
- [ ] Crear una tarea rápida; completarla desde el Calendario y confirmar en Tareas/Kanban y Dashboard que Completadas sube, Pendientes baja y Atrasadas baja cuando era vencida, sin recargar.
- [ ] Reprogramar una tarea desde el Calendario y usar «Pasar a hoy» en Atrasadas; comprobar que la lista se sincroniza entre páginas.
- [ ] Simular error al guardar evento y tabla `calendar_events` ausente; confirmar alerta/formulario conservado y que las tareas siguen disponibles.
- [ ] Cambiar workspace y rango; confirmar aislamiento. Abrir `/calendario?vista=semana&fecha=AAAA-MM-DD` directamente y recargar para comprobar restauración de URL.
- [ ] En teléfono, comprobar mes legible sin desbordamiento horizontal y semana apilada; navegar con teclado, verificar foco visible, anuncios y foco al primer error.
- [ ] Cuando existan las tablas en entorno de prueba, repetir con dos cuentas del mismo workspace: ambas leen, solo el autor cambia/borra eventos y la UI comunica el rechazo de permisos sin identificar al autor.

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

## Gestión de eventos (F5-T4)

- [ ] Desde mes, semana y día, abrir «Nuevo evento» y confirmar que la fecha inicial coincide con el ancla. Comprobar foco inicial, Escape para cancelar, título/contador 200, descripción opcional/límite 2000 y errores asociados con `aria-describedby`.
- [ ] Crear un evento de «Todo el día» (marcado por defecto) y otro con horas. Probar fecha irreal, título vacío, fin igual/anterior al inicio y fin sin inicio; confirmar foco en el primer error y que no se envía el formulario.
- [ ] Enviar dos veces rápidamente y comprobar que se persiste un solo evento. Verificar que el evento aparece sin recarga en las vistas mes, semana y día correspondientes y que el cierre anuncia éxito.
- [ ] En día y semana, editar título, descripción, fecha y horas. Confirmar que las horas se muestran como `HH:MM`, que mover fecha cambia el día visible y que marcar «Todo el día» guarda ambas horas nulas. En mes, abrir el día para editar.
- [ ] Eliminar un evento: probar Cancelar, Escape, Confirmar, error del servicio y rollback; comprobar que el evento vuelve a la lista y el error queda visible si falla.
- [ ] Provocar un error al crear/editar y comprobar que el formulario se conserva con el mensaje del servicio. Si `calendar_events` no está disponible, «Nuevo evento» debe informar «Los eventos no están disponibles todavía» y las tareas deben seguir visibles.
- [ ] Repetir búsquedas con otro workspace y fechas fuera del rango visible; verificar que no se mezclan ni aparecen eventos fuera de rango. Cuando la tabla esté aplicada, probar con dos cuentas: ambas pueden leer según membresía, solo el autor puede editar/borrar y el error de permisos aparece sin que la UI intente identificar al autor.
- [ ] Comprobar foco visible y uso con teclado, y revisar los controles con `prefers-reduced-motion: reduce`.

## Datos y límites

Las tareas siguen usando `['tasks', workspaceId]`; las filas con fecha se filtran por el rango para las vistas, mientras que «Atrasadas» usa la lista completa devuelta por `useTasks` para no limitarse al rango visible. La consulta existente tiene un máximo de 500 filas, así que los elementos fuera de ese límite no aparecerán. Los eventos se consultan por workspace y rango. El acceso remoto y RLS no se validaron en esta tarea. Las tareas sin `due_date` se consultan y organizan desde Tareas.
