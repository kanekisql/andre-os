# ANDRE OS

Mi centro de control personal: tareas, objetivos, hábitos, finanzas y progreso, en una sola aplicación.

> Capturar todo, priorizar poco y ejecutar todos los días.

## Stack
React · Vite · TypeScript · Tailwind CSS v4 · React Router · Lucide · TanStack Query · Supabase (Postgres + Auth + RLS) · Vercel

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # completa con la URL y la clave publicable de Supabase
npm run dev
```

Scripts: `npm run dev`, `npm run typecheck`, `npm test`, `npm run build`, `npm run preview`.

## Documentación
- [Arquitectura y fases](docs/ARCHITECTURE.md)
- [Reglas para agentes y flujo de ramas](AGENTS.md)

## Estado
Autenticación y Bandeja de entrada están implementadas en código. La conexión requiere variables de entorno y las migraciones de Supabase aprobadas y aplicadas; hasta entonces se muestra un error recuperable sin datos simulados. El Dashboard y los demás módulos siguen como placeholders honestos.
