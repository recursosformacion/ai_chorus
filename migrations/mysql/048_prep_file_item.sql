-- Chorus: asociación opcional de un archivo de preparación con una canción/item.
--
-- Un archivo puede ser general del trabajo (item NULL) o pertenecer a una
-- canción concreta. La FK evita dejar referencias huérfanas; la comprobación de
-- que el item pertenece al mismo preparation_work_id se hace en aplicación
-- porque la FK simple no puede validar esa coherencia compuesta.

SET @col_exists = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'preparation_work_files'
      AND COLUMN_NAME = 'preparation_work_item_id'
);
SET @sql = IF(@col_exists = 0,
    'ALTER TABLE `preparation_work_files` ADD COLUMN `preparation_work_item_id` VARCHAR(191) NULL AFTER `file_id`',
    'SELECT ''preparation_work_item_id already present'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_exists = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'preparation_work_files'
      AND INDEX_NAME = 'idx_prep_file_item'
);
SET @sql = IF(@idx_exists = 0,
    'CREATE INDEX `idx_prep_file_item` ON `preparation_work_files` (`preparation_work_item_id`)',
    'SELECT ''idx_prep_file_item already present'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk_exists = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'preparation_work_files'
      AND CONSTRAINT_NAME = 'fk_prep_file_item'
);
SET @sql = IF(@fk_exists = 0,
    'ALTER TABLE `preparation_work_files` ADD CONSTRAINT `fk_prep_file_item` FOREIGN KEY (`preparation_work_item_id`) REFERENCES `preparation_work_items` (`id`) ON DELETE SET NULL ON UPDATE CASCADE',
    'SELECT ''fk_prep_file_item already present'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
