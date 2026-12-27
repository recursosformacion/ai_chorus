# Revisión del ScoreContract y su adecuación al estudio musical

## 1. Ubicación y estado

El contrato ScoreContract v1 se encuentra actualmente en AI_GAMEPC2/src/osap/domain/score_contract.py. El blob consultado en main tiene SHA cc76bda7ea6dc3fdd6b600b4aca8d0404a3be5bd.

La implementación histórica Chorus Study tenía una copia del contrato y un bridge en src/chorus/contract. Ese paquete fue eliminado de AI_GAMEPC2/main por el commit d0784ef del 13-12-2026. El contrato permaneció en el dominio OSAP.

## 2. Contenido del contrato v1

El documento serializable contiene:
- schema_version;
- title y composer;
- structure: parts, measures, notes, voices y has_lyrics;
- quality: level y report;
- diagnostics: errors y warnings.

El parser valida tipos, versión y rangos de puntuación. El contrato es útil para comunicar metadatos de una partitura ya validada y un resumen de calidad.

## 3. Lo que no contiene

No transporta:
- lista de partes con identificadores y nombres detallados;
- eventos de nota;
- alturas/pitch, octava o alteraciones;
- duración notacional y temporal;
- posición temporal y orden de reproducción;
- silencios y ligaduras;
- voz/instrumento y asignación de eventos;
- letra, sílabas y su alineación con notas;
- compás, clave, armadura, tempo y cambios de tempo;
- repeticiones, saltos, anacrusa y ocurrencias de compases;
- vínculos a fragmentos o segmentos de práctica.

Por tanto, el contrato actual no puede ser la entrada única para separar voces, generar partitellas, construir pistas de ensayo ni producir ejercicios musicales contextualizados.

## 4. Pérdida de información del bridge histórico

El bridge de la implementación antigua reconstruía un Score con contenido vacío y un identificador marcador. Esa decisión se documentaba como pérdida consciente porque el generador de entonces solo utilizaba metadatos.

No debe utilizarse ese Score reconstruido como si contuviera la partitura original. Cualquier proceso musical debe recibir la secuencia real de eventos o una representación normalizada que preserve la información requerida.

## 5. Decisión

Mantener ScoreContract v1 para el intercambio de metadatos y calidad si sigue siendo útil a OSAP. No ampliarlo de forma improvisada ni convertirlo en el contrato de biblioteca Work/Resource/File.

Para Chorus Study se debe diseñar un contrato musical separado y versionado, o una extensión explícita compatible, que incluya los eventos musicales necesarios. La elección se hará mediante ADR después de definir casos de uso y pruebas.

## 6. Requisitos mínimos del contrato de estudio

- Identidad y procedencia: Work, Resource, File, revisión y checksum cuando corresponda.
- Partes: identificador, nombre, instrumento/voz y orden.
- Tiempo: compás impreso, ocurrencia de reproducción, pulso, tempo y cambios.
- Eventos: altura, duración, inicio, fin, silencio, articulación y ligaduras cuando estén disponibles.
- Texto: letra, sílabas, fonemas opcionales y alineación con eventos.
- Estructura: anacrusa, repeticiones, saltos y secciones.
- Calidad: diagnósticos, incertidumbre y trazabilidad a la validación original.
- Versionado: schema_version, compatibilidad y reglas de migración.

## 7. Pruebas necesarias

- Round-trip de serialización sin pérdida de los campos requeridos.
- Casos MusicXML con varias partes, voces, silencios, ligaduras, anacrusa y repeticiones.
- Comparación evento a evento contra una referencia validada.
- Rechazo explícito de versiones o datos no soportados.
- Trazabilidad desde cada material generado hasta el archivo y revisión de origen.

La prueba de un contrato de metadatos no equivale a demostrar que el sistema puede generar materiales musicales.
