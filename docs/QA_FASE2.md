# QA de Fase 2

## Checklist manual con dos cuentas reales

Realizar después de desplegar una versión autorizada y con dos cuentas independientes.

- [ ] En la cuenta A, crear 3 ideas. En la cuenta B, crear 5 ideas.
- [ ] Verificar que A solo ve sus 3 ideas y B solo ve sus 5 ideas.
- [ ] Cerrar sesión y volver a abrirla en ambas cuentas; comprobar que cada bandeja conserva sus datos.
- [ ] Editar una idea y borrarla con confirmación en cada cuenta; volver a abrir la sesión y confirmar que edición y borrado persisten.
- [ ] Confirmar en cada cuenta que el conteo de Pendientes del Dashboard coincide con el total de la Bandeja.
- [ ] Probar dictado en un navegador compatible y verificar que el texto reconocido se puede guardar.
- [ ] Repetir captura, lectura, edición y borrado en una pantalla móvil; revisar controles, foco y paginación.

**Estado:** pendiente; esta fase no se conectó a Supabase remoto ni se realizaron pruebas con cuentas reales.

## Tarjetas aún sin datos

Completadas, Atrasadas y Racha permanecen en «—». En Fase 3/4 deberán conectarse a consultas de tareas y su estado/fecha de vencimiento, más el cálculo de racha según prioridades diarias y zona horaria. No deben derivarse de ideas de la Bandeja.

## Riesgos abiertos

- CSP está en modo Report-Only; registra violaciones, pero aún no bloquea XSS.
- La sesión de Supabase se conserva en `localStorage`; revisar el modelo de almacenamiento y mitigaciones en una fase de seguridad.
- ESLint 9 muestra un aviso de compatibilidad/configuración pendiente.
- Hay 9 avisos `react-hooks` preexistentes en código de autenticación; no son errores y requieren revisión posterior.
- La política de lectura de `inbox_items` debe revisarse si se habilitan espacios compartidos.

## Cobertura automatizada de Fase 2

Vitest y Testing Library ejercitan la autenticación con Supabase simulado, la captura, la lista paginada, edición, borrado con confirmación y sincronización del conteo mediante servicios en memoria/mockeados. Estas pruebas no sustituyen el checklist con cuentas reales ni demuestran el aislamiento de RLS en remoto.
