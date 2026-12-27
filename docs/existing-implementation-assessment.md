# Auditoría de la implementación histórica Chorus Study

## 1. Resultado de la auditoría

La documentación anterior identificaba una implementación parcial de Chorus Study en AI_GAMEPC2/src/chorus. La revisión de los árboles y del historial de GitHub confirma que ese paquete existió, pero ya no forma parte de AI_GAMEPC2/main ni está integrado en ai_chorus/main.

La implementación histórica debe considerarse un prototipo retirado, no un activo integrado ni un motor SATB listo para reutilizar.

## 2. Localización e historial

- Rama power-mat: contiene src/chorus y tests/chorus en el commit 6c98b5acb2556f8397cadb8314a5d1d618cb5ef9 (27-10-2026).
- Rama v6: conserva el paquete en el commit 1fe75cca92d76c5db2e94a53ad242b7ff7783346 (12-11-2026).
- AI_GAMEPC2/main: el commit d0784ef564d7220a53aa8df4bf6d5f6f53cf9747 (13-12-2026) indica en su mensaje que mueve ScoreContract a osap.domain y elimina src/chorus, tests/chorus y tools/cpdl-exporter.
- ai_chorus/main: el árbol actual no contiene un módulo de estudio, generadores SATB ni endpoints de generación.

No se ha creado ni fusionado ninguna rama durante esta auditoría. Las referencias históricas se han inspeccionado solo en lectura.

## 3. Qué hacía realmente el prototipo

Componentes localizados en las referencias históricas:
- domain: MaterialType y StudyMaterial.
- application: GenerateMaterialsUseCase.
- contract: ScoreContract y bridge OSAP.
- infrastructure/generators: ExerciseGenerator, AudioGenerator y PDFGenerator.
- infrastructure/exporters: PDFExporter.
- web: pequeña aplicación FastAPI.
- tests: dominio, caso de uso, contrato y web.

Capacidad real:
- ExerciseGenerator generaba un objeto de tipo EXERCISE cuyo contenido era un resumen textual de metadatos de Score.
- El resumen incluía título, compositor, número de partes, compases, notas, voces, presencia de letra y calidad.
- AudioGenerator.generate() lanzaba NotImplementedError.
- PDFGenerator.generate() lanzaba NotImplementedError.
- PDFExporter.export() lanzaba NotImplementedError.
- La enumeración MaterialType incluía tipos como individual_part, vocal_guide, audio y karaoke, pero declararlos no implementaba su generación.

Las pruebas de extremo a extremo procesaban un MXL de fixture, lo validaban con OSAP y comprobaban que el resumen textual contenía los metadatos esperados. No generaban audio coral, particellas, mezcla ni guía vocal.

## 4. Contrato ScoreContract

La versión histórica y la actual transportan un contrato v1 especializado con:
- título y compositor;
- estructura: partes, compases, notas, voces y presencia de letra;
- calidad: nivel e informe;
- diagnósticos: errores y advertencias.

No incluye eventos de nota, alturas, duraciones, posiciones temporales, silencios, letra por sílaba, tempo o repeticiones. Por tanto, no es un contrato musical suficiente para el estudio avanzado.

El bridge histórico reconstruía un Score con contenido vacío y un ID marcador, ya que el generador textual solo necesitaba metadatos. No debe reutilizarse esa reconstrucción para análisis o generación musical.

## 5. Acoplamientos y límites

El prototipo estaba dentro del mismo repositorio Python que OSAP y tenía dependencias de sus clases Score y QualityReport. El contrato serializable reducía parte del acoplamiento, pero no convertía el paquete en un servicio independiente listo para producción.

La aplicación FastAPI de demostración exponía operaciones de generación de resumen y una entrada provisional MXL. No era el backend integrado de Chorus: no compartía identidad, permisos, espacios, persistencia ni biblioteca del host actual.

## 6. Decisión para el nuevo Chorus

- No copiar ni mover automáticamente el paquete histórico.
- No afirmar que existe un motor SATB reutilizable.
- Mantener la idea de separar caso de uso, tipos de material, contrato y adaptadores si resulta útil al diseño.
- Definir primero el contrato musical completo y los casos de prueba.
- Implementar el motor como capacidad del host Chorus, que conserva identidad, permisos, persistencia y trazabilidad.
- Tratar síntesis vocal y evaluación individual como líneas opcionales y posteriores.

## 7. Pendientes de ingeniería

- Definir eventos musicales normalizados y su semántica.
- Definir relación entre compás impreso y ocurrencia de reproducción.
- Resolver letras, sílabas, ligaduras, repeticiones, anacrusa y cambios de tempo.
- Establecer pruebas de fidelidad por evento y por compás.
- Diseñar los formatos de salida y su vinculación a Work/Resource/File.
- Integrar el resultado con permisos de espacios y secciones.
- Ejecutar pruebas en entorno local y CI antes de declarar madurez.
