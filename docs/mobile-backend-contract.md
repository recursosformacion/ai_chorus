# Contrato backend para Chorus móvil

Estado: 2026-11-29. Este documento describe lo implementado en `main`; no
documenta como disponible nada que siga pendiente.

## Índice y ficha: separación de responsabilidades

El índice público (`index_works` en el servicio OSAP) debe contener solo campos
de búsqueda/filtrado y no crecer con descripciones, biografías ni metadatos
pesados. La ficha completa debe leerse del maestro de storage por un
identificador estable.

En Chorus, los endpoints de espacios, trabajos, canciones y archivos leen
siempre del maestro de Chorus. No usan el índice para montar la ficha.

Queda pendiente en el servicio OSAP (fuera del alcance de este repositorio)
añadir `storage_work_id` a `index_works` y hacer que la ficha SEO consulte
storage; hoy la ficha pública puede seguir dependiendo del índice. No se debe
resolver por coincidencia de IDs: los IDs del índice y de storage no son
intercambiables.

## Autenticación nativa

Rutas soportadas (alias equivalentes):

- `POST /api/v1/auth/native/login`
- `POST /api/v1/auth/login/native`
- `POST /api/v1/auth/native/refresh`
- `POST /api/v1/auth/refresh/native`
- `POST /api/v1/auth/native/logout`
- `POST /api/v1/auth/logout/native`

### Login nativo

```json
POST /api/v1/auth/native/login
{"email": "user@example.test", "password": "..."}
```

Respuesta 200:

```json
{
  "access_token": "...",
  "refresh_token": "...",
  "user_id": "...",
  "roles": ["user"],
  "email_verified": true,
  "onboarding": {"required": false},
  "onboarding_url": "https://auth.openmusicrepository.com/auth/onboarding"
}
```

No establece cookies. El refresh token solo se devuelve en este flujo.

### Renovación

```json
POST /api/v1/auth/refresh/native
{"refresh_token": "..."}
```

Respuesta 200 con `access_token` y `refresh_token` nuevos (rotación de Auth).
Sin cookies. Token inválido, vencido o reutilizado: `401`. Falta el campo: `422`.

### Logout nativo

`POST /api/v1/auth/native/logout` con `Authorization: Bearer <access_token>`.
Revoca la sesión de acceso. El cliente debe borrar ambos tokens locales.

## Espacios y trabajos

- `GET /api/v1/spaces`
- `GET /api/v1/spaces/{space_id}/preparation-works`
- `GET /api/v1/spaces/{space_id}/preparation-works/{work_id}/items`
- `GET /api/v1/spaces/{space_id}/preparation-works/{work_id}/files`
- `GET /api/v1/spaces/{space_id}/preparation-works/{work_id}/files/{file_id}/download`
- `GET /api/v1/spaces/{space_id}/preparation-works/{work_id}/files/{file_id}/view`

Cada grupo expone automáticamente su espacio `space_type="group"`. Los
espacios de grupo incluyen `my_voice_label`, `my_voice_code`, `my_section_id`
y `my_is_section_leader`.

## DTO de canción/item

`GET .../items` devuelve los campos existentes más:

- `work_title`
- `composer`
- `resource_title`
- `resource_type`
- `version_label`
- `part_label`
- `display_title` (`custom_title` si existe; si no, título de la Work; si no,
  título de la Resource)

Se obtienen con una consulta conjunta; no se hace una consulta por item. Los
campos desconocidos son `null`, no se inventan.

## DTO de archivo y asociación con canción

Campos relevantes:

`id`, `preparation_work_id`, `preparation_work_item_id`, `file_id`,
`resource_id`, `work_id`, `name`, `original_name`, `display_name`,
`mime_type`, `size_bytes`, `sha256`, `part_label`, `purpose`, `sort_order`,
`created_at`.

`preparation_work_item_id` es opcional:

- `null`: archivo general del trabajo.
- valor: archivo asociado a una canción de ese mismo trabajo.

Alta/modificación:

- `POST /api/v1/spaces/{space_id}/preparation-works/{work_id}/files`
  (JSON, archivo existente) acepta `preparation_work_item_id`.
- `PATCH /api/v1/spaces/{space_id}/preparation-works/{work_id}/files/{file_ref_id}`
  acepta `purpose`, `sort_order` y `preparation_work_item_id` (null desasocia).
- La subida multipart acepta `preparation_work_item_id` dentro de cada elemento
  de `parts`.
- Si el item no pertenece al trabajo: `400`.
- La asociación no altera el File ni la Resource; eliminar la referencia no
  destruye el archivo.

## Descarga directa de OSAP

`GET /api/v1/catalog/representations/{representation_id}/download`

- Requiere usuario autenticado y reenvía su `Authorization: Bearer` a OSAP.
- Usa `/api/v1/representations/{representation_id}/download` de OSAP.
- Devuelve binario en streaming, con MIME y nombre de fichero cuando existen.
- Rechaza HTML/JSON como contenido (`502`), propaga `401/403/404` y no expone
  rutas de almacenamiento.
- No guarda ni duplica el fichero en Chorus.
- Reenvía `Range` y devuelve `206`/`416` si el origen lo soporta.

## Streaming y Range

Las descargas y el visor de archivos de preparación:

- respuesta `200` completa;
- respuesta `206` para `Range` válido;
- respuesta `416` para rango inválido/no satisfacible;
- `Accept-Ranges`, `Content-Range` y `Content-Length`;
- lectura por bloques, sin cargar el fichero en memoria;
- autorización y restricción de sección revalidadas antes de abrir el fichero.

## Integridad

Cada archivo de Chorus expone `sha256` y `size_bytes`. El cliente debe verificar
ambos tras la descarga; una copia incompleta no debe registrarse como válida.

## Errores

- `401`: no autenticado o token inválido/vencido.
- `403`: sin permiso o restricción de sección.
- `404`: espacio, trabajo, item, archivo o representación inexistente.
- `400`: asociación item-trabajo inválida o petición incorrecta.
- `416`: rango no satisfacible.
- `502`: OSAP no disponible o devuelve contenido no binario.

## Cliente Flutter

- Guardar `access_token` y `refresh_token` en almacenamiento seguro.
- Renovar con `refresh/native` ante `401`, una sola vez y con única petición en
  vuelo.
- Abrir `onboarding_url` en navegador externo cuando `onboarding.required` sea
  true.
- No construir URLs de OSAP ni de proveedores; usar siempre el proxy de Chorus.
- No usar el índice para la ficha; usar los DTO de espacio/trabajo/item/archivo.

## Pruebas

Unitarias ejecutadas en este cambio:

- `tests/test_native_auth_contract.py` — login, alias, refresh, rotación, reuso,
  falta de token y logout nativo.
- `tests/test_streaming_range.py` — rangos completo, abierto, sufijo, inválido y
  lectura por tramos.
- `tests/test_catalog_download_proxy.py` — binario, Range, rechazo de HTML y
  propagación de 404.

Las pruebas de integración de archivos/items requieren MariaDB y no se
ejecutaron en este entorno.
