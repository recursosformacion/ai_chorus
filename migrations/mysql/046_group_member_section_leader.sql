-- Chorus: marcar jefes de sección.
-- Los jefes de sección pueden editar y quitar obras de preparación (no crear
-- obras nuevas, que sigue reservado a gestores/dirección).

SET @col_exists = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'group_members'
      AND COLUMN_NAME = 'is_section_leader'
);
SET @sql = IF(@col_exists = 0,
    'ALTER TABLE `group_members` ADD COLUMN `is_section_leader` TINYINT(1) NOT NULL DEFAULT 0 AFTER `section_id`',
    'SELECT ''is_section_leader already present'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_exists = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'group_members'
      AND INDEX_NAME = 'idx_group_members_section_leader'
);
SET @sql = IF(@idx_exists = 0,
    'CREATE INDEX `idx_group_members_section_leader` ON `group_members` (`group_id`, `is_section_leader`)',
    'SELECT ''idx_group_members_section_leader already present'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
