-- =============================================================================
-- CareerBridge Module 2, 5, 8 Additive Schema Updates (MySQL 8.x)
-- Preserves all existing communities, memberships, mentor profiles, facilities,
-- hospital staff, and appointment records.
-- =============================================================================

CREATE TABLE IF NOT EXISTS `community_mentor_assignments` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `assignedByAdminId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `status` VARCHAR(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `assignedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_community_mentor` (`communityId`, `userId`),
  INDEX `idx_cm_assign_comm_status` (`communityId`, `status`),
  INDEX `idx_cm_assign_user_status` (`userId`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add configurable IANA timezone support to facilities and appointments
-- (Executed safely via WorkflowSchemaInitializer on startup)
ALTER TABLE `healthcarefacility`
  ADD COLUMN `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata';

ALTER TABLE `hospitalappointment`
  ADD COLUMN `timezone` VARCHAR(64) NULL,
  ADD COLUMN `scheduledAtUtc` DATETIME(3) NULL;

-- Allow doctor profile records in hospitalstaff without coupling to User authentication
ALTER TABLE `hospitalstaff`
  MODIFY COLUMN `userId` VARCHAR(191) NULL;
