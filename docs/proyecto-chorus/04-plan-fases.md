# Plan de fases y puertas de aceptación

## Enfoque

El programa se organiza por resultados verificables, no por una lista de funcionalidades prometidas. La secuencia distingue la consolidación de la plataforma Chorus, la construcción del estudio musical, su validación con agrupaciones y las líneas de investigación posteriores.

Las fases pueden solaparse cuando sus dependencias lo permitan. Cada puerta de aceptación debe dejar evidencia versionada: código y versión, pruebas, muestras autorizadas, actas de revisión o informe de piloto. Una funcionalidad no se considerará disponible por el mero hecho de estar descrita en documentación o existir en una rama o repositorio histórico.

## F0 — Línea base, inventario y gobernanza técnica

**Objetivo:** establecer qué existe realmente, dónde está, qué versión corresponde y qué puede reutilizarse.

Actividades:
- Inventariar backend Chorus, aplicación móvil, persistencia, autenticación, almacenamiento y contratos de integración.
- Localizar la implementación histórica del estudio musical y determinar su repositorio, commit, dependencias, licencia, estado de pruebas y posibilidad de reutilización.
- Revisar los contratos OSAP/Chorus y delimitar qué datos musicales están disponibles y cuáles faltan.
- Inventariar derechos y procedencia de las partituras y grabaciones que se pretendan usar en pruebas.
- Definir responsables de aceptación, repositorio de evidencias y política de versiones.

**Entregables:**
- E0.1 Inventario de componentes con versión, ubicación y estado: documentado, implementado, probado en CI, validado localmente o desplegado.
- E0.2 Mapa de arquitectura y dependencias actualizado.
- E0.3 Informe de auditoría de la implementación histórica del estudio.
- E0.4 Registro inicial de derechos, datos de prueba y riesgos.

**Puerta de aceptación:** ningún componente crítico del MVP se contabiliza como reutilizable sin localizarlo y aportar evidencia técnica suficiente. Se aprueba una línea base reproducible y se identifican las carencias que deben resolverse.

## F1 — Contrato musical y cadena de preparación

**Objetivo:** disponer de una representación musical fiable y versionada que permita generar materiales de estudio sin depender de interpretaciones ambiguas de la partitura.

Actividades:
- Definir el contrato musical completo requerido por el estudio: compases, voces/partes, eventos, alturas, duraciones, silencios, compases, letra y sílabas cuando existan, repeticiones, anacrusa y referencias de origen.
- Separar metadatos de calidad/estructura de los datos musicales detallados; ampliar o versionar el contrato sin atribuir al ScoreContract actual campos que no contiene.
- Definir trazabilidad entre obra, recurso, archivo y versión de partitura.
- Establecer validaciones de integridad, errores recuperables y avisos de incertidumbre.
- Preparar un corpus pequeño, diverso y con derechos suficientes para pruebas reproducibles.

**Entregables:**
- E1.1 Especificación versionada del contrato musical.
- E1.2 Validadores y ejemplos de referencia.
- E1.3 Corpus de prueba documentado y autorizado.
- E1.4 Informe de compatibilidad con los contratos existentes de Chorus y OSAP.

**Puerta de aceptación:** el contrato representa sin pérdida relevante los casos acordados y supera pruebas de lectura, validación y trazabilidad. Los casos no soportados quedan identificados, no ocultos.

## F2 — Estudio SATB: MVP funcional

**Objetivo:** ofrecer un flujo fiable de preparación y práctica coral a partir de una partitura validada.

Actividades:
- Desarrollar el motor musical desde el contrato aprobado. Reutilizar selectivamente patrones o tipos históricos solo si el análisis lo justifica; no presuponer que exista un motor SATB reutilizable.
- Generar materiales por voz/parte y mezcla conjunta.
- Permitir selección de voz, tempo, fragmento, repetición y reproducción de referencia.
- Gestionar entradas, silencios, compases incompletos y repeticiones musicales según el contrato.
- Conectar los materiales con la obra y el espacio de Chorus, respetando permisos.
- Definir formatos y estrategia de descarga para uso sin conexión; la disponibilidad offline solo se declarará tras superar pruebas específicas.

**Entregables:**
- E2.1 Servicio de generación integrado y versionado.
- E2.2 Interfaz de selección y práctica de materiales.
- E2.3 Materiales por parte y mezcla, con trazabilidad a la versión de partitura.
- E2.4 Informe de pruebas musicales y funcionales.

**Puerta de aceptación:** corpus acordado procesado con resultados reproducibles; correspondencia de notas, duraciones, silencios, voces y repeticiones revisada; permisos comprobados. Se documentan errores y límites. No se exige síntesis vocal para aceptar este MVP.

## F3 — Experiencia de ensayo, móvil y funcionamiento sin conexión

**Objetivo:** convertir los materiales de estudio en una experiencia útil durante la preparación individual y el ensayo colectivo.

Actividades:
- Integrar en móvil los flujos prioritarios: acceso, espacios, repertorio, materiales y visor.
- Definir qué recursos pueden descargarse, cómo se actualizan y cómo se resuelven conflictos.
- Probar interrupciones de red, sesiones caducadas, almacenamiento local, recuperación y sincronización.
- Revisar accesibilidad, legibilidad, orientación vertical/horizontal y uso en tabletas.
- Validar permisos de director, coralista y otros roles.

**Entregables:**
- E3.1 Flujos móviles priorizados e integrados.
- E3.2 Especificación de disponibilidad offline y sincronización.
- E3.3 Matriz de pruebas de conectividad, dispositivos y permisos.
- E3.4 Informe de incidencias y accesibilidad.

**Puerta de aceptación:** las tareas incluidas en el alcance se completan en dispositivos de referencia; los escenarios offline comprometidos superan pruebas repetibles; no se producen accesos no autorizados ni pérdida silenciosa de cambios.

## F4 — Dirección y colaboración coral

**Objetivo:** facilitar que una agrupación organice y distribuya su preparación musical de forma controlada.

Actividades:
- Consolidar espacios, repertorio, asignación de materiales y comunicación vinculada al trabajo.
- Revisar roles, permisos, visibilidad y ciclo de vida de los materiales.
- Incorporar anotaciones y seguimiento solo cuando exista una definición funcional y de privacidad aceptada.
- Probar tareas reales con directores y coralistas.

**Entregables:**
- E4.1 Flujos de dirección y colaboración definidos.
- E4.2 Matriz de permisos y pruebas.
- E4.3 Guía operativa para agrupaciones.
- E4.4 Informe de validación con usuarios.

**Puerta de aceptación:** los usuarios completan las tareas del piloto y las pruebas de permisos confirman la separación entre espacios, agrupaciones y actividad privada.

## F5 — Pilotaje y evaluación de resultados

**Objetivo:** comprobar utilidad, calidad, accesibilidad y adecuación del sistema en contextos reales, sin confundir actividad de uso con impacto demostrado.

Actividades:
- Seleccionar agrupaciones voluntarias y repertorio con derechos suficientes.
- Establecer línea base y método de comparación antes de iniciar la medición.
- Formar a participantes y recoger consentimiento informado.
- Medir preparación de materiales, aprendizaje de fragmentos, incidencias, uso y satisfacción.
- Combinar métricas técnicas, revisión musical, entrevistas y registro de resultados negativos.
- Priorizar mejoras a partir de evidencias.

**Entregables:**
- E5.1 Protocolo y línea base del piloto.
- E5.2 Registro de pruebas e incidencias.
- E5.3 Informe de resultados, limitaciones y mejoras.
- E5.4 Recomendación de continuidad y ampliación.

**Puerta de aceptación:** resultados trazables, método documentado y conclusiones proporcionadas a la muestra y al diseño del piloto. No se atribuye causalidad si el método no permite demostrarla.

## F6 — Líneas avanzadas: pedagogía y evaluación individual

**Objetivo:** ampliar el estudio con funciones pedagógicas explicables y, si se valida su viabilidad, evaluación individual.

Actividades:
- Definir un modelo musical/pedagógico revisable por docentes y directores.
- Detectar dificultades, entradas y relaciones musicales solo a partir de datos suficientes y validados.
- Diseñar ejercicios explicables y vinculados a fragmentos concretos.
- Estudiar grabación voluntaria, comparación de altura y ritmo y recomendaciones privadas.
- Contrastar cualquier evaluación automática con referencias y valoración humana.
- Definir límites de fiabilidad, consentimiento, borrado y no utilización para decisiones perjudiciales.

**Entregables:**
- E6.1 Especificación pedagógica y conjunto de casos de uso.
- E6.2 Prototipo de ejercicios explicables.
- E6.3, si procede, prototipo de evaluación individual y protocolo de validación.
- E6.4 Informe de viabilidad y riesgos.

**Puerta de aceptación:** revisión por especialistas, utilidad observada y límites de error documentados. La evaluación individual no se integra como función estable si no alcanza umbrales acordados y no supera la revisión de privacidad.

## F7 — Investigación de síntesis vocal CPU

**Objetivo:** investigar una referencia cantada sintética sin convertirla en dependencia del producto ni del presupuesto esencial.

Actividades:
- Evaluar alternativas que funcionen en CPU y puedan distribuirse legalmente.
- Medir afinación, estabilidad, articulación, timbre, inteligibilidad y soporte lingüístico.
- Probar fragmentos identificados por compás, voz y versión de partitura.
- Comparar con referencias instrumentales y humanas.
- Mantener un protocolo de escucha y criterios de aceptación definidos antes de valorar resultados.

**Entregables:**
- E7.1 Estudio comparativo y requisitos.
- E7.2 Prototipo CPU, si existe alternativa viable.
- E7.3 Muestras y protocolo de escucha.
- E7.4 Decisión documentada: integrar, continuar investigando o descartar.

**Puerta de aceptación:** calidad mínima acordada por evaluación musical; funcionamiento CPU reproducible y licencias compatibles. Si no se alcanza, el producto conserva una guía instrumental y el resto del programa continúa.

## F8 — Difusión, transferencia y sostenibilidad

**Objetivo:** asegurar que los resultados puedan mantenerse, documentarse y adoptarse más allá del piloto.

Actividades:
- Preparar documentación técnica y de usuario.
- Elaborar materiales de formación y transferencia.
- Definir soporte, mantenimiento, seguridad, copias y actualización.
- Estudiar ampliación a otras formaciones musicales a partir de evidencias, no como compromiso inicial.
- Preparar un modelo de continuidad y costes recurrentes.

**Entregables:**
- E8.1 Documentación y materiales de transferencia.
- E8.2 Plan de mantenimiento y soporte.
- E8.3 Estimación de costes recurrentes.
- E8.4 Hoja de ruta posterior al proyecto.

**Puerta de aceptación:** existe un responsable de continuidad, un plan de mantenimiento realista y documentación suficiente para operar y evolucionar los resultados.

## Camino crítico y solapamientos

Camino crítico del MVP de estudio: **F0 → F1 → F2**. La experiencia móvil y offline (F3), la colaboración (F4) y el piloto (F5) se apoyan en resultados estables de F2, aunque su diseño y preparación pueden comenzar antes.

F6 y F7 son líneas posteriores o parcialmente paralelas. La síntesis vocal (F7) es expresamente opcional y no bloquea el MVP. F8 debe prepararse durante el proyecto y cerrarse con los resultados del piloto.

## Calendario y recursos

No se asignan fechas, horas ni importes ficticios. La duración se estimará después de:
1. cerrar F0 y conocer qué activos se reutilizan;
2. acordar el alcance funcional de cada entregable;
3. estimar tareas por perfiles y dependencias;
4. comprobar las reglas de elegibilidad de la convocatoria concreta.

El calendario final deberá incluir hitos, responsables, dependencias, margen para validación musical y una reserva para incidencias. La financiación se solicitará para trabajo futuro claramente delimitado; no se imputará como ejecución futura el desarrollo histórico ya realizado.
