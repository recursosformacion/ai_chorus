-- Chorus: rol musical "Jefe/a de sección" en los grupos existentes.
-- La jefatura de sección es un rol musical del catálogo ya existente; no crea
-- una nueva categoría de permisos administrativos. Habilita preparar/editar
-- obras, igual que la dirección musical.

INSERT INTO group_roles
    (id, legacy_id, group_id, scope, code, name, parent_id, sort_order, active, created_at, updated_at)
SELECT
    UUID(),
    CONCAT(g.id, ':musical:jefatura_seccion'),
    g.id,
    'musical',
    'jefatura_seccion',
    'Jefe/a de sección',
    NULL,
    35,
    1,
    DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%dT%H:%i:%sZ'),
    DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%dT%H:%i:%sZ')
FROM groups g
WHERE NOT EXISTS (
    SELECT 1 FROM group_roles r
    WHERE r.group_id = g.id
      AND r.scope = 'musical'
      AND r.code = 'jefatura_seccion'
);
