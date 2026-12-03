# Desarrollo

## Requisitos e instalación

- Node.js 22.13 o posterior dentro de la rama 22, o Node 24 o 26, y npm. Node 22.13 es el mínimo local por jsdom 29; Vitest 5 admite Node 22.12 o posterior dentro de 22, Node 24 y Node 26 o posterior.
- Copia `.env.example` a `.env.local` y configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con valores públicos del proyecto.
- `VITE_ALLOW_PUBLIC_SIGNUP` solo oculta la ruta y el enlace de registro si su valor es exactamente `false`; no cambia la configuración de Auth en Supabase.
- Instala dependencias con `npm ci` y ejecuta `npm run dev`.

En Windows usa `npm.cmd` si la política de PowerShell bloquea `npm.ps1`.

## Scripts

| Comando | Uso |
|---|---|
| `npm run dev` | Servidor local Vite |
| `npm run typecheck` | Comprobación estricta de TypeScript |
| `npm test` | Pruebas Vitest en jsdom |
| `npm run lint` | ESLint con configuración plana |
| `npm run build` | Typecheck y build de producción |
| `npm run preview` | Vista local del build |

Por decisión del propietario, `package.json` no declara `engines.node`. Vercel se mantiene en Node 26.x según el ajuste del proyecto.

Los scripts Vite usan `--configLoader runner`: el empaquetado estándar de configuración con esbuild puede intentar recorrer directorios por encima del workspace en algunos entornos de Codex.

## Supabase y seguridad

No ejecutes migraciones ni cambies Supabase sin aprobación explícita de Andre. Nunca pongas `service_role` ni secretos en variables `VITE_*`. La persistencia de los datos requiere tablas y políticas RLS aplicadas en Supabase.

## Convenciones

- UI y documentación en español; identificadores y columnas en inglés `snake_case`.
- Mantén código de dominio en `src/features/<módulo>/` y consultas SQL/PostgREST solo en `services/`.
- Valida formularios con Zod, mapea errores a mensajes seguros y ofrece estados de carga, error y vacío.
- Usa imports de tipo explícitos (`import type`) y los tokens Tailwind existentes.
- No uses datos simulados presentados como reales ni LocalStorage como base de datos. `localStorage` se usa únicamente para persistir la sesión de Supabase.

## Añadir un módulo

1. Define tipos y esquemas de entrada/salida.
2. Implementa el servicio en `src/features/<módulo>/services/` y limita allí el acceso a Supabase.
3. Añade hooks TanStack Query con claves de caché estables y estados de carga/error.
4. Crea componentes y página con estados vacíos honestos y formularios accesibles.
5. Registra la ruta con carga diferida y conserva una página placeholder hasta que la función esté disponible.
6. Añade pruebas de validación, servicio y flujo UI; documenta cambios de arquitectura.
7. Ejecuta `npm run typecheck`, `npm test`, `npm run lint` y `npm run build` antes de solicitar revisión.
