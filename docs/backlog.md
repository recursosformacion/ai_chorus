# Backlog de Chorus

Lista priorizada acordada el 2026-11-11. El detalle de cada entrega se añade al
cerrarla.

## 1. Identidad y acceso (en curso)

- [x] Login OIDC con osap-auth (PKCE) desde Chorus: Google, GitHub, correo y alta
  de cuenta nueva en la pantalla de Auth.
- [x] Cliente OIDC `chorus-web` y callback `http://chorus-app/api/v1/auth/oidc/callback`.
- [ ] Probar el flujo completo con una cuenta real y onboarding.
- [ ] Cliente OIDC de producción y audiencia propia `chorus-api` (endurecimiento).

## 2. Editor y archivos locales

- [ ] “Abrir en MuseScore”: descarga `.mscz` y asociación de archivos; subida del
  resultado al volver.
- [ ] Recordar el `FileSystemFileHandle` (Chromium) y releer el archivo al volver
  (“Traer cambios”).
- [ ] Companion opcional con protocolo `chorus://` para abrir MuseScore en un clic.

## 3. Partituras en PDF

- [ ] Subir PDF como referencia y ejecutar OMR (Audiveris u oemer) en un worker de
  Chorus, nunca dentro de la petición HTTP.
- [ ] El resultado canónico (MusicXML/MXL + partes) se registra en OSAP; Chorus no
  crea un segundo catálogo.
- [ ] Devolver un `.mxl` provisional, abrirlo en MuseEncore y permitir corrección.
- [ ] Conservar el PDF original y marcar la procedencia en los metadatos.
- [ ] Validación automática antes de pedir revisión humana: confianza del OMR,
  esquema MusicXML, número de partes, compases por parte, duraciones, claves,
  armaduras, letra y comparación con metadatos de la obra.
- [ ] Revisión humana solo para excepciones o manuscritos complejos; cola con
  diferencias, confianza y vista comparada PDF/MusicXML.

## 4. Grupo y entidades

- [ ] Convocatorias y reuniones: orden del día, RSVP y actas.
- [ ] Agenda compartida con exportación ICS.
- [ ] Repertorio del grupo, asignación de voces/instrumentos y estado de preparación.
- [ ] Distribución de partituras y confirmación de recepción.
- [ ] Asistencia, estadísticas y justificaciones.
- [ ] Documentos, votaciones y avisos por correo al grupo.
- [ ] Permisos por rol (representante/director/miembro) y separación personal/grupo.

## 5. Plataforma

- [ ] Motor de base de datos definitivo y almacenamiento de producción.
- [ ] Despliegue con Apache/uvicorn y cabeceras de seguridad.
- [ ] Copias, restauración y verificación periódica de integridad (extender la
  comprobación SHA-256 ya disponible).

## 6. Aportaciones de usuarios a OSAP

Diseño ya existente; falta implementación:

- `D:\Proyectos\AI_OSAP\_docs\aportaciones-contrato-add-resource.md`
- `D:\Proyectos\AI_OSAP\_docs\aportaciones-esquema.md`
- `D:\Proyectos\AI_OSAP\_docs\aportaciones-modelo.md`

- [ ] Endpoint de subida de bytes en storage: `sha256`, `File` + `StorageLocation`,
  estado no público.
- [ ] osap-api: repositorio, casos de uso y endpoints de `contributions`
  (`create_work`, `add_representation`, `add_resource`).
- [ ] Resolver `work_id` desde la representación y registrar `file_id`.
- [ ] Revisión admin (aceptar/rechazar) y “Mis aportaciones”.
- [ ] Publicación solo tras aceptación; retirada/despublicación conservando historial.
- [ ] Decidir proveniencia `user` y política de cuarentena/retención.

## 7. SEO e indexación

Diagnóstico 2026-12-02:

- La migración de `/obra` y `/compositor` a `/obras` y `/composers` (301) fue el
  2026-10-18. El tráfico cayó el 2026-10-23: de ~181 clics/día a casi cero.
- Google sigue rastreando las URLs nuevas, pero muchas no están indexadas; el
  sitemap nuevo se envió el 2026-11-26.
- `/composers` está “rastreada, actualmente sin indexar”; varias fichas nuevas
  siguen como “Google no reconoce esta URL”.
- No hay `noindex`, robots ni canonical rotos en las páginas nuevas. Cloudflare
  no bloquea a Googlebot verificado; los logs muestran rastreos correctos.
- Hay URLs antiguas que devuelven 301 y algunas entradas obsoletas del sitemap
  antiguo devolvieron 404.

- [ ] Verificar en Search Console “Acciones manuales” y “Problemas de seguridad”.
- [ ] Añadir enlaces internos desde home/hubs a `/composers`, `/obras` y a las
  fichas con más clics históricos.
- [ ] Mejorar contenido y enlazado de `/composers` (hub indexable).
- [ ] Revisar el sitemap actual: excluir URLs que no existan y conservar `lastmod`.
- [ ] Solicitar indexación manual en GSC de las 20 URLs con más clics históricos.
- [ ] Medir cobertura y clics a 2 y 4 semanas; no cambiar URLs otra vez.
- [ ] Mantener la ficha pública desde storage y el índice solo para filtros.
