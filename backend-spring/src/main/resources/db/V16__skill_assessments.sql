-- Career Mentor skill quiz results (graded in code by the AI service).
CREATE TABLE IF NOT EXISTS `skillassessment` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `quizId` varchar(191) NOT NULL,
  `skill` varchar(60) NOT NULL,
  `score` int NOT NULL,
  `total` int NOT NULL,
  `level` varchar(20) NOT NULL,
  `createdAt` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_skillassessment_quiz` (`quizId`),
  KEY `idx_skillassessment_user` (`userId`, `createdAt`),
  CONSTRAINT `fk_skillassessment_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
