package com.careerbridge.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
@Order(2)
public class LearningVideoSchemaInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LearningVideoSchemaInitializer.class);
    private final JdbcTemplate jdbcTemplate;

    public LearningVideoSchemaInitializer(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        safeAddColumn("course", "skillId", "VARCHAR(191) NULL");
        safeAddColumn("course", "skillName", "VARCHAR(191) NULL");
        safeAddColumn("course", "thumbnailUrl", "VARCHAR(512) NULL");
        safeAddColumn("course", "publicationStatus", "VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED'");
        safeAddColumn("course", "createdByAdminId", "VARCHAR(191) NULL");

        safeAddColumn("learningprogress", "lastWatchedLessonId", "VARCHAR(191) NULL");
        safeAddColumn("learningprogress", "lastWatchedAt", "DATETIME(3) NULL");
        safeAddColumn("learningprogress", "weeklyGoalMinutes", "INT NOT NULL DEFAULT 120");
        safeAddColumn("learningprogress", "streakDays", "INT NOT NULL DEFAULT 0");
        safeAddColumn("learningprogress", "lastActivityDate", "VARCHAR(32) NULL");

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `learning_skills` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `name` VARCHAR(191) NOT NULL,
                  `slug` VARCHAR(191) NOT NULL,
                  `description` TEXT NULL,
                  `category` VARCHAR(128) NOT NULL DEFAULT 'Technology',
                  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_learning_skill_slug` (`slug`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `learning_modules` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `courseId` VARCHAR(191) NOT NULL,
                  `title` VARCHAR(191) NOT NULL,
                  `description` TEXT NULL,
                  `sortOrder` INT NOT NULL DEFAULT 1,
                  `isRequired` TINYINT(1) NOT NULL DEFAULT 1,
                  `passingQuizScore` INT NOT NULL DEFAULT 70,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_lm_course_sort` (`courseId`, `sortOrder`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `learning_lessons` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `moduleId` VARCHAR(191) NOT NULL,
                  `courseId` VARCHAR(191) NOT NULL,
                  `title` VARCHAR(191) NOT NULL,
                  `description` TEXT NULL,
                  `sortOrder` INT NOT NULL DEFAULT 1,
                  `isRequired` TINYINT(1) NOT NULL DEFAULT 1,
                  `lessonType` VARCHAR(32) NOT NULL DEFAULT 'VIDEO',
                  `resourceUrl` VARCHAR(512) NULL,
                  `supplementaryNotes` TEXT NULL,
                  `durationSeconds` INT NOT NULL DEFAULT 0,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_ll_module_sort` (`moduleId`, `sortOrder`),
                  INDEX `idx_ll_course` (`courseId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `learning_videos` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `lessonId` VARCHAR(191) NOT NULL,
                  `sourceType` VARCHAR(32) NOT NULL,
                  `externalProvider` VARCHAR(32) NOT NULL DEFAULT 'CAREERBRIDGE',
                  `externalVideoId` VARCHAR(64) NULL,
                  `externalUrl` VARCHAR(512) NULL,
                  `title` VARCHAR(191) NOT NULL,
                  `description` TEXT NULL,
                  `originalFilename` VARCHAR(255) NULL,
                  `storageKey` VARCHAR(512) NULL,
                  `mimeType` VARCHAR(128) NULL,
                  `fileSizeBytes` BIGINT NULL,
                  `codecInfo` VARCHAR(255) NULL,
                  `hlsMasterKey` VARCHAR(512) NULL,
                  `thumbnailKey` VARCHAR(512) NULL,
                  `durationSeconds` INT NOT NULL DEFAULT 0,
                  `availableQualitiesJson` TEXT NULL,
                  `defaultAudioLanguage` VARCHAR(16) NOT NULL DEFAULT 'en',
                  `defaultSubtitleLanguage` VARCHAR(16) NULL,
                  `isRequiredForCompletion` TINYINT(1) NOT NULL DEFAULT 1,
                  `trackingCapability` VARCHAR(48) NOT NULL DEFAULT 'STRICT_HLS',
                  `processingStatus` VARCHAR(32) NOT NULL DEFAULT 'UPLOADING',
                  `processingError` TEXT NULL,
                  `publicationStatus` VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
                  `viewCount` BIGINT NOT NULL DEFAULT 0,
                  `createdByAdminId` VARCHAR(191) NULL,
                  `publishedAt` DATETIME(3) NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_lv_lesson` (`lessonId`),
                  INDEX `idx_lv_pub_proc` (`publicationStatus`, `processingStatus`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `video_audio_tracks` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `videoId` VARCHAR(191) NOT NULL,
                  `languageCode` VARCHAR(16) NOT NULL,
                  `languageLabel` VARCHAR(64) NOT NULL,
                  `originalFilename` VARCHAR(255) NULL,
                  `storageKey` VARCHAR(512) NOT NULL,
                  `hlsAudioKey` VARCHAR(512) NULL,
                  `mimeType` VARCHAR(128) NULL,
                  `isDefault` TINYINT(1) NOT NULL DEFAULT 0,
                  `isProcessed` TINYINT(1) NOT NULL DEFAULT 0,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  INDEX `idx_vat_video` (`videoId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `video_subtitle_tracks` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `videoId` VARCHAR(191) NOT NULL,
                  `languageCode` VARCHAR(16) NOT NULL,
                  `languageLabel` VARCHAR(64) NOT NULL,
                  `sourceFormat` VARCHAR(16) NOT NULL DEFAULT 'VTT',
                  `originalFilename` VARCHAR(255) NULL,
                  `storageKey` VARCHAR(512) NULL,
                  `vttStorageKey` VARCHAR(512) NULL,
                  `vttContent` MEDIUMTEXT NULL,
                  `isDefault` TINYINT(1) NOT NULL DEFAULT 0,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  INDEX `idx_vst_video` (`videoId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `video_processing_jobs` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `videoId` VARCHAR(191) NOT NULL,
                  `jobType` VARCHAR(32) NOT NULL DEFAULT 'TRANSCODE_HLS',
                  `status` VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
                  `progressPercent` INT NOT NULL DEFAULT 0,
                  `attempts` INT NOT NULL DEFAULT 0,
                  `maxAttempts` INT NOT NULL DEFAULT 3,
                  `errorMessage` TEXT NULL,
                  `commandSummary` TEXT NULL,
                  `startedAt` DATETIME(3) NULL,
                  `completedAt` DATETIME(3) NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_vpj_video_status` (`videoId`, `status`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `video_progress` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `courseId` VARCHAR(191) NOT NULL,
                  `moduleId` VARCHAR(191) NOT NULL,
                  `lessonId` VARCHAR(191) NOT NULL,
                  `videoId` VARCHAR(191) NOT NULL,
                  `sourceType` VARCHAR(32) NOT NULL DEFAULT 'UPLOADED',
                  `lastPlaybackPosition` DOUBLE NOT NULL DEFAULT 0,
                  `durationSeconds` INT NOT NULL DEFAULT 0,
                  `uniqueWatchedSeconds` INT NOT NULL DEFAULT 0,
                  `completionPercentage` DOUBLE NOT NULL DEFAULT 0,
                  `completionStatus` VARCHAR(32) NOT NULL DEFAULT 'NOT_STARTED',
                  `completedAt` DATETIME(3) NULL,
                  `lastWatchedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `syncVersion` BIGINT NOT NULL DEFAULT 1,
                  `lastDeviceId` VARCHAR(191) NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_vp_user_video` (`userId`, `videoId`),
                  INDEX `idx_vp_user_course` (`userId`, `courseId`),
                  INDEX `idx_vp_user_lesson` (`userId`, `lessonId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `video_watched_intervals` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `videoId` VARCHAR(191) NOT NULL,
                  `startSecond` INT NOT NULL,
                  `endSecond` INT NOT NULL,
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_vwi_user_video` (`userId`, `videoId`, `startSecond`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `video_bookmarks` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `lessonId` VARCHAR(191) NOT NULL,
                  `videoId` VARCHAR(191) NOT NULL,
                  `timestampSeconds` INT NOT NULL,
                  `title` VARCHAR(191) NOT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_vb_user_video` (`userId`, `videoId`, `timestampSeconds`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `video_notes` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `lessonId` VARCHAR(191) NOT NULL,
                  `videoId` VARCHAR(191) NOT NULL,
                  `timestampSeconds` INT NOT NULL DEFAULT 0,
                  `topic` VARCHAR(191) NOT NULL,
                  `content` TEXT NOT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_vn_user_video` (`userId`, `videoId`, `timestampSeconds`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `learner_language_preferences` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `preferredAudioLanguage` VARCHAR(16) NOT NULL DEFAULT 'en',
                  `preferredSubtitleLanguage` VARCHAR(16) NULL,
                  `preferredPlaybackSpeed` DOUBLE NOT NULL DEFAULT 1.0,
                  `preferredQuality` VARCHAR(16) NOT NULL DEFAULT 'auto',
                  `weeklyGoalMinutes` INT NOT NULL DEFAULT 120,
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_llp_user` (`userId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `video_playback_sessions` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `videoId` VARCHAR(191) NOT NULL,
                  `lessonId` VARCHAR(191) NOT NULL,
                  `deviceId` VARCHAR(191) NOT NULL,
                  `deviceLabel` VARCHAR(191) NULL,
                  `clientIp` VARCHAR(64) NULL,
                  `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `lastHeartbeatAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `endedAt` DATETIME(3) NULL,
                  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
                  INDEX `idx_vps_user_video` (`userId`, `videoId`, `isActive`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `module_practice_questions` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `moduleId` VARCHAR(191) NOT NULL,
                  `questionText` TEXT NOT NULL,
                  `optionsJson` TEXT NOT NULL,
                  `correctOptionIndex` INT NOT NULL DEFAULT 0,
                  `explanation` TEXT NULL,
                  `sortOrder` INT NOT NULL DEFAULT 1,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  INDEX `idx_mpq_module` (`moduleId`, `sortOrder`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `module_practice_attempts` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `moduleId` VARCHAR(191) NOT NULL,
                  `scorePercent` INT NOT NULL DEFAULT 0,
                  `correctCount` INT NOT NULL DEFAULT 0,
                  `totalCount` INT NOT NULL DEFAULT 0,
                  `passed` TINYINT(1) NOT NULL DEFAULT 0,
                  `answersJson` TEXT NULL,
                  `attemptedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  INDEX `idx_mpa_user_module` (`userId`, `moduleId`, `attemptedAt`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `youtube_api_quota_logs` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `usageDate` VARCHAR(32) NOT NULL,
                  `endpointName` VARCHAR(64) NOT NULL,
                  `quotaCost` INT NOT NULL DEFAULT 1,
                  `externalVideoId` VARCHAR(64) NULL,
                  `success` TINYINT(1) NOT NULL DEFAULT 1,
                  `errorReason` TEXT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  INDEX `idx_yql_date` (`usageDate`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `lesson_resource_links` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `lessonId` VARCHAR(191) NOT NULL,
                  `courseId` VARCHAR(191) NOT NULL,
                  `title` VARCHAR(191) NOT NULL,
                  `url` VARCHAR(1024) NOT NULL,
                  `resourceType` VARCHAR(64) NOT NULL DEFAULT 'EXTERNAL_TUTORIAL',
                  `sortOrder` INT NOT NULL DEFAULT 1,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_lrl_lesson_sort` (`lessonId`, `sortOrder`),
                  INDEX `idx_lrl_course` (`courseId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        if (isMySql()) {
            safeAddColumn("careergappassportentry", "verifiedByAssignment", "TINYINT(1) NOT NULL DEFAULT 0");
            safeAddColumn("careergappassportentry", "courseId", "VARCHAR(191) NULL");
            safeAddColumn("careergappassportentry", "moduleId", "VARCHAR(191) NULL");
            safeAddColumn("careergappassportentry", "assignmentSubmissionId", "VARCHAR(191) NULL");
            safeAddColumn("careergappassportentry", "scorePercent", "INT NULL");
            safeAddColumn("careergappassportentry", "passingThresholdPercent", "INT NULL");
            safeAddColumn("careergappassportentry", "completedAt", "DATETIME(3) NULL");

            safeAddColumn("learning_modules", "assignmentTitle", "VARCHAR(191) NULL");
            safeAddColumn("learning_modules", "assignmentInstructions", "TEXT NULL");
            safeAddColumn("learning_modules", "assignmentRequired", "TINYINT(1) NOT NULL DEFAULT 0");
            safeAddColumn("learning_modules", "assignmentType", "VARCHAR(32) NOT NULL DEFAULT 'QUIZ'");

            safeExecute("""
                    CREATE TABLE IF NOT EXISTS `learning_lesson_completions` (
                      `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                      `userId` VARCHAR(191) NOT NULL,
                      `courseId` VARCHAR(191) NOT NULL,
                      `moduleId` VARCHAR(191) NOT NULL,
                      `lessonId` VARCHAR(191) NOT NULL,
                      `completionType` VARCHAR(64) NOT NULL DEFAULT 'LESSON_READ',
                      `completedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                      UNIQUE KEY `uq_user_lesson_comp` (`userId`, `lessonId`),
                      INDEX `idx_llc_user_course` (`userId`, `courseId`)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);

            safeExecute("""
                    CREATE TABLE IF NOT EXISTS `learning_assignment_submissions` (
                      `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                      `userId` VARCHAR(191) NOT NULL,
                      `courseId` VARCHAR(191) NOT NULL,
                      `moduleId` VARCHAR(191) NOT NULL,
                      `assignmentTitle` VARCHAR(191) NULL,
                      `submissionText` TEXT NULL,
                      `answersJson` TEXT NULL,
                      `scorePercent` INT NOT NULL DEFAULT 0,
                      `passingPercentage` INT NOT NULL DEFAULT 70,
                      `passed` TINYINT(1) NOT NULL DEFAULT 0,
                      `feedback` TEXT NULL,
                      `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                      INDEX `idx_las_user_course` (`userId`, `courseId`),
                      INDEX `idx_las_user_mod` (`userId`, `moduleId`)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);

            safeExecute("""
                    CREATE TABLE IF NOT EXISTS `learning_saved_items` (
                      `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                      `userId` VARCHAR(191) NOT NULL,
                      `itemType` VARCHAR(32) NOT NULL,
                      `itemId` VARCHAR(191) NOT NULL,
                      `savedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                      UNIQUE KEY `uq_user_saved_learning` (`userId`, `itemType`, `itemId`),
                      INDEX `idx_lsi_user` (`userId`)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);

            safeExecute("""
                    CREATE TABLE IF NOT EXISTS `career_interview_sessions` (
                      `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                      `userId` VARCHAR(191) NOT NULL,
                      `targetRole` VARCHAR(191) NOT NULL,
                      `skillsJson` TEXT NULL,
                      `status` VARCHAR(32) NOT NULL DEFAULT 'IN_PROGRESS',
                      `currentRound` INT NOT NULL DEFAULT 1,
                      `maxRounds` INT NOT NULL DEFAULT 5,
                      `historyJson` LONGTEXT NULL,
                      `evaluationJson` LONGTEXT NULL,
                      `overallScore` INT NULL,
                      `shareWithHrConsent` TINYINT(1) NOT NULL DEFAULT 0,
                      `consentUpdatedAt` DATETIME(3) NULL,
                      `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                      `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                      INDEX `idx_cis_user` (`userId`, `status`),
                      INDEX `idx_cis_hr_consent` (`shareWithHrConsent`, `status`)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
        }
    }

    private boolean isMySql() {
        try {
            var ds = jdbcTemplate.getDataSource();
            if (ds == null) return false;
            try (var conn = ds.getConnection()) {
                String p = conn.getMetaData().getDatabaseProductName();
                return p != null && p.toLowerCase().contains("mysql");
            }
        } catch (Exception e) {
            return false;
        }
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
            log.warn("Learning video schema check for {}.{}: {}", table, column, e.getMessage());
        }
    }

    private void safeExecute(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception e) {
            log.warn("Learning video schema note: {}", e.getMessage());
        }
    }
}
