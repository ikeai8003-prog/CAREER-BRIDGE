CREATE TABLE IF NOT EXISTS `career_interview_sessions` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_role` VARCHAR(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` VARCHAR(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'IN_PROGRESS',
  `current_question_index` INT NOT NULL DEFAULT 1,
  `max_questions` INT NOT NULL DEFAULT 5,
  `transcript_json` LONGTEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `evaluation_json` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
  `overall_score` INT NULL,
  `share_with_hr_consent` TINYINT(1) NOT NULL DEFAULT 0,
  `consent_updated_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_cis_user_created` (`user_id`, `created_at`),
  INDEX `idx_cis_user_consent` (`user_id`, `share_with_hr_consent`, `status`),
  CONSTRAINT `fk_cis_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
