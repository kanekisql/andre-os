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
