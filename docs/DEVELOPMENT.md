# Desarrollo

## Requisitos e instalación

- Node.js 22 y npm.
- Copia `.env.example` a `.env.local` y configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con valores públicos del proyecto.
- `VITE_ALLOW_PUBLIC_SIGNUP` es opcional y por defecto se considera `false`; usa `true` solo si se permite el registro público.
- Instala dependencias con `npm install` y ejecuta `npm run dev`.

En Windows usa `npm.cmd` si la política de PowerShell bloquea `npm.ps1`.

## Scripts

| Comando | Uso |
|---|---|
| `npm run dev` | Servidor local Vite |
| `npm run typecheck` | Comprobación estricta de TypeScript |
| `npm test` | Pruebas Vitest en jsdom |
| `npm run build` | Typecheck y build de producción |
| `npm run preview` | Vista local del build |

Los scripts Vite usan `--configLoader runner`: el empaquetado estándar de configuración con esbuild no puede recorrer directorios por encima del workspace en el sandbox restringido de Codex.

## Supabase y seguridad

No ejecutes migraciones ni cambies Supabase sin aprobación explícita de Andre. La base de datos y RLS deben quedar aplicadas antes de esperar persistencia real. Después de aprobación y aplicación de migraciones, genera los tipos actualizados con `supabase gen types typescript`. Para comprobar aislamiento después de aplicar las migraciones y antes de integrar cambios de políticas, ejecuta desde la raíz `supabase test db` (incluye `supabase/tests/rls_isolation.sql`); requiere la base local preparada y autorización del dueño. Nunca pongas `service_role` ni secretos en variables `VITE_*`.

## Convenciones

- UI en español; identificadores y columnas en inglés `snake_case`.
- Mantén código de dominio en `src/features/<módulo>/` y consultas SQL/PostgREST solo en `services/`.
- Valida formularios con Zod, mapea errores a mensajes seguros y ofrece estados de carga, error y vacío.
- Usa imports de tipo explícitos (`import type`) y los tokens Tailwind existentes.
- No uses datos simulados presentados como reales ni LocalStorage para persistencia.

## Añadir un módulo

1. Define tipos y esquemas de entrada/salida.
2. Implementa el servicio en `src/features/<módulo>/services/` y limita allí el acceso a Supabase.
3. Añade hooks TanStack Query con claves de caché estables y estados de carga/error.
4. Crea componentes y página con estados vacíos honestos y formularios accesibles.
5. Registra la ruta con carga diferida y conserva una página placeholder hasta que la función esté disponible.
6. Añade pruebas de validación, servicio y flujo UI; documenta cambios de arquitectura.
7. Ejecuta typecheck, pruebas y build antes de solicitar revisión.

## Coordinación Claude/Codex

- Ramas de trabajo: `claude/<tema>` y `codex/<tema>`, una rama por tarea.
- No editen simultáneamente los mismos archivos; integren por PR con revisión cruzada.
- No hacer push ni desplegar sin autorización del dueño.
- El sandbox de Codex no puede escribir en `.git`; el dueño crea ramas/commits o Claude indica los comandos adecuados.
