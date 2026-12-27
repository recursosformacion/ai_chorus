# Estado actual y evidencias

**Revisión estática:** 2026-12-27. Repositorios consultados en sus ramas principales; no se han ejecutado pruebas en esta revisión ni se ha comprobado el estado de producción.

## Resumen ejecutivo

Chorus ya dispone de una base de producto considerable: backend propio, persistencia MySQL/MariaDB, espacios personales y colectivos, trabajos de preparación, biblioteca, catálogo OSAP de lectura, agenda, comunicación y un cliente móvil Flutter con caché y descarga de materiales.

La principal carencia funcional para la propuesta de estudio coral no es la plataforma general, sino el motor musical: no hay en el main actual de ai_chorus un módulo de generación SATB integrado. La implementación histórica localizada era un prototipo de generación textual y fue eliminada de AI_GAMEPC2/main en diciembre de 2026.

## Estado por componente

| Componente | Evidencia actual | Estado verificable en esta revisión | Límite |
|---|---|---|---|
| Backend Chorus | ai_chorus/main, app/main.py, migraciones MySQL y pruebas tests/ | Implementación amplia en código: identidad delegada, biblioteca, espacios, grupos, preparación, agenda, mensajería, artículos, catálogo y borradores | Revisión estática; no se ejecutó ni se verificó producción |
| Persistencia | docs/mysql.md, migrations/mysql/, app/db.py | MySQL/MariaDB 10.4 como motor previsto y requerido por configuración; almacenamiento privado local | No equivale al contrato definitivo de Storage V6 ni demuestra recuperación ante desastre |
| Espacios y preparación | docs/workspaces-and-preparation.md, rutas en app/main.py | Espacios personal, grupo y proyecto; trabajos, items y referencias de archivos con permisos | No se han ejecutado pruebas de integración en esta revisión |
| Biblioteca y obras propias | app/main.py, docs/api-runtime.md, docs/work-creation-api.md | Biblioteca personal, colecciones, borradores y materialización de Work → Resource → File | Compatibilidad completa con el contrato V6 futuro aún no acreditada |
| Catálogo OSAP | docs/integration-contracts.md, rutas /api/v1/catalog/* | Proxy de búsqueda, ficha y descarga de representaciones OSAP mediante API | Lectura; no escritura directa en OSAP ni sincronización integral del catálogo |
| Autenticación | app/main.py, docs/authentication-runtime.md, docs/integration-contracts.md | Login web/nativo, refresh nativo, OIDC y validación delegada a osap-auth | Se ha contrastado también AI_osap-auth/main: emisión de tokens USER/SERVICE, login, refresh con rotación y detección de reutilización, audiencias y endpoint M2M de nombres públicos; revisión estática, sin ejecutar sus pruebas |
| Preparación colectiva | app/main.py, docs/workspaces-and-preparation.md | Roles, secciones, autorización de espacios y revalidación de acceso a archivos | Falta una ejecución de pruebas de seguridad y permisos en esta revisión |
| Cliente móvil | Chorus/main, Flutter, docs/INTEGRATION.md, lib/ | Flujo espacio → trabajo → canción; visor PDF/audio/vídeo; descargas y sesión nativa | No se han ejecutado pruebas Flutter ni pruebas en dispositivos físicos |
| Offline móvil | local_database.dart, file_download_service.dart, concert_flow.dart | Caché de metadatos, posición de lectura y binarios descargados por usuario; comprobación de tamaño/SHA-256 | Offline parcial: las operaciones compartidas requieren conexión; la descarga no implementa reanudación; permisos revocados se conocen al reconectar |
| Estudio SATB | Árbol actual ai_chorus/main y AI_GAMEPC2/main; historial de AI_GAMEPC2 | No hay motor SATB integrado en ai_chorus/main; el código histórico fue retirado de AI_GAMEPC2/main | Bloqueo funcional para la promesa de generación de particellas/pistas |
| ScoreContract | AI_GAMEPC2/main: src/osap/domain/score_contract.py | Contrato v1 de metadatos estructurales, calidad y diagnósticos | No transporta eventos musicales, alturas, duraciones ni letra detallada |
| OMR | Repositorio independiente AI_osap_omr | Servicio/repositorio separado del host Chorus | No se ha encontrado una llamada o integración operativa desde ai_chorus/main en esta revisión |
| Voice | Repositorio independiente ai_osap-voice | Línea experimental separada | No se ha encontrado una integración operativa desde ai_chorus/main; no es dependencia del MVP |

## Hallazgo principal: implementación histórica de Chorus Study

La documentación técnica anterior situaba el código en AI_GAMEPC2/src/chorus. El árbol actual de AI_GAMEPC2/main ya no contiene ese paquete ni tests/chorus.

La investigación del historial confirma:
- La rama power-mat conserva el paquete en el commit 6c98b5acb2556f8397cadb8314a5d1d618cb5ef9 (27-10-2026).
- La rama v6 también lo conserva en el commit 1fe75cca92d76c5db2e94a53ad242b7ff7783346 (12-11-2026).
- El commit d0784ef564d7220a53aa8df4bf6d5f6f53cf9747 de AI_GAMEPC2/main (13-12-2026) indica expresamente que mueve ScoreContract a osap.domain y elimina src/chorus, tests/chorus y tools/cpdl-exporter.

La implementación histórica tampoco constituía un generador SATB completo:
- ExerciseGenerator producía un resumen textual de título, compositor, número de partes, compases, notas, voces y calidad.
- AudioGenerator.generate() y PDFGenerator.generate() lanzaban NotImplementedError.
- PDFExporter.export() también estaba sin implementar.
- Las pruebas de extremo a extremo verificaban MusicXML → Score → resumen textual; no generaban audio coral ni particellas reales.
- La pequeña aplicación FastAPI histórica era un vertical slice separado, no el módulo integrado y persistido en el host Chorus actual.

Por ello, el motor debe tratarse como desarrollo nuevo pendiente, no como una integración ya disponible. La rama histórica sirve como referencia de diseño y pruebas, pero no se propone recuperarla o fusionarla automáticamente.

## Contrato musical actual

ScoreContract v1 en AI_GAMEPC2/main contiene:
- title y composer;
- structure: partes, compases, notas, voces y presencia de letra;
- quality: nivel e informe por dimensiones;
- diagnostics: errores y advertencias.

No incluye la secuencia de eventos musicales necesaria para generar materiales por voz: altura/pitch, duración, posición temporal, silencios, asignación de notas a voces/partes, letra/sílabas por evento, tempo ni estructura de repeticiones. Tampoco sustituye el modelo Work → Resource → File.

## Estado móvil: avance real y discrepancias documentales

El código Flutter actual incluye:
- Login nativo y almacenamiento seguro de access/refresh tokens.
- Renovación nativa al recibir 401, con reintento de la petición.
- Caché SQLite de espacios, trabajos, items, archivos y posiciones de lectura.
- Descarga en streaming a fichero temporal, verificación de tamaño y SHA-256, y registro local por cuenta.
- Visor PDF, audio y vídeo, selector de canciones/materiales y diseño adaptable.
- Controles de pantalla activa, orientación e interfaz inmersiva.

El host actual expone descarga y visor con streaming y soporte HTTP Range. El DTO de archivos se construye con resource_id, work_id, sha256 y otros metadatos; el visor móvil filtra por resource_id.

Hay documentación y texto de interfaz desactualizados:
- docs/FLUTTER_ARCHITECTURE.md todavía afirma que no existe refresh nativo, que el host no ofrece Range y que falta resource_id.
- README.md del cliente móvil mantiene como pendientes algunas integraciones que docs/INTEGRATION.md y el código ya reflejan.
- WorkDownloadScreen muestra un aviso indicando que el host no devuelve resource_id, aunque el DTO actual sí lo incluye.

Estas discrepancias deben corregirse en documentación y, cuando se autorice modificar código, en el texto de la pantalla de descargas.

## Estado de CI observado

Se consultaron ejecuciones asociadas a los commits de referencia:
- ai_chorus, commit de código e6ab1337: las pruebas de migración e integración MariaDB finalizaron correctamente. La suite unitaria falló por una única aserción en tests/test_web_assets.py: espera id="dash-search-form", ausente en web/index.html. El JavaScript conserva un listener opcional para ese formulario, por lo que la prueba parece desactualizada respecto a la interfaz, pero el fallo debe corregirse o justificarse antes de declarar CI verde.
- En la misma revisión, la suite completa registró 106 pasadas, 181 omitidas y 1 fallida; varias pruebas que requieren CHORUS_DATABASE_URL se omitieron en el job sin base de datos. El job específico MariaDB de integración sí pasó.
- Chorus móvil, commit de código fc709f4c: workflow Flutter analyze and Android build completado correctamente. El commit posterior e67fd360 solo actualizó documentación y su workflow estaba en curso al consultar.
- ai_osap-voice, commit 120316a5: los workflows Extractor tests y DiffSinger intelligibility comparison finalizaron correctamente; son pruebas del servicio Voice, no integración con Chorus.
- Los commits consultados de AI_GAMEPC2, AI_osap-auth y AI_osap_omr no devolvieron ejecuciones push en la consulta realizada. Esto no demuestra ausencia de pruebas, solo ausencia de una ejecución asociada a esos commits.

No se ejecutaron manualmente estas suites durante la revisión. Los estados anteriores proceden de GitHub Actions y deben vincularse a los commits indicados.

## Clasificación de madurez

- Implementado en código: existe una ruta o componente en la rama principal consultada.
- Documentado: existe una especificación, pero no se ha contrastado todo el comportamiento.
- Probado en CI: existe evidencia de ejecución automatizada asociada a una versión concreta.
- Validado localmente: existe registro reproducible de prueba en un entorno local.
- Desplegado: existe evidencia de versión y entorno en ejecución.

Esta revisión solo acredita presencia estática de código y documentación. No eleva automáticamente ningún componente a probado, validado o desplegado.

## Próximas comprobaciones técnicas

1. Ejecutar las suites del host y móvil en los entornos previstos y guardar resultados con commit y versiones.
2. Verificar los contratos de osap-auth y OSAP contra los servicios vivos.
3. Probar permisos de espacios, secciones, descarga y revocación.
4. Probar el recorrido móvil online/offline y cierre/cambio de cuenta.
5. Definir el contrato musical completo y un corpus autorizado antes de diseñar el motor SATB.
6. Diseñar el módulo de estudio como componente integrado en Chorus, con persistencia, permisos y trazabilidad del host.
7. Decidir qué funciones OMR y Voice se conectarán en fases posteriores; no tratarlas como integraciones actuales.

## Fuentes principales

- https://github.com/recursosformacion/ai_chorus/tree/main
- https://github.com/recursosformacion/Chorus/tree/main
- https://github.com/recursosformacion/AI_GAMEPC2/tree/main
- https://github.com/recursosformacion/AI_GAMEPC2/commit/d0784ef564d7220a53aa8df4bf6d5f6f53cf9747
- https://github.com/recursosformacion/AI_GAMEPC2/tree/power-mat
- https://github.com/recursosformacion/AI_osap_omr
- https://github.com/recursosformacion/ai_osap-voice
