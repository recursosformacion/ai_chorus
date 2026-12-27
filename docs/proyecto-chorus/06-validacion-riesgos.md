# Validación, impacto y gestión de riesgos

## Principios de evaluación

La evaluación debe demostrar qué funciona, en qué condiciones y con qué límites. Se distinguirán cuatro planos:

1. **Calidad técnica:** integridad de datos, generación, rendimiento, disponibilidad, seguridad y errores.
2. **Calidad musical:** correspondencia de notas, duraciones, silencios, voces, compases, repeticiones y adecuación de los materiales.
3. **Usabilidad y accesibilidad:** capacidad de directores y coralistas para completar tareas reales.
4. **Resultados e impacto:** cambios observados en preparación, aprendizaje, participación y organización coral.

No se presentará una métrica de actividad (por ejemplo, número de reproducciones) como prueba de aprendizaje o impacto cultural. Tampoco se atribuirán mejoras al sistema sin una comparación que lo permita.

## Indicadores propuestos

| Dimensión | Indicador | Método de medida | Precaución |
|---|---|---|---|
| Preparación | Tiempo necesario para preparar materiales por obra | Registro de tiempo antes/después y tareas comparables | Separar preparación manual, revisión y correcciones |
| Calidad de generación | Porcentaje de materiales que superan la revisión musical | Lista de comprobación sobre corpus validado | Publicar tamaño y composición del corpus |
| Fidelidad musical | Errores de altura, duración, silencio, voz y repetición | Comparación con referencia validada y revisión experta | Informar errores por tipo, no solo una media |
| Aprendizaje | Tiempo o número de sesiones para preparar un fragmento | Diseño piloto con fragmentos comparables | Controlar dificultad, experiencia y tiempo de práctica |
| Uso | Sesiones, materiales consultados y recurrencia | Métricas agregadas y minimizadas | No confundir uso con eficacia |
| Offline | Tareas completadas sin red y fallos de sincronización | Pruebas controladas y registro de incidencias | Definir previamente qué funciones se prometen offline |
| Accesibilidad | Tareas completadas y barreras detectadas | Pruebas con usuarios y revisión de accesibilidad | Incluir diversidad de dispositivos y capacidades |
| Satisfacción | Valoración de coralistas y directores | Encuestas breves y entrevistas | Informar muestra y tasa de respuesta |
| Privacidad y seguridad | Incidentes, accesos indebidos y cumplimiento de borrado | Registro de incidencias y pruebas de permisos | Cero incidentes observados no demuestra riesgo cero |

Antes de cada piloto se fijarán definición, unidad, línea base, muestra, método, responsable y umbral de aceptación de cada indicador. Cuando no exista línea base, se declarará como tal y se tratará la primera medición como exploratoria.

## Protocolo de validación técnica y musical

### Corpus y trazabilidad
- Seleccionar partituras con derechos suficientes para el uso previsto.
- Incluir diversidad razonable de dificultad, textura, voces, compases y particularidades.
- Registrar procedencia, versión de partitura, contrato utilizado y resultado generado.
- Mantener casos de prueba de referencia y documentar exclusiones.

### Revisión del estudio SATB
- Comparar cada material generado con la partitura de referencia.
- Revisar alturas, duraciones, silencios, entradas, asignación de voz, compases y repeticiones.
- Identificar los compases y eventos con errores, no limitarse a una valoración global.
- Separar fallos del contrato, del generador, de la reproducción y de la interfaz.
- Repetir las pruebas después de cambios relevantes y conservar resultados comparables.

### Pruebas móviles y offline
- Definir tareas concretas que deban funcionar con y sin conectividad.
- Probar pérdida y recuperación de red, expiración de sesión, descarga incompleta, actualización de recursos y sincronización.
- Verificar almacenamiento local, permisos, eliminación y comportamiento ante conflictos.
- Registrar modelo de dispositivo, sistema operativo, versión de aplicación y resultado.

### Pruebas de audio y síntesis vocal
- Identificar siempre obra, versión, voz/parte, compases y fragmento exacto.
- Evaluar afinación, estabilidad, ritmo, articulación, timbre y continuidad vocal.
- No utilizar el reconocimiento subjetivo de palabras como único criterio de calidad.
- Comparar con referencias instrumentales y, cuando proceda, interpretaciones humanas.
- La síntesis vocal será evaluada como investigación opcional y no como requisito del MVP.

## Protocolo de piloto con agrupaciones

1. Definir objetivos y tareas del piloto antes de reclutar participantes.
2. Seleccionar agrupaciones voluntarias y repertorio con derechos suficientes.
3. Explicar qué datos se recogen, para qué, durante cuánto tiempo y cómo se pueden retirar.
4. Obtener consentimiento informado cuando corresponda, especialmente para grabaciones.
5. Establecer línea base y método de comparación; evitar comparar fragmentos de dificultad muy distinta.
6. Formar a directores y participantes y ofrecer un canal de incidencias.
7. Combinar métricas técnicas, revisión musical, observación de tareas, entrevistas y encuestas.
8. Registrar abandonos, incidencias y resultados negativos.
9. Publicar conclusiones proporcionadas al tamaño y características de la muestra.

Un piloto pequeño sirve para comprobar viabilidad y detectar problemas; no permite por sí solo generalizar resultados a todas las agrupaciones.

## Riesgos y respuestas

| Riesgo | Señal o condición de activación | Mitigación y respuesta | Responsable funcional |
|---|---|---|---|
| Reutilización errónea del prototipo histórico | Se intenta contabilizar el antiguo generador textual como motor SATB o se presuponen generadores PDF/audio operativos | Registrar que el prototipo fue retirado de main y que PDF/audio no estaban implementados; presupuestar el motor musical como desarrollo nuevo | Arquitectura/desarrollo |
| Contrato musical insuficiente | Faltan notas, duraciones, letra, repeticiones o trazabilidad para un caso de uso | Versionar y ampliar el contrato; añadir casos de prueba; bloquear integración hasta aceptar el contrato | Arquitectura musical |
| Errores de generación SATB | Diferencias con la partitura en notas, ritmo, silencios o asignación de voces | Corpus de referencia, pruebas por evento y compás, revisión musical y regresión | Desarrollo y asesoría musical |
| Errores de origen OMR | La partitura de entrada contiene incertidumbre o errores | Conservar procedencia, señalar incertidumbre y permitir revisión humana; no atribuir automáticamente el error al motor de estudio | Equipo de datos/OMR |
| Dependencia excesiva de servicios externos | Cambios de API, precio, disponibilidad o licencia | Contratos desacoplados, alternativas y modo degradado; revisar condiciones antes de comprometer integración | Arquitectura |
| Offline incompleto o pérdida de cambios | Fallos al perder red, caducar sesión o sincronizar | Delimitar funciones offline, pruebas de interrupción, colas y recuperación; no prometer offline hasta validar | Desarrollo móvil/backend |
| Permisos incorrectos entre espacios | Un usuario ve o modifica datos ajenos a su ámbito | Matriz de roles, pruebas negativas, mínimo privilegio y revisión de incidencias | Seguridad/backend |
| Derechos de autor insuficientes | No se acredita permiso para almacenar, transformar, compartir o usar una obra en el piloto | Registro de procedencia y derechos; excluir material dudoso; autorización específica cuando sea necesaria | Coordinación |
| Exposición de datos personales o grabaciones | Recogida excesiva, acceso no previsto o retención indefinida | Minimización, consentimiento, acceso restringido, cifrado cuando proceda, plazos de borrado y respuesta a incidentes | Responsable de privacidad |
| Evaluación individual poco fiable | Diferencia elevada respecto a valoración humana o resultados inconsistentes | Mantenerla como experimental; explicar incertidumbre; no usarla para decisiones perjudiciales; permitir revisión humana | Investigación/pedagogía |
| Síntesis vocal de calidad insuficiente | Afinación, estabilidad, timbre o articulación por debajo del umbral acordado | Mantener guía instrumental; separar el paquete de investigación y detener integración si no alcanza calidad | Investigación vocal |
| Alcance excesivo | Se acumulan funciones sin cerrar criterios del MVP | Priorizar PT0–PT5; tratar PT6 y PT7 como ampliaciones separables; control formal de cambios | Dirección de proyecto |
| Piloto no representativo o con baja participación | Muestra pequeña, abandonos o sesgo de selección | Declarar límites, ampliar o repetir el piloto si es viable y evitar generalizaciones | Coordinación/evaluación |
| Financiación no concedida o retrasada | Convocatoria no seleccionada, resolución negativa o demora | Presupuesto modular, priorización del núcleo y plan de continuidad sin subvención garantizada | Gestión |
| Costes de mantenimiento no sostenibles | Infraestructura, soporte o actualizaciones exceden previsión | Estimar costes recurrentes, medir consumo y definir alcance de servicio sostenible | Gestión/operaciones |

## Gobierno y seguimiento

- Cada paquete tendrá una persona responsable de ejecución y otra función de aceptación cuando sea posible.
- Las puertas de fase se resolverán con evidencia: pruebas, revisión musical, acta o informe.
- Los riesgos se revisarán al inicio de cada fase y cuando cambie un contrato, dependencia, proveedor o alcance.
- Las incidencias críticas de seguridad, privacidad o derechos bloquean la publicación o el piloto afectado hasta su resolución.
- Los cambios de alcance deben reflejarse en el plan, presupuesto, calendario y matriz de riesgos.
- Las decisiones de continuar, corregir, aplazar o descartar una línea avanzada quedarán registradas.

## Evidencias mínimas que deben conservarse

- Versiones y commits de los componentes evaluados.
- Contratos, esquemas y corpus de prueba utilizados.
- Resultados de pruebas automáticas y manuales.
- Informes de revisión musical con referencias a compases y voces.
- Matriz de dispositivos y pruebas de conectividad.
- Actas de aceptación y registro de incidencias.
- Protocolo, consentimiento y resultados agregados del piloto, con datos personales minimizados.
- Justificación de costes y entregables asociados a cada paquete financiado.

La documentación de estado del proyecto debe distinguir siempre entre lo documentado, lo implementado, lo probado en CI, lo validado localmente y lo desplegado. Ninguna de estas categorías debe inferirse automáticamente de otra.
