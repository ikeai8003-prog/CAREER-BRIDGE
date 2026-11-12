-- ============================================================================
-- Career Bridge â€” Complete MySQL 8.0 Database Script
-- Database : career_bridge
-- User     : harsha@localhost (Port 3306)
-- Generated from Prisma schema + reference catalog seed
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `career_bridge`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `career_bridge`;

-- Optional user & privilege setup (run as root if needed):
-- CREATE USER IF NOT EXISTS 'harsha'@'localhost' IDENTIFIED BY 'harsha';
-- CREATE USER IF NOT EXISTS 'harsha'@'%' IDENTIFIED BY 'harsha';
-- GRANT ALL PRIVILEGES ON career_bridge.* TO 'harsha'@'localhost';
-- GRANT ALL PRIVILEGES ON career_bridge.* TO 'harsha'@'%';
-- FLUSH PRIVILEGES;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
-- CreateTable
CREATE TABLE IF NOT EXISTS `User` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'RETURNER',
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `Profile` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `fullName` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NULL,
    `headline` TEXT NULL,
    `bio` TEXT NULL,
    `lifeSituation` VARCHAR(191) NULL DEFAULT 'CAREER_BREAK_RETURN',
    `pregnancyStage` VARCHAR(191) NULL,
    `expectedDeliveryDate` VARCHAR(191) NULL,
    `healthcareSupportPreferences` TEXT NULL,
    `postpartumSupportPreferences` TEXT NULL,
    `additionalSupportRequirements` TEXT NULL,
    `leaveStartDate` VARCHAR(191) NULL,
    `expectedReturnDate` VARCHAR(191) NULL,
    `childcarePreference` TEXT NULL,
    `preferredHospitalId` VARCHAR(191) NULL,
    `preferredHospitalName` VARCHAR(191) NULL,
    `previousRole` VARCHAR(191) NULL,
    `previousCompany` VARCHAR(191) NULL,
    `previousCTC` VARCHAR(191) NULL,
    `previousIndustry` VARCHAR(191) NULL,
    `previousEmploymentDetails` TEXT NULL,
    `yearsExperience` INTEGER NULL DEFAULT 0,
    `breakStartDate` VARCHAR(191) NULL,
    `breakDuration` VARCHAR(191) NULL,
    `breakReason` VARCHAR(191) NULL,
    `breakReasonOther` TEXT NULL,
    `isPlaced` BOOLEAN NOT NULL DEFAULT false,
    `placementEmployer` VARCHAR(191) NULL,
    `placementJobTitle` VARCHAR(191) NULL,
    `placementDate` DATETIME(3) NULL,
    `placementVerified` BOOLEAN NOT NULL DEFAULT false,
    `placementStatus` VARCHAR(191) NULL DEFAULT 'VERIFIED',
    `skills` TEXT NULL,
    `careerGoals` TEXT NULL,
    `targetRole` VARCHAR(191) NULL,
    `preferredLocation` VARCHAR(191) NULL,
    `workPreference` VARCHAR(191) NULL DEFAULT 'HYBRID',
    `availability` VARCHAR(191) NULL DEFAULT 'Flexible hours',
    `preferredLearning` TEXT NULL,
    `readinessScore` INTEGER NOT NULL DEFAULT 65,
    `profileVisibility` VARCHAR(191) NOT NULL DEFAULT 'EMPLOYERS_ONLY',
    `consentAccepted` BOOLEAN NOT NULL DEFAULT true,
    `consentDate` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Profile_userId_key`(`userId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `Profile_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `CareerGapPassportEntry` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `organization` VARCHAR(191) NULL,
    `startDate` VARCHAR(191) NULL,
    `endDate` VARCHAR(191) NULL,
    `isOngoing` BOOLEAN NOT NULL DEFAULT false,
    `description` TEXT NOT NULL,
    `skillsDemonstrated` TEXT NULL,
    `evidenceUrl` TEXT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `CareerGapPassportEntry_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `Course` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `difficulty` VARCHAR(191) NOT NULL,
    `duration` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `isFree` BOOLEAN NOT NULL DEFAULT true,
    `url` TEXT NULL,
    `targetRoles` TEXT NULL,
    `tags` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `LearningResource` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(191) NOT NULL,
    `skill` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `platform` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `resource_type` VARCHAR(191) NOT NULL,
    `difficulty` VARCHAR(191) NOT NULL,
    `resource_url` TEXT NOT NULL,
    `is_free` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `LearningProgress` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'IN_PROGRESS',
    `progressPercent` INTEGER NOT NULL DEFAULT 0,
    `completedLessons` INTEGER NOT NULL DEFAULT 0,
    `totalLessons` INTEGER NOT NULL DEFAULT 8,
    `completedAt` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LearningProgress_userId_courseId_key`(`userId`, `courseId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `LearningProgress_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `LearningProgress_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `Course`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `Job` (
    `id` VARCHAR(191) NOT NULL,
    `employerId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `companyName` VARCHAR(191) NOT NULL,
    `companyLogo` TEXT NULL,
    `description` TEXT NOT NULL,
    `responsibilities` TEXT NULL,
    `requirements` TEXT NULL,
    `requiredSkills` TEXT NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `workMode` VARCHAR(191) NOT NULL DEFAULT 'HYBRID',
    `employmentType` VARCHAR(191) NOT NULL DEFAULT 'RETURNERSHIP',
    `isReturnship` BOOLEAN NOT NULL DEFAULT true,
    `minExperienceYears` INTEGER NOT NULL DEFAULT 2,
    `salaryRange` VARCHAR(191) NULL,
    `applicationDeadline` DATETIME(3) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
    `adminRemarks` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `Job_employerId_fkey` FOREIGN KEY (`employerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `JobApplication` (
    `id` VARCHAR(191) NOT NULL,
    `jobId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'APPLIED',
    `coverLetter` TEXT NULL,
    `includePassport` BOOLEAN NOT NULL DEFAULT true,
    `resumeUrl` TEXT NULL,
    `employerNotes` TEXT NULL,
    `appliedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `JobApplication_jobId_userId_key`(`jobId`, `userId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `JobApplication_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `Job`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `JobApplication_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `SavedJob` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `jobId` VARCHAR(191) NOT NULL,
    `savedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `SavedJob_userId_jobId_key`(`userId`, `jobId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `SavedJob_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `SavedJob_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `Job`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `SupportResource` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `providerName` VARCHAR(191) NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `contactInfo` TEXT NULL,
    `externalUrl` TEXT NULL,
    `isVerified` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `BudgetPlan` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `monthYear` VARCHAR(191) NOT NULL,
    `expectedReturnSalary` DOUBLE NOT NULL DEFAULT 6500,
    `otherIncome` DOUBLE NOT NULL DEFAULT 0,
    `childcareExpense` DOUBLE NOT NULL DEFAULT 1400,
    `housingExpense` DOUBLE NOT NULL DEFAULT 1800,
    `transportExpense` DOUBLE NOT NULL DEFAULT 300,
    `healthcareExpense` DOUBLE NOT NULL DEFAULT 350,
    `otherExpenses` DOUBLE NOT NULL DEFAULT 650,
    `targetSavings` DOUBLE NOT NULL DEFAULT 2000,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `BudgetPlan_userId_monthYear_key`(`userId`, `monthYear`),
    PRIMARY KEY (`id`),
    CONSTRAINT `BudgetPlan_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `SavingsGoal` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `targetAmount` DOUBLE NOT NULL,
    `currentAmount` DOUBLE NOT NULL DEFAULT 0,
    `targetDate` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `SavingsGoal_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `CommunityPost` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `likesCount` INTEGER NOT NULL DEFAULT 0,
    `isReported` BOOLEAN NOT NULL DEFAULT false,
    `reportReason` TEXT NULL,
    `isModerated` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `CommunityPost_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `PostComment` (
    `id` VARCHAR(191) NOT NULL,
    `postId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `PostComment_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `CommunityPost`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `PostComment_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `PostReport` (
    `id` VARCHAR(191) NOT NULL,
    `postId` VARCHAR(191) NOT NULL,
    `reporterId` VARCHAR(191) NOT NULL,
    `reason` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `PostReport_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `CommunityPost`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `PostReport_reporterId_fkey` FOREIGN KEY (`reporterId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `AuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `action` VARCHAR(191) NOT NULL,
    `details` TEXT NOT NULL,
    `ipAddress` VARCHAR(191) NULL,
    `timestamp` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`),
    CONSTRAINT `AuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `SupportTicket` (
    `id` VARCHAR(191) NOT NULL,
    `ticketNumber` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `currentValue` TEXT NULL,
    `requestedValue` TEXT NOT NULL,
    `reason` TEXT NOT NULL,
    `attachmentUrl` TEXT NULL,
    `attachmentName` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `adminNote` TEXT NULL,
    `adminResponse` TEXT NULL,
    `reviewedByAdminId` VARCHAR(191) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `SupportTicket_ticketNumber_key`(`ticketNumber`),
    PRIMARY KEY (`id`),
    CONSTRAINT `SupportTicket_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `JourneyAuditHistory` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `previousJourney` VARCHAR(191) NULL,
    `newJourney` VARCHAR(191) NOT NULL,
    `adminId` VARCHAR(191) NOT NULL,
    `adminEmail` VARCHAR(191) NOT NULL,
    `reason` TEXT NOT NULL,
    `ticketId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`),
    CONSTRAINT `JourneyAuditHistory_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `HealthcareFacility` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `facilityType` VARCHAR(191) NOT NULL DEFAULT 'HOSPITAL',
    `location` TEXT NOT NULL,
    `city` VARCHAR(191) NOT NULL DEFAULT 'Bengaluru',
    `specialties` TEXT NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `emergencyPhone` VARCHAR(191) NULL,
    `websiteUrl` TEXT NULL,
    `appointmentUrl` TEXT NULL,
    `distanceEstimate` VARCHAR(191) NULL,
    `rating` DOUBLE NOT NULL DEFAULT 4.8,
    `isVerified` BOOLEAN NOT NULL DEFAULT true,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `JobReferral` (
    `id` VARCHAR(191) NOT NULL,
    `referrerId` VARCHAR(191) NOT NULL,
    `candidateName` VARCHAR(191) NOT NULL,
    `candidateEmail` VARCHAR(191) NOT NULL,
    `candidatePhone` VARCHAR(191) NULL,
    `companyName` VARCHAR(191) NOT NULL,
    `jobTitle` VARCHAR(191) NOT NULL,
    `jobLocation` VARCHAR(191) NULL,
    `jobDescription` TEXT NOT NULL,
    `referralLink` TEXT NULL,
    `additionalNotes` TEXT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `adminRemarks` TEXT NULL,
    `reviewedByAdminId` VARCHAR(191) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `JobReferral_referrerId_fkey` FOREIGN KEY (`referrerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `MaternalPatient` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `userEmail` VARCHAR(191) NOT NULL,
    `patientName` VARCHAR(191) NOT NULL,
    `isEnrolled` BOOLEAN NOT NULL DEFAULT false,
    `enrolledAt` DATETIME(3) NULL,
    `gestationalWeeks` INTEGER NOT NULL DEFAULT 20,
    `trimester` VARCHAR(191) NOT NULL DEFAULT 'Second Trimester',
    `expectedDueDate` VARCHAR(191) NULL,
    `bloodGroup` VARCHAR(191) NULL,
    `emergencyContactJson` JSON NULL,
    `allergies` TEXT NULL,
    `medicalHistory` TEXT NULL,
    `hospitalRegistrationJson` JSON NULL,
    `clinicalVitalsJson` JSON NULL,
    `dietPlanJson` JSON NULL,
    `medicationScheduleJson` JSON NULL,
    `adherenceScore` INTEGER NOT NULL DEFAULT 100,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `MaternalPatient_userId_key`(`userId`),
    UNIQUE INDEX `MaternalPatient_userEmail_key`(`userEmail`),
    PRIMARY KEY (`id`),
    CONSTRAINT `MaternalPatient_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `ClinicalScanReport` (
    `id` VARCHAR(191) NOT NULL,
    `patientId` VARCHAR(191) NOT NULL,
    `scanType` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `gestationalWeek` INTEGER NOT NULL,
    `scanDate` VARCHAR(191) NOT NULL,
    `hospitalId` VARCHAR(191) NULL,
    `hospitalName` VARCHAR(191) NOT NULL,
    `department` VARCHAR(191) NULL,
    `radiologistName` VARCHAR(191) NULL,
    `indication` TEXT NULL,
    `fetalCount` VARCHAR(191) NULL,
    `presentation` VARCHAR(191) NULL,
    `placentaLocation` VARCHAR(191) NULL,
    `amnioticFluidAFI` VARCHAR(191) NULL,
    `biometricsJson` JSON NULL,
    `organSystemsJson` JSON NULL,
    `organSystemEvaluationsJson` JSON NULL,
    `impression` TEXT NOT NULL,
    `recommendationsJson` JSON NULL,
    `scanStatus` VARCHAR(191) NOT NULL DEFAULT 'CLEARED_NORMAL',
    `sampleImagesJson` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`),
    CONSTRAINT `ClinicalScanReport_patientId_fkey` FOREIGN KEY (`patientId`) REFERENCES `MaternalPatient`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `HealthNotification` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `userEmail` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `message` TEXT NOT NULL,
    `scheduledTime` VARCHAR(191) NULL,
    `medicineId` VARCHAR(191) NULL,
    `isRead` BOOLEAN NOT NULL DEFAULT false,
    `isActioned` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `actionedAt` DATETIME(3) NULL,

    INDEX `HealthNotification_userEmail_createdAt_idx`(`userEmail`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `HealthNotification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `Notification` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `message` TEXT NOT NULL,
    `type` VARCHAR(191) NOT NULL DEFAULT 'SYSTEM',
    `isRead` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Notification_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `Notification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

























-- ============================================================================
-- Reference Catalog Seed Data (Course, LearningResource, SupportResource, HealthcareFacility)
-- Note: Run `npm --prefix server run db:seed` to create/update the initial
-- Admin account (admin@careerbridge.org / Admin@2026!) with hashed password.
-- ============================================================================
INSERT IGNORE INTO `Course` (`id`, `title`, `description`, `category`, `difficulty`, `duration`, `provider`, `isFree`, `url`, `targetRoles`, `tags`, `createdAt`, `updatedAt`) VALUES ('3cb9f3ea-750e-4b05-9404-8fbd43992ac5','Modern React & TypeScript for Returners','Bridge the gap between older frontend libraries and contemporary React 18+ patterns, functional components, hooks, and TypeScript typing.','Tech','Intermediate','4 weeks (3 hrs/week)','Career Bridge Academy',1,'https://react.dev/learn','Frontend Developer, Full Stack Developer','React, TypeScript, State Management, Vite','2026-11-11 09:16:38.411','2026-11-11 09:16:38.411'),('3ff7f15d-565b-4906-8980-9e39810fbdf4','Agile Team Workflows & Async Tools','Master modern collaboration tools including Jira, GitHub project boards, Slack etiquette, and asynchronous product standups.','Leadership','Beginner','2 weeks (2 hrs/week)','Atlassian University',1,'https://www.atlassian.com/agile','Product Manager, QA Engineer, Developer','Agile, Scrum, Remote Work, Jira','2026-11-11 09:16:38.411','2026-11-11 09:16:38.411'),('6ba524bc-996a-4bd2-b522-f73a88c5cd7c','AI Productivity & Assisted Coding Workflows','Harness modern AI developer tools, automated code reviews, and structured prompting to upskill faster.','Tech','Beginner','3 weeks (2 hrs/week)','DeepLearning.AI',1,'https://www.deeplearning.ai/short-courses/','Software Engineer, QA Engineer, Product Manager','AI, Generative AI, Prompt Engineering, Productivity','2026-11-11 09:16:38.411','2026-11-11 09:16:38.411'),('7d10c737-ef87-4b02-b00c-51966723e706','Confidence, Executive Presence & Gap Pitching','Transform interview anxiety into quiet confidence. Learn how to address employment gaps compellingly and advocate for workplace flexibility.','Communication','Beginner','2 weeks (1.5 hrs/week)','Career Bridge Mentoring',1,'https://grow.google/certificates/interview-warmup/','All Returners','Interviews, Salary Negotiation, Confidence','2026-11-11 09:16:38.411','2026-11-11 09:16:38.411'),('8f099155-f86d-42a5-bbd1-f15ea6ec6338','Data Analysis Essentials with SQL & Python','Hands-on practical business intelligence and exploratory data analysis using SQL window functions, Pandas, and data storytelling.','Data & AI','Intermediate','5 weeks (3 hrs/week)','freeCodeCamp',1,'https://www.freecodecamp.org/learn/data-analysis-with-python/','Data Analyst, Business Analyst','SQL, Python, Analytics, Dashboards','2026-11-11 09:16:38.411','2026-11-11 09:16:38.411'),('b31d9a75-6fa8-4e13-b6b6-cc5c9b8a10c6','Full-Stack Node.js & MySQL Architecture','Refresh backend engineering fundamentals with Express, Prisma ORM, relational databases, and secure JWT authentication.','Tech','Advanced','6 weeks (4 hrs/week)','Career Bridge Academy',1,'https://www.prisma.io/docs','Full Stack Developer, Backend Developer','Node.js, Express, MySQL, Prisma, APIs','2026-11-11 09:16:38.411','2026-11-11 09:16:38.411');
INSERT IGNORE INTO `LearningResource` (`id`, `title`, `skill`, `category`, `platform`, `description`, `resource_type`, `difficulty`, `resource_url`, `is_free`, `created_at`) VALUES (1,'React Official Interactive Documentation & Learn Track','React','Frontend Development','React.dev','Official component-first curriculum covering Thinking in React, hooks, state management, and modern UI composition.','Documentation','Beginner','https://react.dev/learn',1,'2026-11-11 09:16:38.430'),(2,'TypeScript Handbook for JavaScript Engineers','TypeScript','Frontend Development','Microsoft Learn / TypeScript','Step-by-step guide to static typing, interfaces, generics, and type-safe API integrations.','Article','Intermediate','https://www.typescriptlang.org/docs/handbook/intro.html',1,'2026-11-11 09:16:38.430'),(3,'SQL Bolt Interactive Database Exercises','SQL','Data & Analytics','SQLBolt','Interactive SQL lessons covering SELECT, JOINs, aggregations, and schema design directly in the browser.','Course','Beginner','https://sqlbolt.com/',1,'2026-11-11 09:16:38.430'),(4,'Google Data Analytics & Career Readiness Certificate Prep','Data Analysis','Data & Analytics','Coursera','Structured spreadsheets, SQL, Tableau, and stakeholder data visualization foundation for career returners.','Course','Beginner','https://grow.google/certificates/data-analytics/',0,'2026-11-11 09:16:38.430'),(5,'Playwright End-to-End Test Automation Tutorial','QA Automation','Quality Assurance','Playwright Docs','Modern browser testing across Chromium, Firefox, and WebKit with reliable locators and CI integration.','Documentation','Intermediate','https://playwright.dev/docs/intro',1,'2026-11-11 09:16:38.430'),(6,'Product Management & Agile Delivery Playbook','Product Management','Product & Leadership','Atlassian Coach','Practical roadmapping, sprint rituals, OKRs, and cross-functional prioritization for returning product leads.','Video','Intermediate','https://www.atlassian.com/agile/product-management',1,'2026-11-11 09:16:38.430'),(7,'CS50x Introduction to Computer Science','Algorithms & Python','Computer Science','Harvard edX','Foundational computer science refresher spanning C, Python, SQL, and web application engineering.','Video','Beginner','https://cs50.harvard.edu/x/',1,'2026-11-11 09:16:38.430'),(8,'Interview Warmup & Career Gap Storytelling Studio','Interview Preparation','Career Readiness','Grow with Google','Interactive practice questions to articulate your career break strengths cleanly and calmly.','Course','Beginner','https://grow.google/certificates/interview-warmup/',1,'2026-11-11 09:16:38.430');
INSERT IGNORE INTO `SupportResource` (`id`, `title`, `category`, `description`, `providerName`, `location`, `contactInfo`, `externalUrl`, `isVerified`, `createdAt`, `updatedAt`) VALUES ('6e91f18a-6300-43b4-9b66-323dcf01da25','Tele-MANAS Perinatal & Maternal Mental Wellbeing Helpline','MENTAL_WELLBEING','24x7 confidential mental health counseling supporting expectant mothers, postpartum transition, and return-to-work anxiety.','Ministry of Health & Family Welfare (NIMHANS)','Online / Nationwide','Toll-Free 24/7: 14416 or 1800-891-4416','https://telemanas.mohfw.gov.in/',1,'2026-11-11 09:16:38.445','2026-11-11 09:16:38.445'),('9dfd2fff-f617-4a61-8d50-f0174ddba28d','Pradhan Mantri Matru Vandana Yojana (PMMVY) Helpline Directory','HEALTHCARE','Direct maternity cash benefit support and antenatal registration assistance through Anganwadi and accredited public health centers.','Government of India â€” MoWCD','Online / Nationwide','PMMVY Helpline: 14408 | Janani Shishu Suraksha: 104','https://pmmvy.wcd.gov.in/',1,'2026-11-11 09:16:38.445','2026-11-11 09:16:38.445'),('f334a6a0-eb94-4e75-b15d-3802d30bb7b5','National Commission for Women â€” Maternity Benefit & Workplace Rights','WORK_LIFE_BALANCE','Official guidance on paid maternity leave, crÃ¨che entitlements under the Maternity Benefit (Amendment) Act, and workplace re-entry protections.','Ministry of Women & Child Development (India)','Online / Nationwide','Women Helpline: 181 | NCW: +91-11-26942369','https://wcd.gov.in/',1,'2026-11-11 09:16:38.445','2026-11-11 09:16:38.445'),('f909cea6-e776-4d5f-ab70-494db25a676f','Palna National Creche & Verified Employer Childcare Directory','CHILDCARE','Standards and accredited early childhood care centers supporting working mothers and returning professionals.','Mission Shakti / Palna Scheme','Online / Nationwide','Childline Emergency: 1098','https://missionshakti.wcd.gov.in/',1,'2026-11-11 09:16:38.445','2026-11-11 09:16:38.445');
INSERT IGNORE INTO `HealthcareFacility` (`id`, `name`, `facilityType`, `location`, `city`, `specialties`, `phone`, `emergencyPhone`, `websiteUrl`, `appointmentUrl`, `distanceEstimate`, `rating`, `isVerified`, `isActive`, `createdAt`, `updatedAt`) VALUES ('5f8ba4b0-0660-47e1-a333-46326f800675','Rainbow Childrenâ€™s Hospital & BirthRight Centre','HOSPITAL','Survey No. 8/5, Marathahalli - Sarjapur Outer Ring Road, Kadubeesanahalli, Bengaluru','Bengaluru','Fetal Medicine, Perinatology, Level IV Quaternary NICU, Pre-Conception Genetic Counseling','+91 80 4242 5000','1800 2122','https://www.rainbowhospitals.in','https://www.rainbowhospitals.in/book-appointment','6.8 km',4.85,1,1,'2026-11-11 09:16:38.457','2026-11-11 09:16:38.457'),('706f5fdc-b060-4932-a18e-b1c880b40276','Surya Hospitals Women & Child Care','HOSPITAL','101, Khira Industrial Estate, SV Road, Santacruz West, Mumbai','Mumbai','High Risk Obstetrics, Advance Fetal Echo, NICU Level III, Fertility Support','+91 22 6153 8989','+91 22 6153 8900','https://suryahospitals.com','https://suryahospitals.com/book-appointment','8.0 km',4.8,1,1,'2026-11-11 09:16:38.457','2026-11-11 09:16:38.457'),('7d1456b6-bbf6-4ac0-aefa-81c94c410935','Fernandez Hospital Stork Home','HOSPITAL','Plot No. 769, Road No. 44, Jubilee Hills, Hyderabad','Hyderabad','Natural Birthing, Kangaroo Mother Care, Perinatal Mental Health, Kangaroo Ward','+91 40 4063 2000','+91 40 4063 2108','https://www.fernandez.foundation','https://www.fernandez.foundation/appointment','7.5 km',4.9,1,1,'2026-11-11 09:16:38.457','2026-11-11 09:16:38.457'),('864ec7d3-51e6-48c8-97af-be03b6fc0daf','Cloudnine Maternity & Multi-Specialty Hospital','HOSPITAL','#1533, 9th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru','Bengaluru','High-Risk Obstetrics, Level III NICU, Fetal Diagnostics, 4D Ultrasound, Lactation Support','+91 80 4966 6900','1066 (24/7 Obstetric SOS)','https://www.cloudninecare.com','https://www.cloudninecare.com/book-appointment','3.4 km',4.9,1,1,'2026-11-11 09:16:38.457','2026-11-11 09:16:38.457'),('a6b3582d-7070-45fe-bd2c-36cb9f70636c','Apollo Cradle & Childrenâ€™s Hospital','HOSPITAL','No. 58, 5th Cross, 18th Main, 6th Block, Koramangala, Bengaluru','Bengaluru','Painless Labor & Delivery, High-Risk Pregnancy Care, Level III NICU, Postnatal Physiotherapy','+91 80 4424 4424','1066','https://www.apollocradle.com','https://www.apollocradle.com/appointments','5.1 km',4.8,1,1,'2026-11-11 09:16:38.457','2026-11-11 09:16:38.457'),('b96f7cee-b376-46aa-ac58-0473c13aa726','Fortis La Femme Centre for Women','MATERNITY_CENTER','No. 62, Richmond Road, Behind Sacred Heart Church, Bengaluru','Bengaluru','Boutique Birthing Suites, Midwifery-Led Care, Postpartum Mental Wellness, Lactation Consultation','+91 80 6621 4444','+91 80 6621 4000','https://www.fortishealthcare.com','https://www.fortishealthcare.com/book-appointment','4.2 km',4.75,1,1,'2026-11-11 09:16:38.457','2026-11-11 09:16:38.457');

SET FOREIGN_KEY_CHECKS = 1;
