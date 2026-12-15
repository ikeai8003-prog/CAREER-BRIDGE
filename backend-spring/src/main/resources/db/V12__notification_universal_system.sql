-- V12__notification_universal_system.sql
-- Universal Cross-Platform Notification System & Preferences Schema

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


-- 1. Add senderId, senderName, and targetRole columns to notification table
CALL cb_add_column('notification', 'senderId', 'VARCHAR(191) NULL AFTER referenceId');
CALL cb_add_column('notification', 'senderName', 'VARCHAR(191) NULL AFTER senderId');
CALL cb_add_column('notification', 'targetRole', 'VARCHAR(64) NULL AFTER senderName');

-- 2. Create notification preferences table for user-level customization
CREATE TABLE IF NOT EXISTS user_notification_preference (
    id VARCHAR(191) NOT NULL PRIMARY KEY,
    userId VARCHAR(191) NOT NULL UNIQUE,
    emailNotifications BOOLEAN NOT NULL DEFAULT TRUE,
    browserNotifications BOOLEAN NOT NULL DEFAULT TRUE,
    appointmentAlerts BOOLEAN NOT NULL DEFAULT TRUE,
    jobAlerts BOOLEAN NOT NULL DEFAULT TRUE,
    systemAlerts BOOLEAN NOT NULL DEFAULT TRUE,
    hospitalAlerts BOOLEAN NOT NULL DEFAULT TRUE,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_notif_pref_user (userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Optimization indexes on notification
CALL cb_add_index('notification', 'idx_notification_user_unread', 'userId, isRead, isDeleted', 0);
CALL cb_add_index('notification', 'idx_notification_created_at', 'createdAt', 0);

DROP PROCEDURE IF EXISTS cb_add_column;
DROP PROCEDURE IF EXISTS cb_add_index;
