# Catálogo de servicios de Chorus

**Versión:** 2 · 2026-12-27  
**Naturaleza:** catálogo funcional para planificación y financiación. No equivale a una declaración de disponibilidad en producción.

Este catálogo describe Chorus como un servicio de trabajo musical y coral de extremo a extremo. El motor SATB es una herramienta importante, pero no agota el producto: Chorus también organiza la biblioteca personal, prepara repertorio, gestiona espacios colectivos y acompaña el trabajo de ensayo.

## 1. Cómo leer el estado de cada servicio

Se utilizan cuatro categorías para evitar confundir desarrollo con resultados:

- **Disponible según documentación del repositorio:** existe código o una función descrita como implementada. Antes de presentarla como servicio operativo debe comprobarse la versión desplegada y realizar una prueba de aceptación.
- **Implementación previa por integrar:** existe una implementación histórica en otro repositorio, pero no se ha demostrado su integración y funcionamiento en el Chorus actual.
- **En desarrollo / validación pendiente:** hay una base técnica o una decisión de diseño, pero faltan pruebas funcionales, integración o validación con usuarios.
- **Objetivo:** capacidad prevista; no debe anunciarse como disponible.

Las referencias a documentación técnica al final de cada ficha permiten rastrear la afirmación y preparar evidencias verificables.

## 2. Servicios de biblioteca y trabajo musical personal

### 2.1 Biblioteca musical personal

- **Necesidad:** disponer de un lugar propio para reunir, consultar y organizar partituras y materiales, sin depender de pertenecer a una agrupación.
- **Usuarios:** músicos, cantantes, directores, compositores y arreglistas.
- **Servicio:** espacio personal, colecciones y organización de obras propias; consulta de obras y recursos del catálogo OSAP mediante sus APIs oficiales.
- **Valor:** combina el acceso a un catálogo compartido con un espacio de trabajo privado. La referencia a una obra de OSAP no implica copiarla ni apropiarse de ella.
- **Base técnica:** API y base de datos propias de Chorus; identidad delegada en osap-auth; lectura del catálogo OSAP; modelo Work → Resource → File para las obras propias.
- **Estado documental:** biblioteca personal, colecciones, proxy de búsqueda/lectura OSAP y referencias externas figuran como implementados en el roadmap. La persistencia V6 propia sigue teniendo límites y decisiones pendientes.
- **Validación necesaria:** recorrido completo de alta, consulta, permisos, integridad de ficheros, recuperación y comportamiento con recursos OSAP no disponibles.

### 2.2 Creación y edición de partituras

- **Necesidad:** iniciar una obra propia o trabajar sobre una fuente musical autorizada.
- **Usuarios:** compositores, arreglistas, directores y músicos que preparan sus materiales.
- **Servicio:** seleccionar una representación consultable de OSAP o comenzar una partitura en blanco; abrirla en MuseEncore; recibir el MusicXML comprimido exportado y materializar una obra propia en Chorus.
- **Valor:** permite pasar de la consulta a la creación sin modificar el original del catálogo.
- **Base técnica:** Chorus API orquesta el borrador, la entrega temporal al editor, la carga autenticada del MXL y la creación Work → Resource → File.
- **Estado documental:** flujo de borradores y puente de apertura/recepción MXL descritos como implementados; el usuario debe devolver el archivo exportado porque no se ha documentado un callback de exportación directa desde MuseEncore. El versionado completo y la revisión sin sobrescritura siguen pendientes.
- **Validación necesaria:** prueba de extremo a extremo con obra nueva y obra derivada de OSAP, incluidos errores de carga, cancelación, permisos y preservación de versiones.

### 2.3 Proyectos y espacios personales

- **Necesidad:** trabajar en repertorios o proyectos propios sin crear un grupo ni compartir los materiales.
- **Usuarios:** cualquier usuario individual, incluidos músicos que no pertenecen a una agrupación.
- **Servicio:** crear espacios personales y proyectos privados, incorporar trabajos de preparación y adjuntar materiales.
- **Valor:** Chorus no exige que la colaboración sea el punto de partida; una persona puede utilizarlo como entorno privado de organización y trabajo.
- **Base técnica:** espacios `personal` y `project`, propiedad por usuario, trabajos de preparación y almacenamiento privado.
- **Estado documental:** modelo, API y reglas de autorización descritos como implementados sobre MariaDB 10.4.32.
- **Validación necesaria:** comprobar aislamiento entre usuarios, propiedad de ficheros, eliminación de referencias sin borrar originales y continuidad del espacio al abandonar un grupo.

## 3. Servicios de agrupación, repertorio y ensayo

### 3.1 Espacios colectivos y gestión de agrupaciones

- **Necesidad:** organizar el trabajo musical de una coral o conjunto en un ámbito compartido y con responsabilidades diferenciadas.
- **Usuarios:** directores, responsables de grupo, miembros y responsables de sección.
- **Servicio:** espacio general del grupo y proyectos compartidos; membresías activas; organización de secciones y roles; permisos de consulta y gestión.
- **Valor:** cada persona conserva su espacio privado y participa en los espacios colectivos según su pertenencia y sus permisos. Los permisos no se confunden con la propiedad personal.
- **Base técnica:** entidades Space, Group y membresías; comprobación de autorización en backend; recursos y ficheros compartidos con restricciones por sección.
- **Estado documental:** modelo de espacios, reglas de acceso y migraciones se describen como consolidados e implementados. La aceptación real debe comprobarse en la versión que se vaya a pilotar.
- **Validación necesaria:** pruebas de acceso directo por identificador, baja/expulsión de miembros, cambios de sección y descargas restringidas.

### 3.2 Preparación de repertorio y programas

- **Necesidad:** reunir todo lo necesario para preparar una obra o un concierto sin dispersar partituras y audios entre carpetas y conversaciones.
- **Usuarios:** directores y miembros autorizados.
- **Servicio:** crear trabajos de preparación dentro de un espacio; asociar obras y Resources; adjuntar partituras completas, particellas, audios, vídeos, letras y otros materiales admitidos; ordenar los elementos y clasificarlos por voz o instrumento.
- **Valor:** cada preparación reúne los materiales de referencia en un contexto compartido y conserva su procedencia. Una referencia a un File no crea una copia innecesaria.
- **Base técnica:** PreparationWork, PreparationWorkItem y PreparationWorkFile; relación con Work, Resource y File; permisos derivados del espacio.
- **Estado documental:** el modelo y los flujos de preparación se documentan como implementados. Se describen cargas desde ordenador y Google Drive, clasificación por nombre y sección, y vista de trabajo con visor PDF y reproductor multimedia.
- **Validación necesaria:** ensayo con repertorio real, carpetas heterogéneas, nombres ambiguos, límites de tamaño, enlaces Drive caducados y permisos de cada sección.

### 3.3 Visor y reproducción de materiales

- **Necesidad:** consultar partituras y escuchar referencias durante el estudio y el ensayo, reduciendo cambios entre aplicaciones.
- **Usuarios:** todos los miembros con acceso al trabajo.
- **Servicio:** visualizar partituras PDF multipágina y acceder a pistas de audio o vídeo incorporadas a la preparación; seleccionar materiales y pistas según la organización del trabajo.
- **Valor:** mantiene partitura y recursos sonoros en el mismo contexto de preparación.
- **Base técnica:** almacenamiento privado, autorización de descargas, visor web y reproductores del cliente.
- **Estado documental:** la documentación describe una pantalla de preparación a pantalla completa con visor PDF y reproductor integrado. No debe confundirse con un reproductor de estudio sincronizado con MusicXML ni con una mezcla de pistas avanzada.
- **Validación necesaria:** formatos, navegadores y dispositivos; sincronización humana de referencias; manejo de archivos grandes y restricciones de acceso.

### 3.4 Agenda y coordinación

- **Necesidad:** coordinar ensayos, conciertos y otras actividades vinculadas al trabajo de la agrupación.
- **Usuarios:** directores, responsables y miembros.
- **Servicio:** agenda asociada al entorno de grupo, eventos y datos de participación según las capacidades documentadas.
- **Valor:** conecta la preparación musical con la organización práctica de la actividad colectiva.
- **Base técnica:** API y persistencia de Chorus; permisos del espacio y del grupo.
- **Estado documental:** la agenda aparece incluida en el runtime descrito por el README y en la documentación de espacios. Deben verificarse los flujos exactos y el alcance de las notificaciones antes de ofrecerlos como capacidad cerrada.
- **Validación necesaria:** creación y edición de eventos, zonas horarias, cambios, confirmaciones, visibilidad y experiencia móvil.

### 3.5 Comunicación y documentación del grupo

- **Necesidad:** conservar información y comunicaciones relacionadas con la actividad musical en un lugar común.
- **Usuarios:** miembros y responsables autorizados.
- **Servicio:** mensajería y artículos/contenidos dentro de la aplicación, según los módulos presentes en el runtime descrito.
- **Valor:** reduce la dispersión de instrucciones, notas y documentación de trabajo.
- **Base técnica:** API y persistencia propias de Chorus, con autorización contextual.
- **Estado documental:** mensajería y artículos se enumeran entre las capacidades del backend; falta una validación funcional independiente de cada flujo.
- **Validación necesaria:** permisos, moderación, edición, notificaciones, conservación y exportación de información.

## 4. Servicios especializados de estudio coral

### 4.1 Generación de materiales de estudio por cuerda (Chorus Study)

- **Necesidad:** ayudar a cada cantante a preparar su parte sin perder la referencia del conjunto.
- **Usuarios:** cantantes, responsables de cuerda y directores.
- **Servicio objetivo:** seleccionar cuerda, obtener materiales específicos, destacar o atenuar voces, practicar con o sin la propia voz, repetir fragmentos y trabajar con tempo ajustable.
- **Valor:** facilita el estudio autónomo y la preparación individual antes del ensayo colectivo.
- **Base técnica prevista:** módulo de generación integrado en Chorus, que recibe una partitura autorizada mediante un adaptador y devuelve materiales vinculados a la obra y a su versión.
- **Estado documental:** el prototipo histórico sí se ha localizado en las ramas antiguas `AI_GAMEPC2/power-mat` y `AI_GAMEPC2/v6`, pero fue retirado de `AI_GAMEPC2/main` por el commit `d0784ef` del 13-12-2026. Su único generador funcional producía un resumen textual de metadatos; los generadores PDF y audio y el exportador PDF estaban sin implementar. No era un motor SATB ni generaba particellas o pistas cantadas. No existe un módulo de estudio integrado en `ai_chorus/main`.
- **Validación necesaria:** diseñar el contrato musical completo, implementar o reconstruir el motor, probar extracción real por cuerda y generar materiales reproducibles. No contabilizar el prototipo histórico como motor reutilizable ni presentar Chorus Study como función integrada y operativa.

### 4.2 Estudio guiado y explicación musical

- **Necesidad:** saber qué fragmentos requieren atención y comprender por qué pueden resultar difíciles.
- **Usuarios:** cantantes, estudiantes y directores.
- **Servicio objetivo:** señalar saltos, ritmos complejos, silencios antes de entradas, patrones repetidos y relaciones entre voces; proponer ejercicios contextualizados y explicar el motivo de cada señalamiento.
- **Valor:** transforma una partitura en una guía de trabajo comprensible, en lugar de limitarse a reproducir una pista.
- **Base técnica prevista:** análisis sobre datos musicales estructurados y reglas pedagógicas trazables. El contrato de entrada debe incluir notas, alturas, duraciones, posición temporal, voces, silencios, compases, tempo y letra cuando proceda.
- **Estado documental:** objetivo de evolución. El ScoreContract documentado contiene metadatos estructurales y de calidad, pero no toda la secuencia musical necesaria para estas funciones avanzadas.
- **Validación necesaria:** contrato musical completo, precisión de detección, explicabilidad y evaluación con directores y cantantes.

### 4.3 Guías vocales y trabajo con el texto

- **Necesidad:** disponer de una referencia vocal para aprender melodía, entradas y pronunciación.
- **Usuarios:** cantantes y directores.
- **Servicio objetivo:** guías cantadas por cuerda, tratamiento de sílabas, melismas, sinalefas y distintos idiomas; alternativa instrumental cuando no exista una guía vocal adecuada.
- **Valor:** puede facilitar el aprendizaje de repertorio multilingüe y reducir la dependencia de grabaciones de referencia difíciles de conseguir.
- **Base técnica prevista:** MusicXML/MXL validado, conversión fonética y un servicio de síntesis vocal desacoplado del núcleo de Chorus.
- **Estado documental:** objetivo experimental. La síntesis vocal no debe ser una dependencia obligatoria del servicio básico; su calidad, afinación, inteligibilidad y cobertura lingüística requieren pruebas específicas.
- **Validación necesaria:** muestras comparables por idioma y cuerda, evaluación musical y fonética, estabilidad de afinación y alternativas cuando el resultado no sea aceptable.

### 4.4 Práctica individual con audio propio

- **Necesidad:** que el cantante pueda contrastar su interpretación y localizar aspectos que debe revisar.
- **Usuarios:** cantantes que decidan utilizar esta función.
- **Servicio objetivo:** grabación voluntaria, comparación orientativa de afinación, ritmo y entradas, historial privado y recomendaciones de práctica.
- **Valor:** ofrece una referencia de progreso sin convertir una estimación automática en una calificación absoluta.
- **Base técnica prevista:** captura en el cliente, análisis de audio y almacenamiento privado bajo control del usuario.
- **Estado documental:** objetivo; no se considera disponible.
- **Validación necesaria:** consentimiento explícito, calidad y límites del análisis, tratamiento de ruido y latencia, política de conservación/borrado y evaluación humana. No compartir grabaciones individuales con el director por defecto.

### 4.5 Seguimiento pedagógico por cuerda o conjunto

- **Necesidad:** que la dirección pueda orientar el ensayo a partir de dificultades reales, sin invadir la privacidad individual.
- **Usuarios:** directores y responsables de sección; indirectamente, cantantes.
- **Servicio objetivo:** compartir voluntariamente dificultades o progreso y presentar información agregada por fragmento o cuerda.
- **Valor:** permite dedicar el tiempo de ensayo a los puntos que más lo necesitan.
- **Base técnica prevista:** permisos del espacio, consentimiento granular y agregación que evite exponer datos personales innecesarios.
- **Estado documental:** objetivo.
- **Validación necesaria:** definir qué se comparte, con quién, durante cuánto tiempo y con qué umbral de agregación; probar que no se pueda reconstruir el comportamiento individual sin autorización.

## 5. Servicios móviles y continuidad de trabajo

### 5.1 Acceso desde móvil y tableta

- **Necesidad:** consultar el repertorio y los materiales durante ensayos y actividades fuera del escritorio.
- **Usuarios:** cantantes, directores y responsables.
- **Servicio objetivo:** cliente móvil que acceda a espacios, obras, materiales, PDF y recursos de audio/vídeo, con una interfaz adecuada a orientación vertical y horizontal.
- **Valor:** acerca la preparación al lugar donde se canta y ensaya.
- **Base técnica:** aplicación Flutter independiente, autenticación nativa y APIs de Chorus.
- **Estado documental:** existe un repositorio móvil y documentación de integración; la cobertura funcional y la validación en dispositivos deben registrarse por separado.
- **Validación necesaria:** matriz de dispositivos, accesibilidad, autenticación, descarga, reproducción, errores de red y recuperación de sesión.

### 5.2 Trabajo sin conexión

- **Necesidad:** poder continuar un ensayo cuando la conectividad es deficiente o desaparece.
- **Usuarios:** miembros que utilizan materiales previamente autorizados.
- **Servicio objetivo:** disponibilidad local de materiales descargados, consulta y reproducción offline, con sincronización posterior de los cambios permitidos.
- **Valor:** aporta resiliencia en salas, iglesias y espacios donde la conexión no está garantizada.
- **Base técnica prevista:** caché local controlada, manifiestos de contenido, almacenamiento seguro y política explícita de sincronización/conflictos.
- **Estado documental:** objetivo de la aplicación móvil; no se declara validado.
- **Validación necesaria:** comportamiento en pérdida de Wi-Fi, caducidad de permisos, espacio disponible, revocación de acceso y conflictos al reconectar.

## 6. Servicios de interoperabilidad y confianza

### 6.1 Integración con el catálogo OSAP

- **Necesidad:** reutilizar un catálogo musical compartido sin duplicar ni modificar sus registros.
- **Usuarios:** cualquier usuario de Chorus que tenga derecho a consultar los recursos correspondientes.
- **Servicio:** búsqueda, consulta y lectura de Works, Resources y Files a través de las APIs autorizadas.
- **Valor:** conecta el trabajo coral con un catálogo más amplio y conserva la procedencia de los materiales.
- **Estado documental:** proxy de lectura descrito como implementado. La escritura/publicación en OSAP no forma parte del flujo actual.
- **Límite:** tener una referencia o poder descargar un recurso no concede automáticamente derechos para transformarlo, distribuirlo o publicarlo.
- **Validación necesaria:** contrastar contratos de la API desplegada, permisos, disponibilidad, cuotas, atribución y derechos de cada fuente.

### 6.2 Identidad, permisos y trazabilidad

- **Necesidad:** asegurar que cada persona accede únicamente a sus datos y a los materiales de los espacios en los que participa.
- **Usuarios:** todas las personas y agrupaciones.
- **Servicio:** autenticación delegada, propiedad de datos, permisos contextuales, restricciones por sección y trazabilidad de origen/versiones.
- **Valor:** permite combinar biblioteca privada y colaboración sin convertir el acceso a un grupo en acceso a toda la biblioteca personal.
- **Estado documental:** autenticación delegada y reglas de espacios descritas en el runtime y en los contratos técnicos; quedan verificaciones de seguridad y endurecimiento.
- **Validación necesaria:** pruebas negativas de autorización, revocación, sesiones, acceso a ficheros por identificador y revisión de retención/borrado.

## 7. Resumen de madurez

| Área | Situación según documentación | Qué falta para considerarla servicio validado |
|---|---|---|
| Identidad y espacios | Implementación documentada | Prueba de aceptación y auditoría de permisos |
| Biblioteca y colecciones | Implementación documentada | Recorrido integral y cierre de límites V6 |
| Consulta OSAP | Lectura por API documentada | Contratos de producción, cuotas y derechos |
| Creación y edición MXL | Flujo documentado | Versionado completo y aceptación extremo a extremo |
| Preparación de repertorio | Modelo y API documentados | Piloto con repertorio y usuarios reales |
| Visor PDF y multimedia | Función descrita en la interfaz | Matriz de formatos/dispositivos y pruebas de ensayo |
| Agenda, mensajería y artículos | Módulos enumerados en runtime | Validación funcional por módulo |
| Chorus Study SATB | Prototipo histórico retirado; no hay motor integrado | Contrato musical, desarrollo del motor e integración |
| Estudio guiado | Objetivo | Datos musicales completos y evaluación pedagógica |
| Síntesis vocal | Experimental/objetivo | Calidad vocal y musical demostrada |
| Evaluación individual | Objetivo | Prototipo, consentimiento y validación de precisión |
| Cliente móvil | Repositorio y contratos documentados | Cobertura funcional y pruebas en dispositivos |
| Trabajo offline | Objetivo | Sincronización, seguridad y pruebas de desconexión |

## 8. Principios que deben cumplir todos los servicios

1. **Privacidad por defecto:** la biblioteca personal y las grabaciones no se comparten automáticamente.
2. **Permisos verificables:** cada lectura y descarga se autoriza en el servidor; conocer un identificador no concede acceso.
3. **Procedencia:** conservar el origen de la obra, Resource, File y versión utilizada para generar materiales.
4. **Derechos:** distinguir acceso técnico de permiso para transformar, reproducir o distribuir.
5. **Interoperabilidad:** utilizar los contratos V6 y las APIs oficiales; no crear un catálogo paralelo ni escribir directamente en las tablas OSAP.
6. **Degradación segura:** las funciones experimentales —en especial síntesis vocal y evaluación automática— no deben impedir el uso de biblioteca, preparación y reproducción básica.
7. **Accesibilidad y robustez:** diseñar para distintos dispositivos y tolerar conectividad limitada, sin anunciar capacidades offline hasta verificarlas.
8. **Transparencia:** explicar por qué se propone un ejercicio o se señala una dificultad; mostrar incertidumbre cuando exista análisis automático.
9. **Control humano:** el director y el cantante conservan la decisión musical; las sugerencias automáticas no sustituyen el criterio artístico o pedagógico.

## 9. Documentación técnica relacionada

- [README y alcance de Chorus](../README.md)
- [Arquitectura](../architecture.md)
- [Espacios de trabajo y preparación](../workspaces-and-preparation.md)
- [Contratos de integración](../integration-contracts.md)
- [Módulo Chorus Study](../study-module.md)
- [Auditoría de la implementación anterior](../existing-implementation-assessment.md)
- [Revisión del ScoreContract](../score-contract-review.md)
- [Roadmap](../roadmap.md)
- [Integración móvil](https://github.com/recursosformacion/Chorus/blob/main/docs/INTEGRATION.md) — ruta referencial; confirmar disponibilidad y contenido al preparar la entrega de evidencias.
