-- V9: Hospital Diet Plan Enhancement
-- Adds recommendations and effectiveDate columns to hospitaldietplan table

-- MySQL has no "ADD COLUMN / CREATE INDEX IF NOT EXISTS"; these helpers make the script safe to re-run.
DROP PROCEDURE IF EXISTS cb_add_column;
DROP PROCEDURE IF EXISTS cb_add_index;
DELIMITER //
CREATE PROCEDURE cb_add_column(IN t VARCHAR(64), IN c VARCHAR(64), IN def TEXT)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = t AND COLUMN_NAME = c) THEN
    SET @cb_sql = CONCAT('ALTER TABLE `', t, '` ADD COLUMN `', c, '` ', def);
    PREPARE cb_stmt FROM @cb_sql; EXECUTE cb_stmt; DEALLOCATE PREPARE cb_stmt;
  END IF;
END //
CREATE PROCEDURE cb_add_index(IN t VARCHAR(64), IN i VARCHAR(64), IN cols TEXT, IN uniq INT)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = t AND INDEX_NAME = i) THEN
    SET @cb_sql = CONCAT('CREATE ', IF(uniq = 1, 'UNIQUE ', ''), 'INDEX `', i, '` ON `', t, '` (', cols, ')');
    PREPARE cb_stmt FROM @cb_sql; EXECUTE cb_stmt; DEALLOCATE PREPARE cb_stmt;
  END IF;
END //
DELIMITER ;

CALL cb_add_column('hospitaldietplan', 'recommendations', 'TEXT NULL DEFAULT NULL');
CALL cb_add_column('hospitaldietplan', 'effectiveDate', 'VARCHAR(64) NULL DEFAULT NULL');

DROP PROCEDURE IF EXISTS cb_add_column;
DROP PROCEDURE IF EXISTS cb_add_index;
