-- Chorus: solicitudes de acceso a grupos y método de incorporación.
-- status ya es VARCHAR(32): se añaden los valores 'pending' y 'rejected'.
-- join_method: code | request | invite | admin | legacy.

SET @col_exists = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'group_members'
      AND COLUMN_NAME = 'join_method'
);
SET @sql = IF(@col_exists = 0,
    'ALTER TABLE `group_members` ADD COLUMN `join_method` VARCHAR(16) NULL',
    'SELECT ''join_method already present'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_exists = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'group_members'
      AND COLUMN_NAME = 'requested_at'
);
SET @sql = IF(@col_exists = 0,
    'ALTER TABLE `group_members` ADD COLUMN `requested_at` VARCHAR(64) NULL',
    'SELECT ''requested_at already present'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_exists = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'group_members'
      AND INDEX_NAME = 'idx_group_members_status'
);
SET @sql = IF(@idx_exists = 0,
    'CREATE INDEX `idx_group_members_status` ON `group_members` (`group_id`, `status`)',
    'SELECT ''idx_group_members_status already present'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
