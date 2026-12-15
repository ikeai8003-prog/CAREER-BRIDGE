package com.careerbridge.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

/**
 * Ensures the career_ai_reports table exists in MySQL environments without
 * executing MySQL-specific DDL against H2 during tests.
 */
@Component
public class AiSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(AiSchemaInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public AiSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
    }

    @PostConstruct
    public void initialize() {
        try (Connection conn = dataSource.getConnection()) {
            String product = conn.getMetaData().getDatabaseProductName();
            if (product == null || !product.toLowerCase().contains("mysql")) {
                return;
            }
        } catch (Exception e) {
            log.warn("Skipping MySQL career_ai_reports schema check: {}", e.getMessage());
            return;
        }

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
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
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);
    }

    private void safeExecute(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception e) {
            log.warn("Career AI MySQL schema initializer note: {}", e.getMessage());
        }
    }
}
