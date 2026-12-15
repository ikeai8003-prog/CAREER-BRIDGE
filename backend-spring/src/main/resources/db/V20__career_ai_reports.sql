-- =============================================================================
-- CareerBridge LangGraph + Groq AI Career Reports Persistence (MySQL 8.x)
-- Additive migration preserving all existing tables and data.
-- =============================================================================

CREATE TABLE IF NOT EXISTS `career_ai_reports` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `resume_document_id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `status` VARCHAR(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'COMPLETED',
  `model_name` VARCHAR(128) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'openai/gpt-oss-120b',
  `schema_version` VARCHAR(64) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'langgraph-groq-v1',
  `file_type` VARCHAR(32) COLLATE utf8mb4_unicode_ci NULL,
  `used_ocr` TINYINT(1) NOT NULL DEFAULT 0,
  `report_json` LONGTEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_car_user_created` (`user_id`, `created_at`),
  INDEX `idx_car_resume_doc` (`resume_document_id`),
  CONSTRAINT `fk_car_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_car_resume_doc` FOREIGN KEY (`resume_document_id`) REFERENCES `resume_documents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
