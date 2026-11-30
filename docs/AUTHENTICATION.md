# Autenticación

Supabase Auth usa correo y contraseña con flujo PKCE. `supabase-js` persiste la sesión y el cliente procesa automáticamente el código de callback mediante `detectSessionInUrl`. La ruta pública `/auth/callback` valida enlaces OTP y espera la sesión; elimina parámetros sensibles de la URL tras procesarlos.

## Rutas

- `/login`: iniciar sesión, crear cuenta pública y solicitar recuperación.
- `/registro`: habilitada por defecto; `VITE_ALLOW_PUBLIC_SIGNUP=false` la oculta.
- `/recuperar`: solicita un enlace sin revelar si existe el correo.
- `/auth/callback`: confirma correo o procesa recuperación.
- `/restablecer`: define una contraseña nueva tras recuperación.

El evento `PASSWORD_RECOVERY` lleva a `/restablecer`. Los enlaces expirados muestran un mensaje seguro y permiten solicitar otro.

## Configuración del dueño

En Supabase, Authentication > URL Configuration debe incluir la URL de producción, `http://localhost:5173/**` y los previews autorizados. El SMTP integrado tiene límites de envío; configurar SMTP propio si el uso crece.

## Perfil

Al registrarse, el trigger crea `profiles` y un espacio personal. La app usa `profiles.default_workspace_id` al crear datos.

## Errores

Se muestran mensajes en español para credenciales inválidas, correo sin confirmar, errores de enlace, límites de envío y red. En registro y recuperación se evita revelar si un correo ya tiene cuenta.
