-- V10__platform_specific_notifications.sql
-- Add platform, category, and referenceId columns to notification table for platform-specific dynamic notifications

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


CALL cb_add_column('notification', 'platform', 'VARCHAR(64) NULL AFTER userId');
CALL cb_add_column('notification', 'category', 'VARCHAR(128) NULL AFTER platform');
CALL cb_add_column('notification', 'referenceId', 'VARCHAR(191) NULL AFTER type');

CALL cb_add_index('notification', 'idx_notification_user_platform', 'userId, platform', 0);
CALL cb_add_index('notification', 'idx_notification_user_category', 'userId, category', 0);

DROP PROCEDURE IF EXISTS cb_add_column;
DROP PROCEDURE IF EXISTS cb_add_index;
