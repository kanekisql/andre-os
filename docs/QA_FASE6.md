# QA manual — Fase 6

## F6-T2: pantalla de Objetivos

Ejecutar en un entorno local con un workspace de prueba y las tablas disponibles. No aplicar migraciones como parte de este checklist. Si las tablas de objetivos no están instaladas, verificar el estado de disponibilidad y dejar las comprobaciones dependientes de datos para un entorno local autorizado.

- [ ] Abrir `/objetivos`; verificar cabecera, acción «Nuevo objetivo», filtros y lista.
- [ ] Verificar carga inicial, skeleton, error recuperable y respuesta cuando no están disponibles las tablas.
- [ ] Crear un objetivo con categoría, fechas y descripción; verificar que aparece en Activos.
- [ ] Probar título vacío, 201 caracteres, fecha objetivo anterior al inicio y fecha irreal; verificar mensaje, foco y que no se guarda.
- [ ] Editar un objetivo existente y confirmar la precarga y persistencia de los cambios.
- [ ] Probar estados Activos, Completados, Archivados y Todos; verificar que la URL refleja `?estado=` y que una URL inválida vuelve a Activos.
- [ ] Filtrar por categoría y verificar el estado vacío cuando no hay coincidencias.
- [ ] Verificar progreso basado en hitos; sin hitos, verificar el progreso basado en tareas vinculadas; sin ambos, verificar 0 % y el texto correspondiente.
- [ ] Verificar recordatorio textual de vencimiento próximo y vencido; no debe mostrarse `no_progress` en la tarjeta.
- [ ] Completar un objetivo mediante confirmación manual; archivar y reabrir desde sus filtros correspondientes.
- [ ] Cancelar la eliminación y cerrar su confirmación con Escape; luego confirmar y verificar que los hitos se eliminan y las tareas permanecen desvinculadas.
- [ ] Navegar tabs con flechas izquierda/derecha y comprobar foco visible, `aria-selected` y anuncio de resultados/acciones.
- [ ] Confirmar que las operaciones y los datos se limitan al workspace activo.

Los errores de servicio y el rollback se cubren automatizadamente con servicios mockeados; esta lista cubre la inspección manual de interacción y presentación.

## F6-T3: hitos y tareas vinculadas

- [ ] Expandir «Ver detalle» y comprobar `aria-expanded`, `aria-controls` y cierre/expansión del panel inline.
- [ ] Añadir hitos con y sin fecha; probar título vacío y 201 caracteres, doble envío y error del servicio.
- [ ] Marcar y desmarcar un hito; comprobar progreso inmediato y recuperación visual si falla el guardado.
- [ ] Editar título y fecha; guardar con Enter y cancelar con Escape.
- [ ] Eliminar un hito: cancelar, cerrar con Escape y confirmar; comprobar error y rollback si el servicio falla.
- [ ] Reordenar hitos con Subir/Bajar; verificar el orden tras recargar el detalle y que las posiciones intermedias se conservan.
- [ ] Verificar el badge «Vencido» solo en hitos pendientes con fecha anterior a hoy.
- [ ] Confirmar que el progreso usa hitos cuando existen y tareas vinculadas cuando no existen hitos; revisar el texto explicativo de la fuente.
- [ ] Revisar tareas vinculadas: título, estado, fecha límite, badge vencida, completar/reabrir y desvincular.
- [ ] Buscar y vincular una tarea abierta sin objetivo; comprobar que el selector muestra como máximo ocho coincidencias y que Escape lo cierra.
- [ ] Vincular una tarea abierta desde otro objetivo; comprobar el aviso «Se moverá desde…» antes de confirmar.
- [ ] Crear una tarea desde el detalle; comprobar estado Pendiente, vínculo al objetivo y aparición inmediata en Tareas/Kanban.
- [ ] Completar y reabrir una tarea desde el detalle; confirmar que Tareas/Kanban y el porcentaje del objetivo se actualizan sin recargar.
- [ ] En objetivo completado o archivado, comprobar el aviso de solo lectura y que no se ofrecen controles de edición.
- [ ] Verificar carga, error con reintento, tabla no disponible y vacío de cada sección por separado.
- [ ] Confirmar aislamiento de tareas e hitos por workspace.
