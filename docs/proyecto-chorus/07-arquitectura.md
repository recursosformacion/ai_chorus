# Arquitectura objetivo

## Fronteras
- OSAP: catálogo, búsqueda, adquisición y validación de fuentes.
- OMR: reconocimiento de PDF e imágenes y revisión de MusicXML.
- Voice: síntesis vocal experimental; servicio opcional.
- Chorus: espacios, repertorio, materiales, estudio y ensayo.
- Auth y Storage: identidad y almacenamiento mediante contratos autorizados.

## Flujo propuesto
Fuente autorizada → partitura validada → contrato musical versionado → análisis Chorus → generación de materiales → biblioteca del espacio → cliente web/móvil → práctica y seguimiento consentido.

## Contrato de estudio
El contrato actual documentado contiene metadatos estructurales y calidad, no toda la secuencia musical. Antes de generar ejercicios se requiere definir notas, alturas, duración, posición temporal, voces, silencios, compases, tempo, letra y repetición. Separar compás impreso de ocurrencia en la reproducción. Conservar procedencia, versión y diagnósticos. No asumir que una referencia externa equivale a permiso de transformación.

## Motor propuesto
1. Normalización y validación del contrato.
2. Identificación de voces y selección de fragmentos.
3. Análisis musical y reglas pedagógicas explicables.
4. Generación de materiales y manifiesto de sincronización.
5. Persistencia con versión y permisos del espacio.
6. Reproducción y descarga offline en cliente.

## Datos y privacidad
Los datos individuales de práctica son privados por defecto. El director recibe únicamente información compartida con consentimiento y permisos. Definir retención, borrado y sincronización antes de habilitar grabaciones. No exponer rutas físicas ni credenciales.

## Decisiones pendientes
Contrato musical completo, motor de audio, estrategia de sincronización, formatos offline, límites de procesamiento, versionado y política de derechos. Registrar decisiones en ADR antes de implementar.
