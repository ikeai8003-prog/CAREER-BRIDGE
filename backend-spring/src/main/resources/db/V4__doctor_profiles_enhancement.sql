-- =============================================================================
-- Career Bridge — Migration V4: Dynamic Doctor Profile Enhancement
-- Adds qualifications, experience, consultation schedule, fee, languages, photoUrl
-- to hospitalstaff table for verified hospital-specific doctors.
-- =============================================================================

USE `career_bridge`;

DROP PROCEDURE IF EXISTS `AddDoctorFieldsHelper`;
DELIMITER $$
CREATE PROCEDURE `AddDoctorFieldsHelper`()
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalstaff' AND COLUMN_NAME = 'qualifications'
    ) THEN
        ALTER TABLE `hospitalstaff` ADD COLUMN `qualifications` varchar(255) DEFAULT NULL AFTER `specialization`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalstaff' AND COLUMN_NAME = 'experienceYears'
    ) THEN
        ALTER TABLE `hospitalstaff` ADD COLUMN `experienceYears` int DEFAULT NULL AFTER `qualifications`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalstaff' AND COLUMN_NAME = 'consultationDays'
    ) THEN
        ALTER TABLE `hospitalstaff` ADD COLUMN `consultationDays` varchar(191) DEFAULT NULL AFTER `availability`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalstaff' AND COLUMN_NAME = 'consultationTimings'
    ) THEN
        ALTER TABLE `hospitalstaff` ADD COLUMN `consultationTimings` varchar(191) DEFAULT NULL AFTER `consultationDays`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalstaff' AND COLUMN_NAME = 'consultationFee'
    ) THEN
        ALTER TABLE `hospitalstaff` ADD COLUMN `consultationFee` varchar(64) DEFAULT NULL AFTER `consultationTimings`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalstaff' AND COLUMN_NAME = 'languages'
    ) THEN
        ALTER TABLE `hospitalstaff` ADD COLUMN `languages` varchar(255) DEFAULT NULL AFTER `consultationFee`;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = 'career_bridge' AND TABLE_NAME = 'hospitalstaff' AND COLUMN_NAME = 'photoUrl'
    ) THEN
        ALTER TABLE `hospitalstaff` ADD COLUMN `photoUrl` varchar(512) DEFAULT NULL AFTER `languages`;
    END IF;
END$$
DELIMITER ;

CALL `AddDoctorFieldsHelper`();
DROP PROCEDURE IF EXISTS `AddDoctorFieldsHelper`;

