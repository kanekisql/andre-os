# Autenticación

Supabase Auth usa correo y contraseña con flujo PKCE. `supabase-js` persiste la sesión en `localStorage` del navegador y procesa el callback mediante `detectSessionInUrl`. La ruta pública `/auth/callback` valida enlaces OTP y limpia de la URL los parámetros sensibles una vez procesados.

## Registro y rutas

- El registro público está activo, según el propietario; ese estado de Supabase no se puede verificar desde el repositorio.
- Por decisión del propietario, no se exige confirmación de correo y no se configuraron CAPTCHA ni SMTP personalizado por ahora. Este estado también corresponde a la configuración remota de Supabase y no es verificable desde el repositorio.
- `/registro` está habilitada por defecto. `VITE_ALLOW_PUBLIC_SIGNUP="false"` solo oculta la ruta y el enlace en la interfaz; no desactiva `signUp` ni el registro en Supabase.
- `/login` inicia sesión y ofrece el acceso al registro y la recuperación.
- `/recuperar` solicita un enlace sin revelar si existe la cuenta.
- `/auth/callback` procesa enlaces de autenticación y recuperación.
- `/restablecer` permite definir una contraseña tras la recuperación.

`VITE_ALLOW_PUBLIC_SIGNUP` solo oculta la ruta/enlace cuando su valor es exactamente `false` (sin distinguir mayúsculas). Cualquier otro valor, incluido uno vacío o ausente, deja visible el registro.

## Sesión y caché

La sesión persiste en `localStorage` porque el cliente de Supabase corre en el navegador y necesita el JWT para enviar solicitudes autenticadas y renovar la sesión. Por ello el JWT es visible para el usuario del navegador en el almacenamiento local y en las herramientas de desarrollo; no debe tratarse como un secreto de servidor ni sustituir RLS. La clave `service_role` nunca debe exponerse en el cliente.

Al cerrar sesión o cambiar de usuario, ANDRE OS limpia la caché de consultas para evitar conservar datos del usuario anterior en la interfaz.

## Perfil y enlaces

Al registrarse, el trigger de la base crea `profiles` y un espacio personal. La aplicación usa `profiles.default_workspace_id` al crear datos. El evento `PASSWORD_RECOVERY` lleva a `/restablecer`; los enlaces expirados muestran un mensaje seguro y permiten solicitar otro.

## Configuración del propietario

En Supabase, Authentication > URL Configuration debe incluir la URL de producción, `http://localhost:5173/**` y los previews autorizados. El SMTP integrado tiene límites de envío; la decisión actual es mantener el registro sin SMTP personalizado ni CAPTCHA.