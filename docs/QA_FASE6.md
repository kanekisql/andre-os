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

## F6-T4: objetivos activos en Dashboard

- [ ] En Dashboard, revisar que solo aparezcan objetivos activos y en orden: vencidos, próximos por fecha, otros por fecha y creación; mostrar hasta tres y el enlace "Ver todos (N)" cuando corresponda.
- [ ] Confirmar enlaces de título y creación hacia /objetivos, estado vacío, categoría, barras accesibles y conteo por hitos/tareas.
- [ ] Comprobar recordatorios textuales para vencido, hoy, mañana y próximos siete días; sin toast, modal ni notificación del navegador; el contador anuncia "N con aviso" discretamente.
- [ ] Confirmar "Sin avance" solo con 0 %, sin recordatorio por fecha y desde el séptimo día de inicio; a los seis días y sin fecha de inicio no se muestra.
- [ ] Completar una tarea vinculada desde Prioridades diarias o un hito desde Objetivos y comprobar que el porcentaje se actualiza sin recargar.
- [ ] Forzar fallo de hitos o tareas y comprobar "Progreso parcial" con reintento; tabla de objetivos no disponible debe mostrar el mensaje de disponibilidad sin romper el Dashboard.
- [ ] Confirmar que objetivos completados/archivados no aparecen y que NextActionCard conserva su snapshot.


## Cierre F6-T5/T6

Estado local: implementado y cubierto por pruebas automatizadas. No se aplicaron migraciones ni se consulto Supabase remoto. Las cifras de typecheck, suites seriales, lint y build se registraran al completar la verificacion final.

### Checklist manual pendiente en entorno autorizado

- [ ] Con dos cuentas del mismo workspace, validar lectura de goals, milestones y tasks.goal_id segun membresia y escritura solo por autor.
- [ ] Validar en dos workspaces que goals, hitos y tareas vinculadas no se mezclen.
- [ ] Tras aplicar las migraciones locales en orden, comprobar FK tasks.goal_id, desvinculacion al borrar objetivo, RLS/policies/grants y error de tablas ausentes.
- [ ] Comprobar selector de objetivo, badge de tarea, filtros URL, orden y arrastre deshabilitado con filtro.

### Hallazgos

El progreso se deriva de los hitos si existen; al borrar todos, pasa a tareas vinculadas. Completar un objetivo continua siendo manual. El filtro por objetivo mantiene posiciones intactas y bloquea el arrastre mientras esta activo.


### Verificacion ejecutada en 2026-12-21

- typecheck: correcto (tsc --noEmit).
- Suite completa serial: primera corrida 56 archivos y 409 pruebas aprobadas (397.01 s). Segunda corrida 56 archivos y 409 pruebas aprobadas (385.77 s).
- lint: 0 errores y exactamente 9 avisos, todos preexistentes en Auth.
- build: correcto, 2460 modulos; dos avisos Rollup por anotaciones PURE en Zod.
- git diff --check: correcto. Revision UTF-8 por round-trip: 14 archivos validos, sin patrones comunes de mojibake.

## Riesgos y pendientes de Fase 6

- La consulta de tareas tiene un límite de 500 filas; el progreso solo refleja los datos cargados. La ventana de consulta/seguimiento es de 180 días.
- El reordenamiento de hitos realiza escrituras secuenciales y no es atómico.
- Una tarea puede vincularse a un solo objetivo.
- Completar un objetivo es una acción manual, incluso cuando el progreso llega al 100 %.
- Los tipos TypeScript están escritos a mano; verificar que sigan alineados con el esquema al aplicar migraciones.
- La revisión responsive de esta fase fue estática; queda pendiente comprobación visual en dispositivos y navegador.
- RLS no se ha verificado en remoto y las migraciones siguen sin aplicar remotamente.
- Quedan cuatro migraciones pendientes, en este orden: tasks -> daily_priorities -> calendar_events -> goals.
