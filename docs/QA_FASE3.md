# QA de Fase 3: tareas y tablero Kanban

## Alcance y entrega

Fase 3 incorpora una capa de datos y validación para tareas, un tablero Kanban de tres columnas, fechas límite y detección de atraso según la zona horaria, conversión explícita de ideas de Bandeja en tareas, y movimiento/reordenamiento con persistencia optimista. La idea convertida permanece en Bandeja; el vínculo se muestra desde ambas vistas y la unicidad de `source_inbox_item_id` impide duplicarla.

El alcance implementado localmente incluye crear, editar, mover y eliminar tareas; completar y reabrir tareas; estados accesibles de carga y error; selector de columna como alternativa táctil/teclado al arrastre; anuncios `aria-live`; e integración con el conteo independiente de ideas. La migración de tareas está preparada, pero no aplicada. Ninguna prueba de esta fase demuestra políticas RLS en Supabase remoto.

## Matriz de requisito a prueba automatizada

Los nombres siguientes se copiaron de los `it(...)` existentes. Los servicios están simulados o usan clientes locales; no equivalen a una prueba con Supabase remoto.

| Requisito | Prueba real |
| --- | --- |
| Validar título, descripción, fechas e IDs | `src/features/tasks/schemas/taskSchemas.test.ts` — «acepta límites de título y descripción y rechaza excedentes»; «acepta fechas de calendario reales y rechaza formatos o días imposibles»; «valida IDs, estados, prioridades y posición finita» |
| Consultar tareas por espacio, crear/editar/mover/borrar con columnas permitidas | `src/features/tasks/services/taskService.test.ts` — «lista con columnas explícitas, espacio, orden y límite»; «inserta solo columnas concedidas y calcula position con consulta de columna»; «actualiza solo title, description, priority y due_date»; «mueve solo status y position»; «falla delete si RLS devuelve cero filas» |
| Crear y editar desde el tablero | `src/features/tasks/components/TaskBoard.test.tsx` — «crea una tarea que aparece en Pendientes»; «edita y persiste una tarea» |
| Mover y ordenar dentro/entre columnas, contadores y errores | `src/features/tasks/components/TaskBoard.test.tsx` — «mueve entre columnas, añade al final y actualiza los contadores»; «arrastra una tarea al final de otra columna y anuncia el movimiento»; «arrastra entre dos tarjetas y calcula una posición intermedia»; «reordena dentro de la misma columna»; «revierte un movimiento fallido, muestra el error y permite cerrarlo» |
| Completar y reabrir | `src/features/tasks/components/TaskBoard.test.tsx` — «completa optimistamente, ajusta contadores y registra completed_at»; `src/features/tasks/hooks/taskMutations.test.tsx` — «limpia completed_at al salir de done y conserva mutateAsync rechazado» |
| Fecha límite y atraso | `src/features/tasks/lib/taskDates.test.ts` — «marca como atrasada una tarea abierta con vencimiento anterior a hoy»; «no marca tareas completadas, sin fecha o que vencen hoy o después»; `src/features/tasks/components/TaskCard.test.tsx` — «omite descripción vacía y muestra etiqueta de fecha límite» |
| Selector accesible, confirmación de borrado y vínculo a Bandeja | `src/features/tasks/components/TaskCard.test.tsx` — «mueve a otra columna»; «requiere confirmación, enfoca Cancelar y permite cancelar con botón o Escape»; «enlaza con la Bandeja solo si la tarea conserva su idea de origen» |
| Conversión, conteo independiente, vínculo derivado y recuperación de duplicado | `src/features/inbox/components/InboxList.test.tsx` — «convierte una vez, mantiene el conteo de ideas y refleja el vínculo en Bandeja y Tareas»; «actualiza la columna derivada de caché y conserva la tarea al borrar la idea»; `src/features/tasks/services/taskService.test.ts` — «rechaza create duplicado de idea con error de dominio» |
| Flujo conjunto de conversión, arrastre, cierre, eliminación, aislamiento de caché y edición concurrente | `src/features/tasks/Phase3Flow.test.tsx` — «convierte una idea y la muestra en Bandeja y Pendientes con su vínculo»; «arrastra una tarea a En proceso y sincroniza la insignia de la idea»; «completa, actualiza contadores y reabre la tarea limpiando completed_at»; «elimina con confirmación y permite convertir de nuevo la idea»; «aísla workspaces y vuelve a consultar al limpiar la caché»; «revierte un movimiento fallido y presenta alerta cerrable del tablero»; «recupera el vínculo tras un duplicado 23505 al refrescar la idea»; «conserva el texto de edición mientras otra tarea cambia de columna» |

## Checklist manual con dos cuentas reales

Ejecutar solo después de la autorización, de aplicar la migración en el entorno previsto y de comprobar seguridad y privilegios. Usar dos cuentas independientes, A y B, con espacios separados.

- [ ] Crear tareas distintas en A y B; confirmar que A ve solo sus tareas y B ve solo las suyas.
- [ ] En cada cuenta, crear, editar y eliminar tareas; cerrar sesión, volver a abrirla y comprobar que creación, edición y borrado persisten.
- [ ] Convertir una idea y comprobar que la tarea persiste, la idea sigue en Bandeja y queda marcada como convertida.
- [ ] Abrir la misma Bandeja en dos pestañas; intentar convertir la misma idea en ambas. Debe existir una sola tarea y la segunda pestaña debe recibir el mensaje de duplicado y reflejar el vínculo al refrescar.
- [ ] Arrastrar tareas entre columnas y reordenarlas dentro de una columna; recargar y confirmar que estado y orden persisten.
- [ ] Completar una tarea y comprobar que `completed_at` se fija; reabrirla y comprobar que el valor se limpia.
- [ ] Configurar una fecha límite y verificar la fecha y el estado «Atrasada» en la zona horaria del perfil. Confirmar que una tarea completada no aparece atrasada.
- [ ] En un dispositivo móvil, cambiar de columna con «Mover tarea a» y confirmar que el flujo no depende del arrastre.
- [ ] Eliminar una idea ya convertida; confirmar que la tarea persiste y que desaparece el vínculo con Bandeja.
- [ ] Eliminar la tarea vinculada; volver a Bandeja y confirmar que la idea puede convertirse de nuevo.

**Estado:** pendiente. No se han utilizado cuentas reales ni se ha probado RLS en remoto.

## Habilitar datos reales

Estos son los pasos pendientes; no se ejecutaron como parte del cierre documental.

1. Obtener autorización explícita del propietario para modificar Supabase.
2. Aplicar únicamente `supabase/migrations/20261206000001_tasks.sql` mediante MCP `apply_migration`, con el nombre y el SQL completo. No usar `supabase db push`: los timestamps remotos existentes difieren de los archivos locales.
3. Ejecutar los Security Advisor y Performance Advisor; revisar y resolver los hallazgos nuevos.
4. Con consultas de solo lectura, comprobar las cuatro políticas, grants a nivel de tabla/columna y que RLS esté habilitado y forzado (`relrowsecurity` y `relforcerowsecurity`). Confirmar también que `anon` no tenga privilegios.
5. Regenerar tipos mediante `generate_typescript_types` y sustituir en `src/types/database.ts` los tipos de `tasks` escritos a mano por los generados.
6. Ejecutar `supabase/tests/tasks_rls_manual.sql` únicamente en una base de prueba descartable, nunca en producción.
7. Completar el checklist manual de dos cuentas de este documento y registrar resultados antes de considerar habilitados los datos reales.

## Impacto de la migración

La migración crea `public.tasks`, tres índices —workspace/estado/posición, vencimientos abiertos y unicidad parcial del vínculo de Bandeja—, dos triggers y la función de trigger `private.set_task_completed_at()`, y cuatro políticas RLS (SELECT, INSERT, UPDATE y DELETE). RLS se habilita y fuerza. Los miembros pueden leer tareas del espacio; solo el autor puede insertarlas, actualizarlas o borrarlas. Al completar se fija `completed_at`; al reabrir se limpia. La clave foránea de la idea usa `ON DELETE SET NULL` y la del espacio elimina tareas en cascada.

No modifica datos existentes ni altera `inbox_items`. El riesgo se considera bajo porque añade una tabla nueva y sus políticas, sin cambiar tablas existentes. La reversa es un `DROP TABLE public.tasks` manual y destructivo, comentado en el archivo SQL; requiere autorización y respaldo previo. La función privada de trigger también debe considerarse al revisar la reversa.

## Riesgos y limitaciones

- El listado de tareas se limita a 500 filas y no tiene paginación. Una idea vinculada a una tarea fuera de ese conjunto puede no mostrarse como convertida hasta que la consulta la incluya.
- HTML5 Drag and Drop no ofrece una interacción táctil fiable; en móvil se debe usar «Mover tarea a».
- Un rebalanceo de posiciones requiere varias escrituras secuenciales y no es atómico; una falla posterior no revierte escrituras que ya se confirmaron.
- En espacios compartidos la lectura es por membresía, mientras que escritura y borrado son solo para el autor.
- La marca de conversión en Bandeja depende de las tareas cargadas en la caché/lista; la unicidad de la base sigue siendo la protección final contra duplicados.
- El borrado de tareas es optimista y se revierte si falla el servicio.
- RLS y grants no se han probado en Supabase remoto. El guion manual de RLS aún debe ejecutarse solo en una base de prueba.
- CSP sigue en modo Report-Only y la sesión de Supabase se conserva en `localStorage`; ambos temas requieren revisión de seguridad aparte.
- `Phase3Flow.test.tsx` no monta el `AuthProvider` real: prueba aislamiento con claves de caché por workspace y una limpieza de `QueryClient` que fuerza una nueva consulta.
