-- =============================================================================
-- Career Bridge Hybrid Architecture — Additive MySQL 8.x Migrations (Safe)
-- Preserves all 24 existing tables and data untouched.
-- =============================================================================

CREATE TABLE IF NOT EXISTS `companies` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ownerUserId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `industry` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `location` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `website` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `verificationStatus` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `verificationRemarks` text COLLATE utf8mb4_unicode_ci,
  `verifiedByAdminId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `verifiedAt` datetime(3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Companies_ownerUserId_key` (`ownerUserId`),
  CONSTRAINT `Companies_ownerUserId_fkey` FOREIGN KEY (`ownerUserId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `resume_documents` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fileName` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `storageKey` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `publicUrl` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `storageProvider` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'LOCAL',
  `mimeType` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fileSize` bigint NOT NULL DEFAULT 0,
  `parsingStatus` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `extractedTextPreview` text COLLATE utf8mb4_unicode_ci,
  `extractedSkillsJson` json DEFAULT NULL,
  `experienceYearsEstimate` int DEFAULT NULL,
  `isPrimary` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `ResumeDocuments_userId_idx` (`userId`),
  CONSTRAINT `ResumeDocuments_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `candidate_skill_analyses` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `resumeDocumentId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `extractedSkillsJson` json DEFAULT NULL,
  `categoriesJson` json DEFAULT NULL,
  `seniorityHint` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `summarySuggestion` text COLLATE utf8mb4_unicode_ci,
  `modelVersion` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'nlp-skill-extractor-v1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `CandidateSkillAnalyses_userId_idx` (`userId`),
  CONSTRAINT `CandidateSkillAnalyses_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_match_scores` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `jobId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `matchScore` int NOT NULL,
  `skillOverlapScore` double NOT NULL DEFAULT 0,
  `semanticSimilarity` double NOT NULL DEFAULT 0,
  `matchedSkillsJson` json DEFAULT NULL,
  `missingSkillsJson` json DEFAULT NULL,
  `reasonsJson` json DEFAULT NULL,
  `computedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `JobMatchScores_userId_jobId_key` (`userId`, `jobId`),
  KEY `JobMatchScores_jobId_score_idx` (`jobId`, `matchScore`),
  CONSTRAINT `JobMatchScores_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `JobMatchScores_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `job` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

