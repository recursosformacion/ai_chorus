# Paquetes de trabajo y presupuesto

## Criterio de presupuestación

El presupuesto se construirá a partir de entregables y tareas verificables, no de una cifra global estimada sin desglose. Cada paquete deberá identificar responsable, perfiles, dedicación, dependencias, costes directos, criterio de aceptación y evidencia.

Se distinguirán expresamente:
- **Inversión histórica:** trabajo y activos ya desarrollados. Sirve para explicar el punto de partida, pero no se presentará como gasto futuro.
- **Ejecución financiable:** tareas pendientes que se realizarán durante el proyecto y que sean elegibles en la convocatoria.
- **Continuidad:** mantenimiento, soporte, infraestructura y evolución posteriores al periodo financiado.

No se presuponen tarifas, salarios, horas, impuestos ni porcentajes de cofinanciación. Se calcularán cuando exista alcance contrastado y se conozcan las bases de la convocatoria.

## Estructura de paquetes

### PT0 — Auditoría y línea base (F0)
**Objetivo:** determinar el estado real de los activos y reducir incertidumbre técnica.

Tareas:
- Inventario de repositorios, versiones, servicios, contratos y pruebas.
- Localización y auditoría del generador de estudio histórico.
- Revisión de arquitectura, dependencias, licencias y derechos.
- Registro de evidencias y decisiones.

Entregables: E0.1–E0.4 del plan de fases.

Perfiles: arquitectura de software, desarrollo backend, revisión técnica y coordinación.

Dependencias: ninguna; es el paquete de entrada.

Aceptación: inventario reproducible, activos localizados y carencias explícitas. No se acepta una referencia documental como prueba de integración.

### PT1 — Contrato musical y validación de datos (F1)
**Objetivo:** especificar y validar la información musical que necesita el estudio.

Tareas:
- Diseño y versionado del contrato musical completo.
- Adaptadores y validadores.
- Casos de prueba y corpus con derechos suficientes.
- Verificación de trazabilidad obra/recurso/archivo/versión.

Entregables: E1.1–E1.4.

Perfiles: arquitectura, desarrollo, especialista en MusicXML/partituras y dirección o asesoría musical.

Dependencias: PT0.

Aceptación: representación suficiente de los casos acordados y pruebas reproducibles de integridad y trazabilidad.

### PT2 — Motor de estudio SATB (F2)
**Objetivo:** generar materiales de práctica por parte y conjuntos.

Tareas:
- Desarrollar el motor musical desde el contrato aprobado; reutilizar solo elementos conceptuales del prototipo antiguo si aportan valor demostrado. No presupuestar una integración de motor SATB existente.
- Generar partes y mezcla, controlar tempo y fragmentos.
- Resolver silencios, repeticiones y particularidades acordadas.
- Integrar el servicio con Chorus y registrar versiones.
- Probar calidad musical y funcional.

Entregables: E2.1–E2.4.

Perfiles: desarrollo backend, frontend, procesamiento musical y validación coral.

Dependencias: PT0 y PT1.

Aceptación: resultados correctos en el corpus acordado, con revisión de notas, duraciones, silencios, voces y repeticiones. No depende de síntesis vocal.

### PT3 — Aplicación móvil y uso offline (F3)
**Objetivo:** llevar los materiales al contexto de ensayo y garantizar los escenarios offline comprometidos.

Tareas:
- Integración de flujos móviles prioritarios.
- Descarga, almacenamiento, actualización y sincronización.
- Gestión de sesiones y recuperación de conectividad.
- Pruebas en dispositivos, orientaciones y tamaños.
- Revisión de accesibilidad y permisos.

Entregables: E3.1–E3.4.

Perfiles: desarrollo móvil, backend, QA y accesibilidad.

Dependencias: contratos de PT1 y materiales estables de PT2; el diseño puede adelantarse.

Aceptación: tareas del alcance superadas en dispositivos de referencia y escenarios offline definidos, sin pérdida silenciosa ni exposición de datos.

### PT4 — Dirección y colaboración (F4)
**Objetivo:** facilitar la organización del repertorio y la distribución de materiales dentro de cada agrupación.

Tareas:
- Flujos de dirección y colaboración.
- Roles, permisos, asignaciones y visibilidad.
- Anotaciones o seguimiento únicamente si se aprueba su alcance.
- Pruebas con directores y coralistas.

Entregables: E4.1–E4.4.

Perfiles: desarrollo, diseño de producto, seguridad y dirección coral.

Dependencias: base de espacios y permisos existente; integración con PT2 y PT3.

Aceptación: tareas del piloto completadas y matriz de permisos superada.

### PT5 — Pilotaje y evaluación (F5)
**Objetivo:** producir evidencia de utilidad y calidad en agrupaciones reales.

Tareas:
- Diseño metodológico, línea base y selección de participantes.
- Preparación de repertorio y consentimiento.
- Acompañamiento del piloto y soporte.
- Medición, entrevistas y análisis.
- Informe de resultados y recomendaciones.

Entregables: E5.1–E5.4.

Perfiles: coordinación, investigación/evaluación, docentes o directores, soporte y análisis de datos.

Dependencias: versión piloto estable de PT2 y los paquetes móviles/colaborativos incluidos en el alcance del piloto.

Aceptación: protocolo aplicado, datos trazables, resultados negativos incluidos y conclusiones proporcionadas al tamaño y diseño de la muestra.

### PT6 — Pedagogía y evaluación individual (F6)
**Objetivo:** investigar y prototipar funciones avanzadas explicables.

Tareas:
- Modelo de dificultades y ejercicios.
- Revisión musical/pedagógica.
- Prototipo y evaluación de utilidad.
- Estudio separado de análisis de grabaciones, privacidad y errores.

Entregables: E6.1–E6.4.

Perfiles: pedagogía musical, análisis musical, procesamiento de audio, desarrollo y protección de datos.

Dependencias: contrato musical validado y resultados fiables de PT2. La evaluación individual requiere además un protocolo específico de grabación y consentimiento.

Aceptación: revisión especializada y límites documentados; no se convierte automáticamente en función de producción.

### PT7 — Investigación de síntesis vocal CPU (F7, opcional)
**Objetivo:** evaluar una voz sintética de referencia en CPU sin condicionar el producto esencial.

Tareas:
- Comparativa técnica y de licencias.
- Pruebas de afinación, timbre, estabilidad, articulación y lenguas.
- Protocolo de escucha con compases, voces y fragmentos identificados.
- Decisión de integración o descarte.

Entregables: E7.1–E7.4.

Perfiles: investigación de síntesis vocal, desarrollo CPU y evaluación musical.

Dependencias: corpus y contrato musical validados; puede avanzar en paralelo con el MVP.

Aceptación: umbrales de calidad acordados y resultados reproducibles. Si no se alcanzan, se cierra con recomendación de no integración. Este paquete debe poder eliminarse del presupuesto sin afectar PT2.

### PT8 — Transferencia y sostenibilidad (F8)
**Objetivo:** documentar, transferir y mantener los resultados.

Tareas:
- Documentación técnica y de usuario.
- Formación y materiales de adopción.
- Plan de soporte, mantenimiento y seguridad.
- Estimación de costes recurrentes y hoja de ruta.

Entregables: E8.1–E8.4.

Perfiles: documentación, formación, soporte, gestión y arquitectura.

Dependencias: se inicia desde el comienzo y se cierra con resultados de PT5.

Aceptación: documentación revisada, responsables identificados y plan de continuidad costeado.

## Resumen de dependencias

| Paquete | Depende de | Naturaleza |
|---|---|---|
| PT0 | — | Previo y obligatorio |
| PT1 | PT0 | Camino crítico |
| PT2 | PT0 + PT1 | Camino crítico del MVP |
| PT3 | PT1 + PT2 | Producto y validación offline |
| PT4 | Base de espacios/permisos + PT2/PT3 | Colaboración |
| PT5 | PT2 y alcance de PT3/PT4 | Evidencia de uso |
| PT6 | PT1 + PT2 | Avanzado, posterior |
| PT7 | PT1/corpus | Opcional y paralelo |
| PT8 | Transversal; cierre tras PT5 | Continuidad |

## Plantilla económica por paquete

Completar para cada PT una ficha con:

| Campo | Qué debe documentarse |
|---|---|
| Tareas | Actividades concretas, no conceptos genéricos |
| Perfil | Función profesional necesaria |
| Horas | Estimación por tarea y perfil, justificada |
| Coste horario | Coste real o módulo admisible según bases |
| Personal | Horas × coste aplicable |
| Servicios externos | Proveedor, alcance, necesidad y oferta si procede |
| Infraestructura | Recursos, periodo y criterio de imputación |
| Otros costes | Solo si están permitidos y justificados |
| Impuestos | Tratamiento según régimen y convocatoria |
| Cofinanciación | Aportación propia y otras fuentes, sin duplicidades |
| Evidencia | Entregable, prueba, acta o factura justificativa |
| Riesgos | Desviación probable y medida de contingencia |

## Reglas para cerrar el presupuesto

1. No estimar horas de integración antes de PT0: primero hay que saber qué puede reutilizarse.
2. Separar desarrollo nuevo, adaptación, integración, pruebas, documentación y coordinación.
3. No duplicar tareas entre PT2, PT3 y PT4.
4. Presupuestar validación musical y pruebas con usuarios; no tratarlas como trabajo residual.
5. La síntesis vocal (PT7) será una opción separable, con presupuesto propio y sin bloquear el MVP.
6. No incluir costes históricos como gasto futuro ni imputar dos veces personal o infraestructura.
7. Reservar margen para correcciones derivadas del piloto, si las bases lo permiten.
8. Adaptar conceptos, porcentajes, elegibilidad, impuestos y justificación a la convocatoria concreta.

## Escenarios de alcance

- **Núcleo financiable:** PT0, PT1, PT2 y la validación mínima necesaria. Produce una base musical y un MVP SATB verificable.
- **Producto de ensayo:** núcleo + PT3 + PT4 + PT5. Añade experiencia móvil, colaboración y evidencia en agrupaciones.
- **Ampliación avanzada:** producto de ensayo + PT6. Añade investigación pedagógica y, si procede, evaluación individual.
- **Investigación opcional:** PT7 se incorpora solo si hay presupuesto, viabilidad y calidad suficiente.

No se asignan importes ni duraciones hasta disponer de estimaciones contrastadas y de una convocatoria seleccionada. El presupuesto definitivo debe incluir costes recurrentes posteriores y explicar cómo se sostendrá el servicio si no se obtiene financiación adicional.
