-- V13__complete_onboarding_and_otp.sql
-- Complete Women Onboarding, Mobile OTP Verification, and Normalized Support Requirements

-- 1. User table: optional email, required/unique mobile support
ALTER TABLE `user` MODIFY COLUMN `email` VARCHAR(191) NULL;
ALTER TABLE `user` ADD COLUMN IF NOT EXISTS `phone` VARCHAR(64) NULL;
ALTER TABLE `user` ADD COLUMN IF NOT EXISTS `phoneVerified` TINYINT(1) NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS `uq_user_phone` ON `user` (`phone`);

-- 2. Profile table: structured preferences, privacy/terms acceptance, and onboarding completion status
ALTER TABLE `profile` ADD COLUMN IF NOT EXISTS `education` VARCHAR(128) NULL;
ALTER TABLE `profile` ADD COLUMN IF NOT EXISTS `preferredLanguage` VARCHAR(64) NULL DEFAULT 'en';
ALTER TABLE `profile` ADD COLUMN IF NOT EXISTS `privacyAccepted` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `profile` ADD COLUMN IF NOT EXISTS `termsAccepted` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `profile` ADD COLUMN IF NOT EXISTS `onboardingStatus` VARCHAR(64) NOT NULL DEFAULT 'INCOMPLETE';
ALTER TABLE `profile` ADD COLUMN IF NOT EXISTS `onboardingCompleted` TINYINT(1) NOT NULL DEFAULT 0;

-- Backfill existing completed profiles so legacy accounts remain unaffected
UPDATE `profile`
SET `onboardingStatus` = 'COMPLETED',
    `onboardingCompleted` = 1,
    `privacyAccepted` = COALESCE(`consentAccepted`, 1),
    `termsAccepted` = COALESCE(`consentAccepted`, 1)
WHERE `additionalSupportRequirements` IS NOT NULL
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
