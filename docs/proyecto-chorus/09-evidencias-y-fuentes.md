# Registro de evidencias y fuentes

## Criterio

Registrar para cada evidencia: repositorio, rama/ref, commit o blob, ruta, fecha, entorno, procedimiento, resultado y limitaciones. Una documentación de diseño no equivale a una prueba ejecutada; una prueba en CI no equivale a validación local o producción.

## Revisión estática del 27-12-2026

### Repositorios y revisiones consultadas

| Componente | Repositorio / ref | Commit consultado |
|---|---|---|
| Chorus host | https://github.com/recursosformacion/ai_chorus/tree/main | e6ab1337e8f4163ba8475168b0d421dff7ffd8b4 |
| Chorus móvil | https://github.com/recursosformacion/Chorus/tree/main | fc709f4ca57668797da6f4192a1ae0ca443c3057 |
| OSAP | https://github.com/recursosformacion/AI_GAMEPC2/tree/main | 9902a9d6cadb41eb36ddc724d76bbbff099f9242 |
| OMR | https://github.com/recursosformacion/AI_osap_omr/tree/main | fddb2e4bac2cdfcfca0e6147d8ca4624c8cbdd49 |
| Voice | https://github.com/recursosformacion/ai_osap-voice/tree/main | 120316a5a41bcb9fe8ab69eac121ee39d221df9e |
| Auth | https://github.com/recursosformacion/AI_osap-auth/tree/main | ae0f33881851ee1ee78c2087e295917fb5f7b5d1 |

### Evidencia del motor histórico

- Rama histórica AI_GAMEPC2/power-mat, commit 6c98b5acb2556f8397cadb8314a5d1d618cb5ef9 (27-10-2026): contiene src/chorus y tests/chorus.
- Rama histórica AI_GAMEPC2/v6, commit 1fe75cca92d76c5db2e94a53ad242b7ff7783346 (12-11-2026): conserva ese paquete.
- Commit d0784ef de AI_GAMEPC2/main (13-12-2026): elimina src/chorus, tests/chorus y tools/cpdl-exporter, y traslada ScoreContract a src/osap/domain.
- En la versión histórica, ExerciseGenerator produce un resumen textual de metadatos. AudioGenerator, PDFGenerator y PDFExporter tienen NotImplementedError.
- Las pruebas históricas verifican contrato, metadatos y texto de ejercicio; no acreditan generación de audio SATB o particellas.

### Contrato Score actual

- Archivo: https://github.com/recursosformacion/AI_GAMEPC2/blob/main/src/osap/domain/score_contract.py
- Blob SHA consultado: cc76bda7ea6dc3fdd6b600b4aca8d0404a3be5bd.
- Versión de esquema: 1.
- Campos: título, compositor, recuentos de estructura, presencia de letra, nivel/informe de calidad y diagnósticos.
- No contiene eventos de nota, alturas, duraciones, silencios, letra por evento, tempo ni repeticiones.

### Backend Chorus

- app/main.py: endpoints de login web/nativo, refresh, OIDC, biblioteca, colecciones, grupos, agenda, eventos, mensajes, artículos, catálogo, borradores, editor, espacios, trabajos, items y archivos.
- docs/workspaces-and-preparation.md: modelo Space/PreparationWork/Item/File y reglas de autorización.
- docs/mysql.md: migraciones MySQL/MariaDB.
- docs/integration-contracts.md: separación de Chorus, OSAP, Auth y modelo V6.
- docs/study-module.md, docs/existing-implementation-assessment.md y docs/score-contract-review.md: documentos históricos revisados y actualizados para reflejar que el motor no está integrado.

### osap-auth

- api/routes/auth.py: login, refresh y logout de usuario.
- application/use_cases/refresh.py: rotación de refresh, detección de reutilización y revocación de sesión en caso de replay.
- infrastructure/jwt/tokens.py: tokens USER y SERVICE diferenciados; validación de issuer/audience y claims de tipo; evita PII en access tokens.
- api/routes/m2m_users.py y application/use_cases/m2m_users.py: endpoint M2M con audiencia osap-auth y scope auth:read_public_names, que devuelve datos públicos mínimos y limita el lote.
- tests/test_refresh.py, tests/test_audience.py y tests/test_m2m_users.py: cobertura automatizada existente; no ejecutada en esta revisión.

### Cliente móvil

- docs/INTEGRATION.md: rutas nativas, espacios, trabajos, items, archivos y contrato offline.
- lib/core/network/chorus_api.dart: refresh nativo al recibir 401 y descarga autenticada en streaming.
- lib/core/storage/local_database.dart: caché SQLite, posiciones de lectura y registro de descargas por cuenta.
- lib/core/storage/file_download_service.dart: fichero temporal, tamaño, SHA-256 y persistencia local.
- lib/features/viewer/material_viewer.dart: visor PDF/audio/vídeo y filtrado por resource_id.
- lib/features/concerts/concert_flow.dart: flujo espacio → trabajo → canción.
- lib/features/downloads/work_download_screen.dart: descarga selectiva por trabajo. Contiene un texto informativo desactualizado sobre resource_id.
- test/file_download_integrity_test.dart: pruebas unitarias del helper de integridad; no se ejecutó en esta revisión.

## Ejecuciones CI consultadas

- ai_chorus, commit e6ab1337e8f4163ba8475168b0d421dff7ffd8b4:
  - Run 52159248289 (Test Suite): migraciones MariaDB y pruebas de integración pasaron; Unit Tests falló en tests/test_web_assets.py::test_chorus_web_entrypoint_and_assets_exist. Resultado del job unitario: 80 passed, 1 failed, 204 deselected.
  - Run 52159248265 (Chorus API and V6 tests): 106 passed, 181 skipped y 1 failed; el fallo es la misma aserción por id="dash-search-form".
- Chorus móvil, commit fc709f4ca57668797da6f4192a1ae0ca443c3057: workflow Flutter analyze and Android build, success. Run 50350074500.
- ai_osap-voice, commit 120316a5a41bcb9fe8ab69eac121ee39d221df9e: Extractor tests y DiffSinger intelligibility comparison, ambos success. Runs 52008435374 y 52008435353.
- ai_chorus, commit documental 6690cf66a5b85879416ad34505d0114c038c89ad: los dos workflows estaban queued al consultar. Chorus móvil, commit documental e67fd360930173971f84e0ee9cb49fec2fb32bdb: workflow in_progress al consultar.

## Discrepancias documentales detectadas

1. docs/FLUTTER_ARCHITECTURE.md del cliente móvil afirmaba que no existía refresh nativo, que el host no ofrecía Range y que faltaba resource_id. Se ha actualizado ese documento para reflejar los contratos actuales.
2. El README.md de la raíz del cliente móvil conserva una lista de integraciones pendientes que no coincide con docs/INTEGRATION.md ni con el código actual; queda pendiente corregirlo fuera de docs/.
3. WorkDownloadScreen informa de que el host no devuelve resource_id, pero el DTO actual sí lo incluye. El texto de interfaz queda pendiente de corrección cuando se autorice modificar código.
4. Los documentos previos de ai_chorus describían el motor histórico como existente/integrable, sin reflejar su eliminación de AI_GAMEPC2/main ni su alcance real limitado. Se han corregido los documentos técnicos en docs/, pero el README.md de la raíz de ai_chorus todavía dice que el generador existente se conserva como módulo de Chorus; queda pendiente corregirlo fuera de docs/.
5. docs/api-runtime.md contenía notas fechadas de despliegue y SQLite del 11-11-2026 que podían confundirse con el estado actual. Se ha añadido una advertencia que las identifica como históricas y remite a la configuración vigente de MySQL/MariaDB.
6. AI_osap-auth/docs/identity-boundary-v1.md todavía presenta token_use como una propuesta no implementada, mientras que infrastructure/jwt/tokens.py ya emite typ y token_use para tokens de usuario y de servicio. Conviene alinear ese documento en el repositorio de Auth.

## Límites de esta revisión

- Se inspeccionaron árboles, commits, documentos y código fuente en GitHub.
- No se ejecutó pytest, Flutter test, Flutter analyze ni CI en esta revisión.
- No se comprobaron servicios en ejecución, credenciales, despliegues ni producción.
- En osap-auth se inspeccionaron rutas y casos de uso seleccionados (login, refresh, tokens y M2M), pero no todo el repositorio ni sus despliegues; tampoco se ejecutaron sus pruebas.
- La presencia de rutas y tests en el repositorio no acredita que el despliegue esté actualizado.

## Próximas evidencias a obtener

- Resultados CI y ejecución local de backend y móvil, ligados a commits concretos.
- Pruebas de permisos, secciones, revocación y separación de espacios.
- Pruebas de login/refresh nativo, cierre de sesión y aislamiento de caché por cuenta.
- Pruebas offline reales en Android/iOS, con pérdida y recuperación de red.
- Contrato musical completo, corpus autorizado y pruebas de fidelidad por evento/compás/voz.
- Demostración del futuro motor de estudio con materiales reproducibles y revisión musical.
- Evidencias de backup, restauración, monitorización y versión desplegada.
