-- Chorus: perfiles musicales múltiples por miembro y grupo (CH-020).
--
-- Una misma persona en una banda o coral puede desempeñar más de una voz o
-- instrumento (p. ej. Bajo y Trompeta) manteniendo una única fila de pertenencia
-- en `group_members` (asistencia, permisos y notificaciones no se duplican).
-- El reparto automático de partituras evalúa todas las filas activas de
-- `group_member_parts`.

CREATE TABLE IF NOT EXISTS `group_member_parts` (
    `id` VARCHAR(191) NOT NULL,
    `group_member_id` VARCHAR(191) NOT NULL,
    `section_id` VARCHAR(191) NULL,
    `voice_code` VARCHAR(64) NULL,
    `voice_label` VARCHAR(128) NULL,
    `musical_role_id` VARCHAR(191) NULL,
    `is_section_leader` TINYINT(1) NOT NULL DEFAULT 0,
    `is_primary` TINYINT(1) NOT NULL DEFAULT 0,
    `active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` VARCHAR(64) NOT NULL,
    `updated_at` VARCHAR(64) NOT NULL,
    PRIMARY KEY (`id`),
    KEY `idx_gmp_member_active` (`group_member_id`, `active`),
    KEY `idx_gmp_section` (`section_id`),
    KEY `idx_gmp_voice_code` (`voice_code`),
    CONSTRAINT `fk_gmp_member` FOREIGN KEY (`group_member_id`) REFERENCES `group_members` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_gmp_section` FOREIGN KEY (`section_id`) REFERENCES `group_sections` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_gmp_musical_role` FOREIGN KEY (`musical_role_id`) REFERENCES `group_roles` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Backfill idempotente desde `group_members`: convierte el perfil musical único
-- heredado en el perfil primario (`is_primary = 1`) de `group_member_parts`.
INSERT IGNORE INTO `group_member_parts` (
    `id`, `group_member_id`, `section_id`, `voice_code`, `voice_label`,
    `musical_role_id`, `is_section_leader`, `is_primary`, `active`,
    `created_at`, `updated_at`
)
SELECT
    CONCAT('gmp_', gm.`id`),
    gm.`id`,
    gm.`section_id`,
    NULLIF(TRIM(gm.`voice_code`), ''),
    NULLIF(TRIM(gm.`voice_label`), ''),
    gm.`musical_role_id`,
    COALESCE(gm.`is_section_leader`, 0),
    1,
    1,
    COALESCE(gm.`joined_at`, gm.`updated_at`, '1970-01-01T00:00:00Z'),
    COALESCE(gm.`updated_at`, gm.`joined_at`, '1970-01-01T00:00:00Z')
FROM `group_members` gm
WHERE gm.`section_id` IS NOT NULL
   OR NULLIF(TRIM(gm.`voice_code`), '') IS NOT NULL
   OR NULLIF(TRIM(gm.`voice_label`), '') IS NOT NULL
   OR gm.`musical_role_id` IS NOT NULL
   OR COALESCE(gm.`is_section_leader`, 0) = 1;
