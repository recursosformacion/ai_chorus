> **Nota de vigencia (27-12-2026):** los apartados de verificación, página de prueba, login OIDC y despliegue que llevan fecha 2026-11-11 son registros históricos de aquel entorno. No prueban el estado actual de producción ni deben prevalecer sobre la configuración y las migraciones vigentes descritas en [mysql.md](mysql.md). Para cualquier declaración de despliegue actual hay que registrar versión, entorno y comprobación reciente.

# Chorus API runtime (piloto)

## Arranque del backend

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[test]"
$env:CHORUS_CONFIG="osap.toml"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 9600
```

La API inicializa las migraciones de **MySQL/MariaDB** (`migrations/mysql/`) al arrancar (`CHORUS_DATABASE_URL` obligatorio; ver [mysql.md](mysql.md)). El almacenamiento privado y la base de datos están dentro de Chorus; no se accede a bases de datos OSAP ni a Cloudflare/R2.

## Interfaz web y Apache de desarrollo

La interfaz HTML/CSS/JavaScript está en `web/` y no se sirve desde FastAPI. El entorno local replica el patrón documentado para `osap-app`: Apache/XAMPP sirve `web/` como `DocumentRoot` y hace reverse proxy de `/api/` hacia `127.0.0.1:9600/api/`. El host local propuesto es `http://chorus-app`. No se usa Vite ni otro servidor de frontend. La configuración completa de VirtualHost, hosts de Windows y comprobaciones está en [apache-dev.md](apache-dev.md).

Arranque del backend: ver el comando de la sección siguiente. Una vez levantado, Apache puede servir la interfaz y las peticiones API por el mismo origen.

## Endpoints

- POST /api/v1/auth/login: proxy backend a osap-auth; valida el access token consultando /auth/me y guarda el refresh en cookie HttpOnly.
- POST /api/v1/auth/refresh: rotación de refresh.
- GET /api/v1/auth/me y GET /api/v1/auth/legal/current: perfil y versiones legales.
- POST /api/v1/auth/onboarding: completa nickname y aceptación legal en osap-auth.
- POST /api/v1/auth/logout: revoca la sesión actual.
- POST /api/v1/catalog/searches, GET /api/v1/catalog/searches/{id}.
- GET /api/v1/catalog/representations/{id}.
- POST /api/v1/drafts, GET /api/v1/drafts/{id}.
- POST /api/v1/drafts/{id}/source: descarga una representación mediante API OSAP y la conserva en staging privado.
- GET /api/v1/drafts/{id}/editor: crea enlace temporal para MuseEncore.
- GET /api/v1/editor-sources/{token}: fuente temporal CORS restringida al origen configurado del editor.
- POST /api/v1/drafts/{id}/files: valida y guarda un archivo .mxl; materializa Work → Resource → File en una transacción.
- GET /api/v1/works/{id}/integrity: comprueba que el fichero privado existe y que su SHA-256 y tamaño coinciden con la base de datos.
- GET /api/v1/library y POST /api/v1/library/references: biblioteca personal y referencias OSAP sin duplicar contenido.
- POST /api/v1/library/works/{id}: añade una obra propia a la biblioteca; se crea automáticamente al materializar.
- GET/POST /api/v1/collections y POST/DELETE /api/v1/collections/{id}/items: colecciones personales.

Todas las rutas de catálogo, borradores y carga requieren un access token de usuario válido y onboarding completado. Chorus lo valida mediante osap-auth /auth/me y lo reenvía a osap-api al consultar o descargar para conservar cuotas y analítica de usuario. El propietario se deriva del user_id devuelto por Auth, nunca del cuerpo de la petición.

## Límites del piloto

- El motor de persistencia vigente es MySQL/MariaDB 10.4 (`CHORUS_DATABASE_URL` obligatorio); SQLite se conserva solo como referencia histórica.
- Los ficheros se guardan en almacenamiento local privado. No hay aún backend de almacenamiento distribuido ni recuperación ante desastre.
- La API de catálogo depende de los endpoints actuales documentados en work-creation-api.md; la forma de los DTO debe seguir contrastándose con respuestas de la instancia desplegada.
- La integración de MuseEncore requiere exportar .mxl y subirlo a Chorus; no hay callback remoto de exportación.
- El piloto usa la audiencia predeterminada de osap-auth (`osap-api`) y valida cada sesión en `/auth/me`. La audiencia propia `chorus-api` queda como endurecimiento posterior (CH-016); no se modifica Auth desde este repositorio.

## Verificación del piloto (2026-11-11)

Con `osap.toml` apuntando a los hosts locales `http://osap-app` y `http://osap-auth/auth-api`:

- `GET /health` → 200 `{"status":"ok","service":"chorus-api"}`.
- `GET /api/v1/auth/me` sin token → 401 (cierre por defecto).
- `GET /api/v1/catalog/searches/x` sin token → 401.
- `GET /api/v1/auth/legal/current` → 200 (proxy a Auth).
- `POST /api/v1/auth/login` con credenciales inválidas → 401 (Auth alcanzable, sin 502).

La prueba con credenciales reales y el puente a MuseEncore quedan pendientes de disponer del editor configurado.

## Página web de prueba (2026-11-11)

La web se sirve en `http://chorus-app/` con Apache y el backend en `127.0.0.1:9600`:

```powershell
# backend
cd D:\Proyectos\AI_OSAP\Chorus
$env:CHORUS_CONFIG="osap.toml"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 9600

# editor MuseEncore (sin tocar hosts)
python -m http.server 9601 --bind 127.0.0.1 --directory D:\Proyectos\AI_OSAP\muse-encore\dist-editor
```

Comprobaciones: `GET http://chorus-app/health` → 200; `GET http://chorus-app/api/v1/library` sin sesión → 401; `http://127.0.0.1:9601/` → editor. La vhost de Apache apunta a `Chorus/web`; si Apache aún no se ha reiniciado, el junction `ai_chorus` mantiene el servicio.

## Login OIDC (2026-11-11)

Chorus actúa como relying party de osap-auth con PKCE; la pantalla de Auth ofrece
contraseña, Google, GitHub y alta de cuenta nueva.

- `GET /api/v1/auth/oidc/start` → descubre el issuer, genera PKCE/state/nonce y
  devuelve `authorize_url`.
- `GET /api/v1/auth/oidc/callback` → valida el state, canjea el código con el
  `client_secret` del servidor, valida la sesión con `/auth/me` y deja el refresh
  en la cookie HttpOnly `chorus_refresh`.
- La web abre el flujo en un popup; `auth-callback.html` devuelve el access token
  por `postMessage` y lo borra del fragmento.

Registro del cliente (una vez por entorno):

```powershell
cd D:\Proyectos\AI_OSAP\osap-auth
.\.venv\Scripts\python.exe -m infrastructure.cli register-oauth-client `
  --client-id chorus-web `
  --redirect-uris "http://chorus-app/api/v1/auth/oidc/callback" `
  --allowed-hosts chorus-app --scopes "openid,profile,email" `
  --grant-types "authorization_code,refresh_token"
```

Guardar el secreto en `osap.toml` (`[auth] oidc_client_secret`), junto a
`oidc_issuer`, `oidc_client_id` y `oidc_redirect_uri`. El secreto nunca se envía al
navegador.

## Biblioteca: búsqueda y acceso desde OSAP

- `GET /api/v1/library?q=texto` filtra por título, subtítulo, proveedor y metadatos.
- `osap-api` expone la fachada `/api/v1/workspace/library` (GET/POST/DELETE): reenvía la
  petición con el token del usuario a Chorus, que valida la sesión en osap-auth.
- En la ficha de obra de OSAP, cada representación muestra “Guardar” cuando hay sesión.

## Despliegue de producción (2026-11-11)

- Código en `/home/ocw/openmusicrepository.com/chorus`, venv propio, servicio `chorus`
  (uvicorn 9600) y sitio nginx `chorus.openmusicrepository.com` con TLS.
- Web en la raíz; editor compilado con base `/muse/` en `/muse/`.
- Llamadas **servidor a servidor** por `127.0.0.1` (auth 8200, OSAP 8001) para no pasar por
  Cloudflare; el navegador usa los dominios públicos.
- OIDC: discovery y token en local; `authorize` público
  (`https://auth.openmusicrepository.com/auth-api/auth/authorize`), cliente `chorus-web`.
- SQLite piloto en `var/chorus.sqlite3`; almacenamiento privado en `var/private`.
