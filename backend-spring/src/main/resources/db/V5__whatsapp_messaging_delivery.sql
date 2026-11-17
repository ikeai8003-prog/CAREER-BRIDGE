-- =============================================================================
-- Career Bridge — Migration V5: WhatsApp-Style Messaging & Delivery Receipts
-- Adds deliveredAt timestamp to hospitalpatientmessage and validates status column.
-- =============================================================================

USE `career_bridge`;

DROP PROCEDURE IF EXISTS `AddDeliveryColumnHelper`;
DELIMITER $$
CREATE PROCEDURE `AddDeliveryColumnHelper`()
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalpatientmessage' AND COLUMN_NAME = 'deliveredAt'
    ) THEN
        ALTER TABLE `hospitalpatientmessage` ADD COLUMN `deliveredAt` datetime(3) DEFAULT NULL AFTER `status`;
    END IF;
END$$
DELIMITER ;

CALL `AddDeliveryColumnHelper`();
DROP PROCEDURE IF EXISTS `AddDeliveryColumnHelper`;

