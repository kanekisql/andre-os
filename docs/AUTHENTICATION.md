# Autenticación

## Arquitectura

Supabase Auth usa correo y contraseña. `supabase-js` persiste la sesión con el almacenamiento estándar de la librería (solo tokens de sesión, no datos de negocio) y la recupera al recargar. Hay un `AuthProvider` único y `ProtectedRoute` para rutas privadas; la autorización real corresponde a RLS.

## Rutas y eventos

- `/login`: iniciar sesión.
- `/registro`: disponible solo si `VITE_ALLOW_PUBLIC_SIGNUP=true`; por defecto está desactivado.
- `/recuperar`: solicitar recuperación sin revelar si existe el correo.
- `/restablecer`: cambiar contraseña; también sirve para fijarla tras una invitación.
- Las rutas privadas viven bajo `AppShell`.

El evento `PASSWORD_RECOVERY` lleva a `/restablecer`.

## Registro por invitación

En la fase inicial, desactivar **Allow new users to sign up** en Supabase Dashboard e invitar desde **Authentication > Users > Invite user**. Para abrir el registro público, activar esa opción en Supabase y configurar `VITE_ALLOW_PUBLIC_SIGNUP=true`; no requiere cambios de esquema.

## Configuración pendiente del dueño

En Supabase, **Authentication > URL Configuration**: establecer Site URL con la URL de producción y Redirect URLs para `http://localhost:5173/**`, `https://andre-os-bay.vercel.app/**` y el comodín de previews de Vercel del equipo. El SMTP integrado de Supabase tiene un límite muy bajo de correos por hora; basta para invitar a 1–2 personas. Si el uso crece, configurar SMTP propio.

## Perfil

Al registrarse, el trigger crea `profiles` y un espacio personal. La app lee `profiles.default_workspace_id` y lo usa como `workspace_id` al crear datos.

## Errores

Mostrar en español los errores de credenciales inválidas, correo sin confirmar, límite de tasa y red caída. En recuperación de contraseña, nunca revelar si una dirección existe.
