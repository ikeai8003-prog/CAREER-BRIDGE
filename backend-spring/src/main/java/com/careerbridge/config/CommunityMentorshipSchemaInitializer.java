package com.careerbridge.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

@Component
public class CommunityMentorshipSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(CommunityMentorshipSchemaInitializer.class);
    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public CommunityMentorshipSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
    }

    @PostConstruct
    public void initialize() {
        try (Connection conn = dataSource.getConnection()) {
            String product = conn.getMetaData().getDatabaseProductName();
            if (product == null || !product.toLowerCase().contains("mysql")) {
                return;
            }
        } catch (Exception e) {
            log.warn("Skipping MySQL community/mentorship schema check: {}", e.getMessage());
            return;
        }

        safeAddColumn("communitypost", "communityId", "VARCHAR(191) NULL");
        safeAddColumn("communitypost", "imageAttachmentIdsJson", "TEXT NULL");
        safeAddColumn("communitypost", "reactionsJson", "TEXT NULL");
        safeAddColumn("postcomment", "parentCommentId", "VARCHAR(191) NULL");
        safeAddColumn("postcomment", "isModerated", "TINYINT(1) NOT NULL DEFAULT 0");

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `community_event_registrations` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `eventId` VARCHAR(191) NOT NULL,
                  `userId` VARCHAR(191) NOT NULL,
                  `status` VARCHAR(32) NOT NULL DEFAULT 'REGISTERED',
                  `registeredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_event_user_reg` (`eventId`, `userId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `community_message_reads` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `communityId` VARCHAR(191) NOT NULL,
                  `userId` VARCHAR(191) NOT NULL,
                  `lastReadMessageId` VARCHAR(191) NULL,
                  `lastReadAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_cmread_comm_user` (`communityId`, `userId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `community_message_reactions` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `messageId` VARCHAR(191) NOT NULL,
                  `userId` VARCHAR(191) NOT NULL,
                  `emoji` VARCHAR(32) NOT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_cmreact_msg_user_emoji` (`messageId`, `userId`, `emoji`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `mentor_profiles` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `companyName` VARCHAR(191) NULL,
                  `currentJobRole` VARCHAR(191) NOT NULL,
                  `industry` VARCHAR(191) NOT NULL,
                  `yearsExperience` INT NOT NULL DEFAULT 0,
                  `skills` TEXT NOT NULL,
                  `mentorshipAreas` TEXT NOT NULL,
                  `languages` VARCHAR(255) NULL,
                  `bio` TEXT NOT NULL,
                  `linkedinUrl` VARCHAR(512) NULL,
                  `supportingInfo` TEXT NULL,
                  `availabilityStatus` VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE',
                  `availabilityNotes` TEXT NULL,
                  `verificationStatus` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
                  `addedMethod` VARCHAR(32) NOT NULL DEFAULT 'APPLICATION',
                  `addedByAdminId` VARCHAR(191) NULL,
                  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
                  `resumeDocumentKey` VARCHAR(255) NULL,
                  `resumeFilename` VARCHAR(255) NULL,
                  `rejectionReason` TEXT NULL,
                  `verifiedAt` DATETIME(3) NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_mentor_user` (`userId`),
                  INDEX `idx_mentor_ver_status` (`verificationStatus`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);
        safeAddColumn("mentor_profiles", "companyName", "VARCHAR(191) NULL");
        safeAddColumn("mentor_profiles", "languages", "VARCHAR(255) NULL");
        safeAddColumn("mentor_profiles", "addedMethod", "VARCHAR(32) NOT NULL DEFAULT 'APPLICATION'");
        safeAddColumn("mentor_profiles", "addedByAdminId", "VARCHAR(191) NULL");
        safeAddColumn("mentor_profiles", "isActive", "TINYINT(1) NOT NULL DEFAULT 1");
        safeAddColumn("mentor_profiles", "resumeDocumentKey", "VARCHAR(255) NULL");
        safeAddColumn("mentor_profiles", "resumeFilename", "VARCHAR(255) NULL");

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `mentor_verification_history` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `mentorProfileId` VARCHAR(191) NOT NULL,
                  `userId` VARCHAR(191) NOT NULL,
                  `adminUserId` VARCHAR(191) NULL,
                  `action` VARCHAR(32) NOT NULL,
                  `reason` TEXT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  INDEX `idx_mvh_user` (`userId`, `createdAt`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `mentorship_messages` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `requestId` VARCHAR(191) NOT NULL,
                  `senderId` VARCHAR(191) NOT NULL,
                  `content` TEXT NOT NULL,
                  `attachmentKey` VARCHAR(255) NULL,
                  `attachmentFilename` VARCHAR(255) NULL,
                  `attachmentMimeType` VARCHAR(128) NULL,
                  `attachmentSize` BIGINT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  INDEX `idx_mmsg_request` (`requestId`, `createdAt`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);
        safeAddColumn("mentorship_messages", "attachmentKey", "VARCHAR(255) NULL");
        safeAddColumn("mentorship_messages", "attachmentFilename", "VARCHAR(255) NULL");
        safeAddColumn("mentorship_messages", "attachmentMimeType", "VARCHAR(128) NULL");
        safeAddColumn("mentorship_messages", "attachmentSize", "BIGINT NULL");
    }

    private void safeAddColumn(String table, String column, String definition) {
        try {
            Integer count = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
                    Integer.class, table, column
            );
            if (count == null || count == 0) {
                jdbcTemplate.execute("ALTER TABLE `" + table + "` ADD COLUMN `" + column + "` " + definition);
            }
        } catch (Exception e) {
            log.warn("Community/Mentorship schema column check for {}.{}: {}", table, column, e.getMessage());
        }
    }

    private void safeExecute(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception e) {
            log.warn("Community/Mentorship schema note: {}", e.getMessage());
        }
    }
}
