-- =============================================================================
-- Career Bridge — Migration V2: Add Pregnancy Journal Table
-- Scoped to authenticated user, validates pregnancy week (1..40), and date-typed
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `career_bridge` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `career_bridge`;

CREATE TABLE IF NOT EXISTS `pregnancyjournal` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pregnancyWeek` int NOT NULL,
  `entryDate` date NOT NULL,
  `title` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `content` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_pregnancyjournal_userId` (`userId`),
  KEY `idx_pregnancyjournal_userId_week` (`userId`, `pregnancyWeek`),
  CONSTRAINT `chk_pregnancyjournal_week` CHECK (`pregnancyWeek` >= 1 AND `pregnancyWeek` <= 40),
  CONSTRAINT `fk_pregnancyjournal_userId` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
