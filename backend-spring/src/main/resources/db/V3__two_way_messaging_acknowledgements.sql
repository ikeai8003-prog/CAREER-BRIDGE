-- =============================================================================
-- Career Bridge — Migration V3: Two-Way Patient-Hospital Messaging & Acknowledgements
-- =============================================================================

USE `career_bridge`;

-- 1. Extend hospitalpatientmessage with reply linking, lifecycle status, read and acknowledgement timestamps
DROP PROCEDURE IF EXISTS `AddColHelper`;
DELIMITER $$
CREATE PROCEDURE `AddColHelper`()
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalpatientmessage' AND COLUMN_NAME = 'replyToMessageId'
    ) THEN
        ALTER TABLE `hospitalpatientmessage` ADD COLUMN `replyToMessageId` varchar(191) DEFAULT NULL AFTER `messageText`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalpatientmessage' AND COLUMN_NAME = 'status'
    ) THEN
        ALTER TABLE `hospitalpatientmessage` ADD COLUMN `status` varchar(32) NOT NULL DEFAULT 'SENT' AFTER `replyToMessageId`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalpatientmessage' AND COLUMN_NAME = 'isAcknowledged'
    ) THEN
        ALTER TABLE `hospitalpatientmessage` ADD COLUMN `isAcknowledged` tinyint(1) NOT NULL DEFAULT 0 AFTER `isReadByPatient`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalpatientmessage' AND COLUMN_NAME = 'acknowledgedAt'
    ) THEN
        ALTER TABLE `hospitalpatientmessage` ADD COLUMN `acknowledgedAt` datetime(3) DEFAULT NULL AFTER `isAcknowledged`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalpatientmessage' AND COLUMN_NAME = 'readAt'
    ) THEN
        ALTER TABLE `hospitalpatientmessage` ADD COLUMN `readAt` datetime(3) DEFAULT NULL AFTER `acknowledgedAt`;
    END IF;
END$$
DELIMITER ;

CALL `AddColHelper`();
DROP PROCEDURE IF EXISTS `AddColHelper`;

-- 2. Dedicated store for patient acknowledgements
CREATE TABLE IF NOT EXISTS `hospitalmessageacknowledgement` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `messageId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `hospitalId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `patientUserId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `acknowledgedByUserId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `acknowledgedByName` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `acknowledgedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `note` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_ack_messageId` (`messageId`),
  KEY `idx_ack_hospitalId` (`hospitalId`),
  KEY `idx_ack_patientUserId` (`patientUserId`),
  UNIQUE KEY `uk_ack_message_patient` (`messageId`, `patientUserId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
