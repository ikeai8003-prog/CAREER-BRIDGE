-- Job-readiness assessments written and scored by the AI assessor. Safe to re-run.
CREATE TABLE IF NOT EXISTS `readinessassessment` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `targetRole` varchar(120) NOT NULL,
  `level` varchar(40) NOT NULL,
  `paperJson` text NOT NULL,
  `answersJson` text,
  `resultJson` text,
  `score` int DEFAULT NULL,
  `band` varchar(20) DEFAULT NULL,
  `tabSwitches` int NOT NULL DEFAULT 0,
  `createdAt` datetime(6) NOT NULL,
  `deadlineAt` datetime(6) NOT NULL,
  `submittedAt` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_readiness_user` (`userId`, `createdAt`),
  CONSTRAINT `fk_readiness_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
