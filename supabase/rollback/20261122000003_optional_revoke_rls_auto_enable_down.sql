-- Reversión de 20261122000003. Restaura el ACL original consultado en el proyecto.
-- NO se ejecuta automáticamente: revisar y ejecutar a mano solo si hace falta.
grant execute on function public.rls_auto_enable() to public, anon, authenticated;
