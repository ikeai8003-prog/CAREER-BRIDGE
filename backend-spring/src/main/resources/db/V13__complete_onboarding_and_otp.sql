-- V13__complete_onboarding_and_otp.sql
-- Complete Women Onboarding, Mobile OTP Verification, and Normalized Support Requirements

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


-- 1. User table: optional email, required/unique mobile support
ALTER TABLE `user` MODIFY COLUMN `email` VARCHAR(191) NULL;
CALL cb_add_column('user', 'phone', 'VARCHAR(64) NULL');
CALL cb_add_column('user', 'phoneVerified', 'TINYINT(1) NOT NULL DEFAULT 0');
CALL cb_add_index('user', 'uq_user_phone', '`phone`', 1);

-- 2. Profile table: structured preferences, privacy/terms acceptance, and onboarding completion status
CALL cb_add_column('profile', 'education', 'VARCHAR(128) NULL');
CALL cb_add_column('profile', 'preferredLanguage', 'VARCHAR(64) NULL DEFAULT ''en''');
CALL cb_add_column('profile', 'privacyAccepted', 'TINYINT(1) NOT NULL DEFAULT 0');
CALL cb_add_column('profile', 'termsAccepted', 'TINYINT(1) NOT NULL DEFAULT 0');
CALL cb_add_column('profile', 'onboardingStatus', 'VARCHAR(64) NOT NULL DEFAULT ''INCOMPLETE''');
CALL cb_add_column('profile', 'onboardingCompleted', 'TINYINT(1) NOT NULL DEFAULT 0');

-- Consent must be given, never assumed
ALTER TABLE `profile` ALTER COLUMN `consentAccepted` SET DEFAULT 0;
ALTER TABLE `profile` MODIFY COLUMN `consentDate` DATETIME(3) NULL DEFAULT NULL;

-- Backfill existing completed profiles so legacy accounts remain unaffected
UPDATE `profile`
SET `onboardingStatus` = 'COMPLETED',
    `onboardingCompleted` = 1,
    `privacyAccepted` = 1,
    `termsAccepted` = 1
WHERE `consentAccepted` = 1 AND `consentDate` IS NOT NULL
  AND `additionalSupportRequirements` IS NOT NULL
  AND TRIM(`additionalSupportRequirements`) <> ''
  AND TRIM(`additionalSupportRequirements`) <> '[]';

-- 3. Normalized user_support_requirements relationship table
CREATE TABLE IF NOT EXISTS `user_support_requirements` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `requirementCode` VARCHAR(128) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_user_support_req` (`userId`, `requirementCode`),
  INDEX `idx_usr_sup_user` (`userId`),
  CONSTRAINT `fk_usr_sup_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Mobile OTP verification table
CREATE TABLE IF NOT EXISTS `mobile_otp_verifications` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `phone` VARCHAR(64) NOT NULL,
  `purpose` VARCHAR(32) NOT NULL,
  `otpHash` VARCHAR(255) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `attempts` INT NOT NULL DEFAULT 0,
  `verified` TINYINT(1) NOT NULL DEFAULT 0,
  `verificationToken` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_otp_phone_purpose` (`phone`, `purpose`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS cb_add_column;
DROP PROCEDURE IF EXISTS cb_add_index;
