-- V6__notification_management_and_deletion.sql
-- Add soft-delete and timestamp tracking to notification and healthnotification
-- Create notification_dismissal table for operational alert dismissal

CREATE TABLE IF NOT EXISTS notification_dismissal (
    id VARCHAR(191) NOT NULL PRIMARY KEY,
    userId VARCHAR(191) NOT NULL,
    notificationId VARCHAR(191) NOT NULL,
    dismissedAt DATETIME(3) NOT NULL,
    UNIQUE KEY uq_notif_user_item (userId, notificationId),
    INDEX idx_notif_dismissal_user (userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
