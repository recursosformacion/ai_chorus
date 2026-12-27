# Arquitectura Chorus: estado real y arquitectura objetivo

## 1. Alcance y criterio

Este documento separa la arquitectura que se observa en el código actual de la arquitectura objetivo del producto. La presencia de un endpoint o una clase no demuestra por sí sola que el servicio esté desplegado o validado funcionalmente.

Chorus es la aplicación de organización, preparación y estudio musical. OSAP, OMR, Voice y Auth son servicios o sistemas del ecosistema con responsabilidades propias; no deben confundirse con módulos internos ya integrados.

## 2. Arquitectura actual observada

### Host Chorus

Repositorio: https://github.com/recursosformacion/ai_chorus/tree/main

- API FastAPI en app/main.py.
- Persistencia propia MySQL/MariaDB 10.4 mediante migraciones migrations/mysql/.
- Almacenamiento local privado de ficheros, configurado mediante CHORUS_STORAGE_ROOT.
- Identidad delegada a osap-auth; Chorus no necesita consultar directamente su base de datos.
- Proxy de lectura hacia OSAP para búsquedas, fichas y descargas de recursos.
- Modelo propio de espacios, trabajos de preparación, items y referencias a archivos.
- Biblioteca personal, colecciones, borradores y materialización de obras propias en la cadena Work → Resource → File.
- Agenda, grupos, membresías, roles, secciones, mensajería, artículos y otras herramientas de gestión colectiva.

### Cliente móvil

Repositorio: https://github.com/recursosformacion/Chorus/tree/main

- Cliente Flutter para Android/iOS.
- El host conserva la autoridad de identidad, permisos y datos compartidos.
- Autenticación nativa con access token y refresh token almacenados en almacenamiento seguro.
- SQLite para caché de metadatos y posición de lectura.
- Descarga de binarios al directorio privado de la aplicación, con tamaño y SHA-256.
- Visor PDF, audio y vídeo; selección de canción/material y diseño adaptable.
- Copias offline aisladas por cuenta y borradas al cerrar sesión según el flujo documentado.

### Servicios externos del ecosistema

- osap-auth: identidad, autenticación, sesiones y perfil; integrado mediante API. Emite tokens de usuario y de servicio diferenciados, con issuer/audience y scopes; el refresh rota el token y detecta reutilización. Chorus usa token de usuario para la sesión y un service token limitado para resolver nombres públicos M2M.
- OSAP: catálogo compartido; Chorus consume APIs de lectura y no accede directamente a sus tablas.
- OMR: servicio separado para reconocimiento y revisión de partituras. No se ha identificado una integración operativa desde el host Chorus en esta revisión.
- osap-voice: investigación de síntesis vocal CPU separada. No se ha identificado una integración operativa desde el host Chorus en esta revisión.
- Storage: referencia de modelo y formato V6; el host Chorus conserva su propia persistencia y almacenamiento. No se presupone que la propuesta OpenAPI V6 de Storage sea un contrato desplegado.

## 3. Modelo de datos y permisos

La preparación se organiza en:

- Space: ámbito personal, colectivo o proyecto.
- PreparationWork: trabajo dentro de un espacio.
- PreparationWorkItem: obra/recurso incorporado al trabajo.
- PreparationWorkFile: vínculo de un archivo con el trabajo o con un item.
- Work → Resource → File: cadena de contenido y archivo.

La referencia de un archivo a un item no debe inferirse por su nombre ni por su etiqueta de voz. Se usa el vínculo explícito preparation_work_item_id. El DTO del host incluye metadatos como file_id, resource_id, work_id, sha256 y propósito.

Los permisos se resuelven en el host. La aplicación móvil no debe inventar ni duplicar reglas: consulta las rutas autorizadas y no debe usar una copia cacheada para eludir un 403 cuando hay conexión. El acceso a recursos restringidos por sección se revalida al listar y descargar.

## 4. Flujo de datos actual

1. El usuario inicia sesión mediante Chorus y osap-auth.
2. Chorus valida la sesión ante Auth y aplica propiedad y permisos.
3. Para contenido de catálogo, Chorus consulta OSAP mediante API y conserva referencias externas.
4. Para contenido propio, Chorus persiste Work, Resource y File en su propia base de datos y almacenamiento.
5. El director o usuario organiza recursos y materiales dentro de espacios y trabajos.
6. El cliente móvil obtiene espacios, trabajos, items y archivos desde Chorus.
7. El usuario descarga explícitamente los binarios que necesita; la app conserva metadatos y ficheros localmente.
8. El visor abre PDF, audio o vídeo desde la copia local y conserva la posición de lectura.

## 5. Estudio musical: situación y decisión arquitectónica

No existe un motor SATB integrado en ai_chorus/main.

El prototipo histórico estaba en AI_GAMEPC2/src/chorus en ramas anteriores (power-mat, v6), pero fue eliminado de AI_GAMEPC2/main en el commit d0784ef del 13-12-2026. La versión histórica solo tenía un generador de resumen textual; AudioGenerator, PDFGenerator y PDFExporter estaban sin implementar. No debe describirse como un motor de partituras por voces o generación de audio.

El ScoreContract actual v1 de OSAP transporta título, compositor, recuentos estructurales, calidad y diagnósticos. No transporta eventos musicales. El bridge histórico reconstruía un Score con contenido vacío y un identificador marcador, suficiente para el generador de resumen pero no para producir material musical real.

### Arquitectura objetivo del estudio

El estudio debe integrarse como capacidad de Chorus, no como una aplicación con usuarios o biblioteca independientes.

- Entrada: Work/Resource/File propio o Resource/File de OSAP que el usuario esté autorizado a consultar.
- Adaptador: obtiene el MusicXML/MXL o la representación musical accesible, verifica derechos y normaliza los datos.
- Contrato musical: versión explícita con compases, partes, eventos, alturas, duraciones, silencios, voces, letra/sílabas, tempo y repeticiones, además de procedencia y diagnósticos.
- Motor: analiza y genera materiales sin consultar directamente la base de datos del host ni gestionar identidad.
- Persistencia: Chorus guarda metadatos, versión de origen, versión del motor y referencias a los ficheros generados.
- Permisos: Chorus decide quién puede generar, consultar, modificar o compartir resultados.
- Cliente: web y móvil consumen los materiales mediante las APIs del host; la descarga offline sigue el mecanismo común.

No se debe convertir el ScoreContract actual en un contrato general de biblioteca ni asumir que los contadores estructurales permiten reconstruir las notas.

## 6. Offline: alcance real

La app móvil dispone de un mecanismo offline parcial:

- Caché SQLite de espacios, trabajos, items y archivos.
- Descarga explícita de ficheros a almacenamiento privado.
- Verificación de tamaño y SHA-256 cuando el host aporta metadatos.
- Posición de lectura guardada por usuario, Resource y File.
- Reproducción local de materiales descargados.

No equivale a edición offline completa ni a sincronización bidireccional de cambios. Las operaciones que modifican datos compartidos requieren conexión. La descarga móvil se hace en streaming, pero no implementa reanudación de descargas interrumpidas. El host sí ofrece Range en sus rutas de streaming.

## 7. Arquitectura objetivo por capas

1. Identidad y seguridad: osap-auth, sesiones nativas/web, autorización centralizada en Chorus.
2. Dominio de Chorus: espacios, bibliotecas, trabajos, items, archivos, permisos y colaboración.
3. Integración de catálogo: adaptadores de lectura OSAP, sin acceso directo a su base de datos.
4. Dominio musical: contrato completo, validación y normalización de partituras.
5. Estudio: generación de particellas, guías, ejercicios, mezcla y análisis progresivo.
6. Servicios avanzados: síntesis vocal CPU y evaluación individual, sujetos a validación y privacidad.
7. Clientes: web y Flutter; caché y descarga offline con el host como fuente de verdad.
8. Operación: persistencia, almacenamiento privado, observabilidad, copias, seguridad y mantenimiento.

## 8. Decisiones y dependencias pendientes

- Especificar y versionar el contrato musical completo.
- Definir si el motor se reconstruye desde cero o si se reutiliza selectivamente algún diseño histórico; no recuperar automáticamente la rama antigua.
- Determinar formatos de salida y estrategia de sincronización.
- Diseñar la relación entre material generado, Work/Resource/File de origen y versión del generador.
- Probar permisos y revocación con usuarios de distintas secciones.
- Definir derechos de transformación, almacenamiento, distribución y uso de obras.
- Establecer tratamiento de grabaciones, consentimiento, retención y borrado antes de evaluación individual.
- Validar el offline en dispositivos reales y decidir si la reanudación de descargas es necesaria para el piloto.
- Verificar despliegue, backups, recuperación y observabilidad; no inferirlos del código.

## 9. Documentos técnicos de referencia

- docs/integration-contracts.md
- docs/workspaces-and-preparation.md
- docs/authentication-runtime.md
- docs/mysql.md
- docs/api-runtime.md
- docs/study-module.md
- docs/score-contract-review.md
- docs/FLUTTER_ARCHITECTURE.md del cliente móvil
- docs/INTEGRATION.md del cliente móvil
