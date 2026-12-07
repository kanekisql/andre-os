# Registro de decisiones

## ADR-001 — Multi-tenant compartido con aislamiento lógico

**Contexto:** Una aplicación y una base atenderán a varios usuarios.  
**Decisión:** Separar sus datos mediante RLS.  
**Consecuencia:** PostgreSQL controla el acceso a cada fila.

## ADR-002 — `workspace_id` en cada tabla privada

**Contexto:** Se empieza con espacios personales y se prevén espacios compartidos.  
**Decisión:** Incluir `workspace_id` desde el inicio en cada tabla privada.  
**Consecuencia:** Compartir espacios después no exige rehacer el esquema.

## ADR-003 — Sin tabla `user_settings`

**Contexto:** Las preferencias iniciales son pocas.  
**Decisión:** Guardarlas en `profiles`.  
**Consecuencia:** Se separarán en otra tabla si el modelo crece.

## ADR-004 — Privilegios por columna además de RLS

**Contexto:** Las políticas de filas no bastan para impedir cambiar identificadores o propietarios.  
**Decisión:** Conceder escritura solo en las columnas editables.  
**Consecuencia:** El cliente no puede modificar campos protegidos aunque acceda a su fila.

## ADR-005 — Esquema `private` para `SECURITY DEFINER`

**Contexto:** El alta necesita crear datos que el usuario todavía no puede escribir.  
**Decisión:** Ubicar la función privilegiada en `private`, con `search_path` vacío y nombres calificados.  
**Consecuencia:** El esquema no se expone por la API y se revoca ejecución a los roles del cliente.

## ADR-006 — Borrado físico en `inbox_items`

**Contexto:** La bandeja no requiere conservar ideas eliminadas.  
**Decisión:** Permitir hard delete de ideas propias.  
**Consecuencia:** El borrado elimina la fila; el borrado lógico se reserva para casos justificados.

## ADR-007 — Variables cliente con prefijo `VITE_`

**Contexto:** Vite solo expone al navegador variables con ese prefijo.  
**Decisión:** Usar `VITE_` para la URL y la clave publicable de Supabase.  
**Consecuencia:** Las variables `NEXT_PUBLIC_*` creadas por la integración de Vercel no bastan.

## ADR-008 — Zod sí; React Hook Form no

**Contexto:** Hay tres o cuatro formularios sencillos.  
**Decisión:** Validar con Zod sin incorporar React Hook Form.  
**Consecuencia:** Se evita una dependencia que no se justifica por el tamaño actual.

## ADR-009 — Acceso a datos por funcionalidad

**Contexto:** Las consultas deben mantenerse separadas de la interfaz.  
**Decisión:** Organizar el acceso con `services/` y `hooks/` por funcionalidad; no poner SQL ni llamadas a Supabase en componentes.  
**Consecuencia:** Los componentes se ocupan de la interfaz y consumen esa capa.

## ADR-010 — Paginación keyset

**Contexto:** La bandeja puede crecer y ordena por creación.  
**Decisión:** Paginar por (`created_at`, `id`) en orden descendente.  
**Consecuencia:** El índice compuesto respalda el avance estable entre páginas.

## ADR-011 — Instantes y fechas de calendario

**Contexto:** Un instante y una fecha local representan conceptos distintos.  
**Decisión:** Usar `timestamptz` para instantes y `date` más `profiles.timezone` para fechas de calendario.  
**Consecuencia:** La aplicación interpreta cada fecha en la zona horaria del usuario.

## ADR-012 — Flujo Claude/Codex

**Contexto:** Arquitectura e implementación se revisan entre colaboradores.  
**Decisión:** Usar ramas `claude/<tema>` y `codex/<tema>`, una por tarea, evitar ediciones simultáneas de los mismos archivos e integrar mediante PR con revisión cruzada.  
**Consecuencia:** Nadie hace push ni despliega sin autorización del dueño.

## ADR-013 — Migraciones preparadas, no ejecutadas

**Contexto:** El dueño debe aprobar cambios de Supabase.  
**Decisión:** Preparar y revisar migraciones antes de aplicarlas; esperar aprobación explícita.  
**Consecuencia:** Los archivos SQL no cambian la base hasta que el dueño autorice su ejecución.

## ADR-014 — Conversión de idea a tarea conserva la entrada de Bandeja

**Estado:** Aprobada, aún no implementada.
**Contexto:** Una idea de la Bandeja puede convertirse en una tarea y debe conservar su origen sin crear duplicados.
**Decisión:** Mantener la entrada en Bandeja y marcarla como convertida. La unicidad de `tasks.source_inbox_item_id` deriva que una entrada solo origine una tarea.
**Consecuencia:** La idea conserva su historial y no se crean tareas duplicadas para la misma entrada.

## ADR-015 — Un día sin prioridades rompe la racha

**Estado:** Aprobada, aún no implementada.
**Contexto:** La racha diaria se calcula a partir del cumplimiento de las prioridades del día.
**Decisión:** Un día gris, sin prioridades, rompe la racha.
**Consecuencia:** Solo los días con prioridades y resultado exitoso mantienen la continuidad.

## ADR-016 — Evaluación semanal del nivel

**Estado:** Aprobada, aún no implementada.
**Contexto:** El nivel se calcula por semana y debe respetar el calendario de cada usuario.
**Decisión:** Evaluar de lunes a domingo en la zona horaria del usuario. Cinco o más días exitosos suben un nivel; entre cero y cuatro no lo suben.
**Consecuencia:** El cambio de nivel se decide al cerrar la semana local del usuario.

## ADR-017 — Mantener el registro público actual por ahora

**Contexto:** El registro público está activo según la configuración de Supabase confirmada por el propietario.
**Decisión:** Mantenerlo sin CAPTCHA, SMTP personalizado ni confirmación obligatoria de correo por ahora.
**Consecuencia:** Revisar esta decisión si cambian el volumen, el riesgo o los requisitos de acceso.

## ADR-018 — CSP inicialmente en Report-Only

**Contexto:** Es necesario observar recursos incompatibles antes de bloquearlos en producción.
**Decisión:** Publicar la CSP como `Content-Security-Policy-Report-Only`.
**Consecuencia:** Revisar consola en producción y previews, corregir violaciones legítimas y evaluar luego si pasa a modo aplicado.

## ADR-019 — No fijar `engines.node` en Fase 1

**Contexto:** El desarrollo local requiere Node 22.13 como mínimo por jsdom 29; Vitest 5 también admite Node 24 y 26+. Vercel se mantiene en Node 26.x según el ajuste del proyecto.

**Decisión:** No declarar `engines.node` en esta fase. Fijarlo más adelante queda como decisión futura.

**Consecuencia:** El entorno local debe usar Node 22.13 o posterior dentro de la rama 22, Node 24 o Node 26; Vercel conserva Node 26.x.

## ADR-020 — Bandeja, conteo y paginación de Fase 2

**Estado:** Aprobada para Fase 2; las verificaciones contra cuentas reales quedan pendientes.

**Contexto:** El Dashboard necesita una cifra coherente con la Bandeja y la lista puede crecer sin cargar todas las filas a la vez.

**Decisión:** Paginar por cursor en páginas de 20 y mostrar «Mostrando X de Y». «Pendientes» representa las ideas que siguen en la Bandeja durante Fase 2; en Fase 3/4 se redefinirá como tareas abiertas, con sus estados, y la cifra de Bandeja podrá mostrarse por separado. Una idea convertida se conserva y se marca a través de `tasks.source_inbox_item_id`, único por entrada; Fase 2 no requiere migración para habilitar conversión.

La política de lectura de `inbox_items` se revisará si se habilitan espacios compartidos, para confirmar que la membresía y el acceso por `workspace_id` expresen el modelo esperado.

El borrado es optimista: se retira la fila y se ajusta el conteo antes de recibir respuesta; si falla, se revierte y el error se comunica a nivel de lista. El componente `Button` comparte un indicador de foco visible para navegación por teclado.

**Consecuencia:** El cursor evita paginación por desplazamiento y la invalidación de consultas mantiene la vista sincronizada. Las cifras aún no implican comprobación en Supabase remoto ni en cuentas reales.
