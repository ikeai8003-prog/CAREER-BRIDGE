-- Health agent (per AI Health Agent plan): medicine schedules as instructed, dose log, water log and goal.
-- Safe to re-run.
CREATE TABLE IF NOT EXISTS `medicationschedule` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `doseText` varchar(191) DEFAULT NULL,
  `timesCsv` varchar(100) NOT NULL,
  `startDate` varchar(10) NOT NULL,
  `endDate` varchar(10) DEFAULT NULL,
  `instructions` varchar(500) DEFAULT NULL,
  `source` varchar(30) NOT NULL DEFAULT 'USER',
  `reminderIdsCsv` varchar(1000) DEFAULT NULL,
  `active` bit(1) NOT NULL DEFAULT b'1',
  `createdAt` datetime(6) NOT NULL,
  `updatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_medsched_user` (`userId`),
  CONSTRAINT `fk_medsched_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `doselog` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `scheduleId` varchar(191) NOT NULL,
  `doseDate` varchar(10) NOT NULL,
  `doseTime` varchar(5) NOT NULL,
  `status` varchar(10) NOT NULL,
  `loggedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_dose` (`scheduleId`, `doseDate`, `doseTime`),
  KEY `idx_doselog_user_date` (`userId`, `doseDate`),
  CONSTRAINT `fk_doselog_schedule` FOREIGN KEY (`scheduleId`) REFERENCES `medicationschedule` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `hydrationentry` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `amountMl` int NOT NULL,
  `entryDate` varchar(10) NOT NULL,
  `loggedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_hydration_user` (`userId`, `entryDate`),
  CONSTRAINT `fk_hydration_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `wellnessgoal` (
  `userId` varchar(191) NOT NULL,
  `hydrationTargetMl` int DEFAULT NULL,
  `targetSource` varchar(30) DEFAULT NULL,
  `updatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`userId`),
  CONSTRAINT `fk_wellnessgoal_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
