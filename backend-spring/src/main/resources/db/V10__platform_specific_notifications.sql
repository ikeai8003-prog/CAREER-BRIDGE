-- V10__platform_specific_notifications.sql
-- Add platform, category, and referenceId columns to notification table for platform-specific dynamic notifications

ALTER TABLE notification ADD COLUMN IF NOT EXISTS platform VARCHAR(64) NULL AFTER userId;
ALTER TABLE notification ADD COLUMN IF NOT EXISTS category VARCHAR(128) NULL AFTER platform;
ALTER TABLE notification ADD COLUMN IF NOT EXISTS referenceId VARCHAR(191) NULL AFTER type;

CREATE INDEX IF NOT EXISTS idx_notification_user_platform ON notification (userId, platform);
CREATE INDEX IF NOT EXISTS idx_notification_user_category ON notification (userId, category);
