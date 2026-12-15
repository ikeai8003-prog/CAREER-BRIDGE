-- From-scratch training: learning paths, modules (lesson kept once written), quiz / final exam attempts. Safe to re-run.
CREATE TABLE IF NOT EXISTS `learningpath` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `title` varchar(191) NOT NULL,
  `targetRole` varchar(120) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'ACTIVE',
  `finalScore` int DEFAULT NULL,
  `finalTotal` int DEFAULT NULL,
  `passedAt` datetime(6) DEFAULT NULL,
  `createdAt` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_learningpath_user` (`userId`),
  CONSTRAINT `fk_learningpath_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `learningmodule` (
  `id` varchar(191) NOT NULL,
  `pathId` varchar(191) NOT NULL,
  `position` int NOT NULL,
  `title` varchar(191) NOT NULL,
  `objectivesJson` text NOT NULL,
  `lessonJson` text,
  `status` varchar(20) NOT NULL DEFAULT 'LOCKED',
  `bestScore` int DEFAULT NULL,
  `bestTotal` int DEFAULT NULL,
  `completedAt` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_learningmodule_path` (`pathId`, `position`),
  CONSTRAINT `fk_learningmodule_path` FOREIGN KEY (`pathId`) REFERENCES `learningpath` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `examattempt` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `pathId` varchar(191) NOT NULL,
  `moduleId` varchar(191) DEFAULT NULL,
  `kind` varchar(10) NOT NULL,
  `questionsJson` text NOT NULL,
  `source` varchar(40) NOT NULL,
  `score` int DEFAULT NULL,
  `total` int NOT NULL,
  `passed` bit(1) DEFAULT NULL,
  `createdAt` datetime(6) NOT NULL,
  `submittedAt` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_examattempt_user` (`userId`, `pathId`),
  CONSTRAINT `fk_examattempt_path` FOREIGN KEY (`pathId`) REFERENCES `learningpath` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
