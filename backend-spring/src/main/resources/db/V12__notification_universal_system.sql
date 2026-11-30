-- V12__notification_universal_system.sql
-- Universal Cross-Platform Notification System & Preferences Schema

-- 1. Add senderId, senderName, and targetRole columns to notification table
ALTER TABLE notification ADD COLUMN IF NOT EXISTS senderId VARCHAR(191) NULL AFTER referenceId;
ALTER TABLE notification ADD COLUMN IF NOT EXISTS senderName VARCHAR(191) NULL AFTER senderId;
ALTER TABLE notification ADD COLUMN IF NOT EXISTS targetRole VARCHAR(64) NULL AFTER senderName;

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
CREATE INDEX IF NOT EXISTS idx_notification_user_unread ON notification (userId, isRead, isDeleted);
CREATE INDEX IF NOT EXISTS idx_notification_created_at ON notification (createdAt);
