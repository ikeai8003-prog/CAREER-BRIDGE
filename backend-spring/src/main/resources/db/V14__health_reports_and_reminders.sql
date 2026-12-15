-- Milestone 3: user-approved AI-extracted health reports (no original files) and reminders.
CREATE TABLE IF NOT EXISTS `healthreport` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `title` varchar(191) NOT NULL,
  `reportDate` varchar(10) DEFAULT NULL,
  `labName` varchar(191) DEFAULT NULL,
  `source` varchar(20) DEFAULT NULL,
  `testsJson` text NOT NULL,
  `summary` text,
  `advice` text,
  `abnormalCount` int NOT NULL DEFAULT 0,
  `createdAt` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_healthreport_user` (`userId`, `createdAt`),
  CONSTRAINT `fk_healthreport_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `reminder` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `title` varchar(191) NOT NULL,
  `notes` varchar(500) DEFAULT NULL,
  `type` varchar(20) NOT NULL DEFAULT 'OTHER',
  `repeatRule` varchar(10) NOT NULL DEFAULT 'NONE',
  `nextDueAt` datetime(6) NOT NULL,
  `active` bit(1) NOT NULL DEFAULT b'1',
  `lastFiredAt` datetime(6) DEFAULT NULL,
  `source` varchar(20) DEFAULT NULL,
  `createdAt` datetime(6) NOT NULL,
  `updatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reminder_due` (`active`, `nextDueAt`),
  KEY `idx_reminder_user` (`userId`),
  CONSTRAINT `fk_reminder_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
