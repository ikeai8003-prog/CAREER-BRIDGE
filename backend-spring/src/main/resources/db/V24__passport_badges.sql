-- Signed CareerBridge job-ready badges (payload stored exactly as signed). Safe to re-run.
CREATE TABLE IF NOT EXISTS `passportbadge` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `payloadJson` text NOT NULL,
  `signature` varchar(128) NOT NULL,
  `issuedAt` datetime(6) NOT NULL,
  `revoked` bit(1) NOT NULL DEFAULT b'0',
  PRIMARY KEY (`id`),
  KEY `idx_passportbadge_user` (`userId`),
  CONSTRAINT `fk_passportbadge_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
