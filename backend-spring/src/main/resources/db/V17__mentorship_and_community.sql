-- Backward-compatible Mentorship & Community tables and columns

ALTER TABLE `communitypost` ADD COLUMN IF NOT EXISTS `communityId` VARCHAR(191) NULL;
ALTER TABLE `communitypost` ADD COLUMN IF NOT EXISTS `imageAttachmentIdsJson` TEXT NULL;
ALTER TABLE `communitypost` ADD COLUMN IF NOT EXISTS `reactionsJson` TEXT NULL;
CREATE INDEX IF NOT EXISTS `idx_communitypost_community` ON `communitypost` (`communityId`, `createdAt`);

ALTER TABLE `postcomment` ADD COLUMN IF NOT EXISTS `parentCommentId` VARCHAR(191) NULL;
ALTER TABLE `postcomment` ADD COLUMN IF NOT EXISTS `isModerated` TINYINT(1) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS `communities` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `category` VARCHAR(128) NOT NULL,
  `coverImageKey` VARCHAR(255) NULL,
  `coverImageUrl` VARCHAR(512) NULL,
  `guidelines` TEXT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  `createdByUserId` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_community_slug` (`slug`),
  INDEX `idx_communities_status_cat` (`status`, `category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_memberships` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `role` VARCHAR(32) NOT NULL DEFAULT 'MEMBER',
  `status` VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  `suspendedReason` TEXT NULL,
  `joinedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_community_user` (`communityId`, `userId`),
  INDEX `idx_cm_user_status` (`userId`, `status`),
  INDEX `idx_cm_comm_status` (`communityId`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_events` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) NOT NULL,
  `createdByUserId` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `eventDate` DATETIME(3) NOT NULL,
  `locationOrLink` VARCHAR(255) NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'SCHEDULED',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_ce_comm_date` (`communityId`, `eventDate`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_event_registrations` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `eventId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'REGISTERED',
  `registeredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_event_user_reg` (`eventId`, `userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_resources` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) NOT NULL,
  `uploadedByUserId` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `resourceType` VARCHAR(32) NOT NULL DEFAULT 'LINK',
  `url` VARCHAR(512) NULL,
  `storageKey` VARCHAR(255) NULL,
  `originalFilename` VARCHAR(255) NULL,
  `mimeType` VARCHAR(128) NULL,
  `fileSize` BIGINT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_cr_community` (`communityId`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_messages` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) NOT NULL,
  `senderId` VARCHAR(191) NOT NULL,
  `content` TEXT NOT NULL,
  `replyToMessageId` VARCHAR(191) NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'SENT',
  `isModerated` TINYINT(1) NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_cmsg_comm_created` (`communityId`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_message_attachments` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) NOT NULL,
  `messageId` VARCHAR(191) NULL,
  `postId` VARCHAR(191) NULL,
  `uploaderId` VARCHAR(191) NOT NULL,
  `storageKey` VARCHAR(255) NOT NULL,
  `originalFilename` VARCHAR(255) NOT NULL,
  `mimeType` VARCHAR(128) NOT NULL,
  `fileSize` BIGINT NOT NULL,
  `sha256Hash` VARCHAR(128) NULL,
  `isModerated` TINYINT(1) NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_cma_msg` (`messageId`),
  INDEX `idx_cma_post` (`postId`),
  INDEX `idx_cma_comm` (`communityId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_message_reads` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `lastReadMessageId` VARCHAR(191) NULL,
  `lastReadAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_cmread_comm_user` (`communityId`, `userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_message_reactions` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `messageId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `emoji` VARCHAR(32) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_cmreact_msg_user_emoji` (`messageId`, `userId`, `emoji`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_content_reports` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) NULL,
  `targetType` VARCHAR(32) NOT NULL,
  `targetId` VARCHAR(191) NOT NULL,
  `reporterId` VARCHAR(191) NOT NULL,
  `reason` TEXT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  `resolvedBy` VARCHAR(191) NULL,
  `resolutionNotes` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_ccr_status` (`status`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_moderation_logs` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `communityId` VARCHAR(191) NULL,
  `adminUserId` VARCHAR(191) NOT NULL,
  `targetUserId` VARCHAR(191) NULL,
  `actionType` VARCHAR(64) NOT NULL,
  `targetType` VARCHAR(64) NULL,
  `targetId` VARCHAR(191) NULL,
  `details` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_cml_comm` (`communityId`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mentor_profiles` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `currentJobRole` VARCHAR(191) NOT NULL,
  `industry` VARCHAR(191) NOT NULL,
  `yearsExperience` INT NOT NULL DEFAULT 0,
  `skills` TEXT NOT NULL,
  `mentorshipAreas` TEXT NOT NULL,
  `bio` TEXT NOT NULL,
  `linkedinUrl` VARCHAR(512) NULL,
  `supportingInfo` TEXT NULL,
  `availabilityStatus` VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE',
  `availabilityNotes` TEXT NULL,
  `verificationStatus` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  `rejectionReason` TEXT NULL,
  `verifiedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY `uq_mentor_user` (`userId`),
  INDEX `idx_mentor_ver_status` (`verificationStatus`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mentor_verification_history` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `mentorProfileId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `adminUserId` VARCHAR(191) NULL,
  `action` VARCHAR(32) NOT NULL,
  `reason` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_mvh_user` (`userId`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mentorship_requests` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `menteeId` VARCHAR(191) NOT NULL,
  `mentorUserId` VARCHAR(191) NOT NULL,
  `reason` TEXT NOT NULL,
  `preferredTopics` VARCHAR(512) NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  `responseNote` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_mr_mentee` (`menteeId`, `status`),
  INDEX `idx_mr_mentor` (`mentorUserId`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mentorship_sessions` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `requestId` VARCHAR(191) NOT NULL,
  `mentorUserId` VARCHAR(191) NOT NULL,
  `menteeId` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `scheduledAt` DATETIME(3) NOT NULL,
  `durationMinutes` INT NOT NULL DEFAULT 45,
  `meetingLink` VARCHAR(512) NULL,
  `notes` TEXT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'SCHEDULED',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_ms_request` (`requestId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mentorship_messages` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `requestId` VARCHAR(191) NOT NULL,
  `senderId` VARCHAR(191) NOT NULL,
  `content` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_mmsg_request` (`requestId`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
