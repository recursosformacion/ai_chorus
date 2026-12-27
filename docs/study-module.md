# Chorus Study — estado y arquitectura prevista

## Estado actual

**Chorus Study no está integrado en el backend actual de ai_chorus/main.** El árbol principal del host no contiene un paquete de estudio, endpoints de generación ni una persistencia de resultados generados.

La documentación anterior describía una implementación en AI_GAMEPC2/src/chorus como si estuviera disponible para extracción. Esa descripción ha quedado obsoleta: el código histórico fue retirado de AI_GAMEPC2/main en el commit d0784ef del 13-12-2026. Se conserva en ramas históricas, pero no es la versión principal vigente.

## Qué contenía el prototipo histórico

La implementación de AI_GAMEPC2 en las ramas power-mat y v6 tenía:
- Un caso de uso GenerateMaterialsUseCase.
- Entidades StudyMaterial y MaterialType.
- Un ExerciseGenerator que producía un resumen textual de metadatos estructurales y calidad.
- Un contrato serializable ScoreContract v1 y un bridge OSAP.
- Una pequeña aplicación FastAPI de demostración y pruebas de contrato/flujo.

No era un motor SATB operativo:
- AudioGenerator.generate() estaba sin implementar.
- PDFGenerator.generate() estaba sin implementar.
- PDFExporter.export() estaba sin implementar.
- ExerciseGenerator no extraía notas ni generaba partitellas; su resultado era texto con título, compositor, recuentos de partes/compases/notas/voces y calidad.
- Las pruebas verificaban el resumen y el transporte de metadatos desde MusicXML; no acreditaban generación de audio ni separación de voces.

Referencias históricas:
- AI_GAMEPC2/power-mat, commit 6c98b5acb2556f8397cadb8314a5d1d618cb5ef9.
- AI_GAMEPC2/v6, commit 1fe75cca92d76c5db2e94a53ad242b7ff7783346.
- Eliminación del paquete de main: https://github.com/recursosformacion/AI_GAMEPC2/commit/d0784ef564d7220a53aa8df4bf6d5f6f53cf9747.

## Contrato de entrada actual

ScoreContract v1 se encuentra actualmente en AI_GAMEPC2/src/osap/domain/score_contract.py.

Transporta:
- título y compositor;
- estructura: recuento de partes, compases, notas y voces, y presencia de letra;
- nivel e informe de calidad;
- errores y advertencias.

No transporta eventos musicales, alturas, duraciones, posición temporal, silencios, notas asignadas a voces, letra/sílabas por evento, tempo ni estructura de repeticiones. No es suficiente para generar materiales por voz y no sustituye Work, Resource o File.

El bridge histórico reconstruía un Score con contenido vacío y un identificador marcador. Eso era aceptable para el generador de resumen, pero no sirve para reconstruir una partitura que permita producir audio o particellas.

## Arquitectura objetivo dentro de Chorus

Chorus Study debe ser una capacidad integrada en el host, no una aplicación independiente. No debe tener autenticación, biblioteca o permisos paralelos.

Flujo propuesto:
1. El usuario selecciona una Work/Resource/File propia o un Resource/File de OSAP que tenga derecho a consultar.
2. Chorus resuelve el contenido mediante su persistencia propia o las APIs de lectura OSAP.
3. Un adaptador obtiene y valida MusicXML/MXL u otra representación musical autorizada.
4. Un contrato musical versionado transporta eventos musicales normalizados y su procedencia.
5. El motor de estudio genera materiales y manifiestos de sincronización.
6. Chorus guarda metadatos, versión de origen, versión del motor y referencias a los ficheros generados.
7. El host aplica permisos y expone los materiales a web y móvil.
8. El cliente puede descargar materiales para uso offline mediante el mecanismo común.

El motor no consulta directamente la base de datos del host, no gestiona sesiones y no decide permisos.

## Contrato musical requerido

El contrato deberá especificar, al menos:
- obra, recurso, archivo, revisión y procedencia;
- partes, instrumentos y voces;
- compás impreso y ocurrencia en la secuencia reproducida;
- eventos, altura, duración, posición temporal y silencios;
- letra, sílabas y asignación a notas cuando exista;
- tempo, cambios de tempo, anacrusa y repeticiones;
- diagnósticos, incertidumbre y versión del esquema.

Separar el número de compás impreso de la ocurrencia de reproducción es necesario cuando hay repeticiones o saltos.

## Tipos de material a desarrollar

La lista funcional puede incluir particellas, guía instrumental, mezcla de referencia, fragmentos, ejercicios y análisis pedagógico. Cada tipo tendrá una especificación y pruebas propias. No se debe declarar soportado por el mero hecho de existir una constante o enumeración.

La síntesis vocal y la evaluación individual son líneas separadas y opcionales. No deben bloquear el MVP de estudio ni ser presentadas como disponibles.

## Plan de trabajo técnico

1. Cerrar auditoría de la implementación histórica y registrar qué ideas, si alguna, se reutilizan.
2. Definir el contrato musical completo y un corpus autorizado.
3. Construir validadores y pruebas de equivalencia contra MusicXML de referencia.
4. Implementar generación de materiales por voz con comprobación musical.
5. Integrar persistencia, permisos y trazabilidad en Chorus.
6. Conectar los clientes web/móvil y probar descarga/offline.
7. Pilotar con directores y coralistas.

No copiar ni mover automáticamente la rama histórica. No hay un módulo funcional SATB que pueda considerarse listo para extracción.
