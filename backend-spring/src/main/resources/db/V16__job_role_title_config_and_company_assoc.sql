-- Company-specific Job Role & Job Title configurations and Job-to-Company association

ALTER TABLE `job` ADD COLUMN IF NOT EXISTS `companyId` VARCHAR(191) NULL;
ALTER TABLE `job` ADD COLUMN IF NOT EXISTS `jobRole` VARCHAR(191) NULL;

CREATE INDEX IF NOT EXISTS `idx_job_company_id` ON `job` (`companyId`);

UPDATE `job` j
JOIN `companies` c ON c.`ownerUserId` = j.`employerId`
SET j.`companyId` = c.`id`
WHERE j.`companyId` IS NULL;

CREATE TABLE IF NOT EXISTS `company_job_configurations` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `companyId` VARCHAR(191) NOT NULL,
  `configType` VARCHAR(32) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `normalizedName` VARCHAR(191) NOT NULL,
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  `source` VARCHAR(32) NOT NULL DEFAULT 'MANUAL',
  `sourceDocumentName` VARCHAR(255) NULL,
  `createdByUserId` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_company_job_cfg` (`companyId`, `configType`, `normalizedName`),
  INDEX `idx_company_job_cfg_lookup` (`companyId`, `configType`, `isActive`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
