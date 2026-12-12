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
