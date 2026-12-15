-- Migration V24: Verified Career Gap Passport Credentials, Assignment Submissions, Lesson Completions, Saved Learning & Interview Simulator

ALTER TABLE `careergappassportentry`
    ADD COLUMN `verifiedByAssignment` TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN `courseId` VARCHAR(191) NULL,
    ADD COLUMN `moduleId` VARCHAR(191) NULL,
    ADD COLUMN `assignmentSubmissionId` VARCHAR(191) NULL,
    ADD COLUMN `scorePercent` INT NULL,
    ADD COLUMN `passingThresholdPercent` INT NULL,
    ADD COLUMN `completedAt` DATETIME(3) NULL;

ALTER TABLE `learning_modules`
    ADD COLUMN `assignmentTitle` VARCHAR(191) NULL,
    ADD COLUMN `assignmentInstructions` TEXT NULL,
    ADD COLUMN `assignmentRequired` TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN `assignmentType` VARCHAR(32) NOT NULL DEFAULT 'QUIZ';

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `learning_saved_items` (
    `id` VARCHAR(191) NOT NULL PRIMARY KEY,
    `userId` VARCHAR(191) NOT NULL,
    `itemType` VARCHAR(32) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `savedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY `uq_user_saved_learning` (`userId`, `itemType`, `itemId`),
    INDEX `idx_lsi_user` (`userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
