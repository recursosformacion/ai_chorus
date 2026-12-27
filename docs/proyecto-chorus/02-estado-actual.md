# Estado actual y evidencias

Revisión documental estática inicial, 2026-12-27. No se han ejecutado pruebas ni verificado producción en esta revisión.

| Componente | Evidencia y situación |
|---|---|
| Chorus backend | API, espacios, grupos y biblioteca documentados en docs/workspaces-and-preparation.md y docs/integration-contracts.md. Verificar despliegue y versión antes de declarar disponibilidad. |
| Chorus móvil | Repositorio Chorus, docs/INTEGRATION.md: integración de autenticación, espacios, preparación y archivos. Validación funcional y offline pendiente de inventario. |
| Persistencia | docs/v6-pilot-schema.md: piloto SQLite y pruebas CI documentadas; no equivale a validación del motor definitivo. |
| Estudio musical | docs/study-module.md y docs/existing-implementation-assessment.md describen antecedentes. La documentación histórica de AI_GAMEPC2 ubica código en src/chorus; ese directorio no aparece en el árbol main consultado. Localizar implementación y revisión antes de contabilizarla. |
| Contrato Score | AI_GAMEPC2: src/osap/domain/score_contract.py, versión 1. Transporta metadatos estructurales y calidad; no contiene notas ni letra detallada para ejercicios avanzados. |
| Catálogo OSAP | Plataforma existente; verificar contratos vigentes y compatibilidad V6 para cada integración. |
| OMR | Servicio especializado de conversión y verificación; inventariar versión, métricas y límites antes del piloto. |
| Voice | Investigación experimental; síntesis cantada CPU, calidad y afinación pendientes de validación. No dependencia obligatoria del MVP. |

## Evidencias pendientes
- Identificar commits y versiones exactas por componente.
- Localizar el generador de estudio y ejecutar sus pruebas en entorno aislado.
- Verificar contratos API, persistencia, permisos y funcionamiento sin conexión.
- Registrar muestras musicales con derechos suficientes y resultados reproducibles.
- Diferenciar implementado, probado en CI, validado localmente y desplegado.

## Fuentes
- [OSAP API](https://github.com/recursosformacion/AI_GAMEPC2)
- [Chorus móvil](https://github.com/recursosformacion/Chorus)
- [OMR](https://github.com/recursosformacion/AI_osap_omr)
- [Voice](https://github.com/recursosformacion/ai_osap-voice)
- [Storage](https://github.com/recursosformacion/AI_osap-storage)
- Documentación técnica de este repositorio.
