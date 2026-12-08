# Chorus: autenticación real con osap-auth

## Contrato comprobado

La lectura del código actual de AI_GAMEPC2 y AI_osap-auth confirma:

- La cuenta y las contraseñas pertenecen exclusivamente a osap-auth.
- POST /auth/login acepta email y password y devuelve access_token, refresh_token, user_id, roles y email_verified.
- POST /auth/refresh acepta refresh_token y rota la sesión.
- GET /auth/me exige un access token válido y lo verifica con el emisor y la audiencia predeterminados de osap-auth (aud=osap-api).
- Los access tokens son JWT RS256; contienen iss, sub, aud, exp, iat, jti y token_use=user.
- JWKS está publicado en /auth/.well-known/jwks.json.
- GET /auth/me devuelve el perfil y el estado de onboarding; POST /auth/onboarding registra nickname y aceptación de las versiones legales.
- El frontend OSAP actual dispone además de un flujo OIDC PKCE mediado por osap-api. Su callback está configurado para la SPA OSAP, no para Chorus.

## Decisión de Chorus

Chorus no acepta ni interpreta localmente un JWT de osap-api. Lo utiliza como credencial únicamente para consultar el endpoint de su audiencia prevista: osap-auth /auth/me. Es osap-auth quien valida firma, emisor, audiencia, expiración, estado de cuenta y devuelve el user_id autoritativo.

1. El navegador envía email y contraseña únicamente al endpoint HTTPS de Chorus.
2. Chorus reenvía la petición a osap-auth /auth/login sin cambiar la audiencia predeterminada.
3. El access token se devuelve al cliente para las peticiones Bearer; el refresh token se guarda en cookie HttpOnly, Secure, SameSite=Lax, limitada a /api/v1/auth.
4. En cada operación protegida, Chorus reenvía el Bearer a osap-auth /auth/me. La propiedad de los datos se deriva del user_id devuelto por ese servicio, nunca de un campo del navegador. Cuando necesita consultar o descargar una representación, Chorus también reenvía ese Bearer a la API OSAP, su audiencia prevista, para que OSAP pueda aplicar sus cuotas y registrar la descarga con la identidad correcta.
5. Si el perfil indica onboarding.required=true, Chorus devuelve 403 ONBOARDING_REQUIRED. La API ofrece endpoints para consultar el perfil/avisos legales y completar el onboarding.
6. Refresh se realiza desde el backend y rota la cookie. Logout revoca la sesión actual en osap-auth.

Este diseño evita reutilizar localmente un token cuya audiencia no es Chorus y no requiere modificar osap-auth. La contrapartida es una consulta de identidad a osap-auth por petición protegida; se podrá introducir una introspección firmada o un cliente OIDC propio cuando el contrato de Auth admita una audiencia por RP.

## Login social, OIDC PKCE y clientes nativos

Chorus actúa como relying party (RP) OIDC PKCE propio frente a `osap-auth` (`GET /api/v1/auth/oidc/start` y `GET /api/v1/auth/oidc/callback`, con `web/auth-callback.html`), ofreciendo acceso con correo/contraseña, Google, GitHub y alta de cuenta mediante la pantalla de `osap-auth`:

- El flujo OIDC genera `state`, `nonce` y `PKCE S256` (almacenados temporalmente en `oidc_states`), canjea el `code` en el servidor usando `oidc_client_secret`, valida la sesión contra `GET /auth/me` y establece cookies HttpOnly propias de Chorus (`chorus_refresh`, `chorus_access`) más la marca `chorus_oidc=1`.
- También existen endpoints de autenticación nativa sin cookies para Chorus móvil (`/api/v1/auth/native/login`, `/refresh`, `/logout` y sus alias `/login/native`, `/refresh/native`, `/logout/native`; ver [mobile-backend-contract.md](mobile-backend-contract.md)).
- Al consultar `GET /api/v1/auth/me` (y al cargar agenda, espacios o directorio), Chorus sincroniza automáticamente las entidades aprobadas que devuelve `osap-auth` (`memberships`) con los grupos activos de Chorus (por `entity_id` o, si el grupo conserva un identificador local heredado, por nombre normalizado único), preservando las membresías originales en `osap_memberships`.
- Los endpoints `PATCH /api/v1/auth/me`, `PATCH/DELETE /api/v1/auth/me/avatar` y `GET /api/v1/auth/users/{user_id}/avatar` actúan como proxy autenticado hacia `osap-auth`.

## Identidad de servicio (M2M)

Además del token del usuario, Chorus usa un **service token** propio para
resolver nombres públicos de usuarios (`GET /auth/m2m/users`) al listar o dar de
alta miembros. Se obtiene con `client_credentials` (`aud=osap-auth`,
`scope=auth:read_public_names`) y se cachea en memoria hasta su caducidad
(margen de 30 s), renovándose antes de expirar y sin solicitudes concurrentes
duplicadas.

Separación estricta:

- El token del **usuario** autentica y autoriza la operación sobre el grupo.
- El service token **sólo** resuelve identidades públicas; no concede permisos
  administrativos ni sustituye al usuario.
- Si falta la configuración M2M o Auth no responde, la operación falla con
  `503` (no hay consulta anónima).

Variables: `CHORUS_AUTH_M2M_CLIENT_ID`, `CHORUS_AUTH_M2M_CLIENT_SECRET`,
`CHORUS_AUTH_M2M_SCOPE` (`auth:read_public_names`), `CHORUS_AUTH_M2M_AUDIENCE`
(`osap-auth`). Procedimiento de alta del cliente y diagnóstico 401/403/503:
`docs/admin-group-maintenance.md` §7.

## Configuración

Copiar osap.toml.example a osap.toml y establecer la URL pública real de osap-auth. El backend no necesita acceder a la base de datos de Auth ni guardar contraseñas. No versionar secretos.
