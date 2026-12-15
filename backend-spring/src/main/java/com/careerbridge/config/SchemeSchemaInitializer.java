package com.careerbridge.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.List;

@Component
public class SchemeSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(SchemeSchemaInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public SchemeSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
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
            return;
        }

        List<String> alterCols = List.of(
                "ALTER TABLE `government_scheme` ADD COLUMN `status` VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'",
                "ALTER TABLE `government_scheme` ADD COLUMN `state_name` VARCHAR(128) NULL DEFAULT 'ALL_INDIA'",
                "ALTER TABLE `government_scheme` ADD COLUMN `district_name` VARCHAR(128) NULL",
                "ALTER TABLE `government_scheme` ADD COLUMN `valid_from` VARCHAR(32) NULL",
                "ALTER TABLE `government_scheme` ADD COLUMN `valid_until` VARCHAR(32) NULL",
                "ALTER TABLE `government_scheme` ADD COLUMN `rules_json` LONGTEXT NULL",
                "ALTER TABLE `government_scheme` ADD COLUMN `questions_json` LONGTEXT NULL",
                "ALTER TABLE `government_scheme` ADD COLUMN `config_version` INT NOT NULL DEFAULT 1",
                "ALTER TABLE `government_scheme` ADD COLUMN `updated_by_admin_id` VARCHAR(191) NULL"
        );
        for (String sql : alterCols) {
            try {
                jdbcTemplate.execute(sql);
            } catch (Exception ignored) {
                // column already exists
            }
        }

        try {
            jdbcTemplate.execute("""
                    CREATE TABLE IF NOT EXISTS `scheme_audit_logs` (
                      `id` VARCHAR(64) COLLATE utf8mb4_unicode_ci NOT NULL PRIMARY KEY,
                      `scheme_id` VARCHAR(64) COLLATE utf8mb4_unicode_ci NOT NULL,
                      `admin_user_id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
                      `action` VARCHAR(64) COLLATE utf8mb4_unicode_ci NOT NULL,
                      `config_version` INT NOT NULL DEFAULT 1,
                      `change_summary` TEXT COLLATE utf8mb4_unicode_ci NOT NULL,
                      `snapshot_json` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
                      `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                      INDEX `idx_sal_scheme_created` (`scheme_id`, `created_at`)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
            jdbcTemplate.execute("""
                    CREATE TABLE IF NOT EXISTS `user_scheme_eligibility_evaluations` (
                      `id` VARCHAR(64) COLLATE utf8mb4_unicode_ci NOT NULL PRIMARY KEY,
                      `user_id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
                      `scheme_id` VARCHAR(64) COLLATE utf8mb4_unicode_ci NOT NULL,
                      `eligibility_status` VARCHAR(64) COLLATE utf8mb4_unicode_ci NOT NULL,
                      `match_percent` INT NOT NULL DEFAULT 0,
                      `missing_fields_json` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
                      `matched_criteria_json` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
                      `failed_criteria_json` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
                      `submitted_answers_json` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
                      `evaluated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                      INDEX `idx_usee_user_scheme` (`user_id`, `scheme_id`, `evaluated_at`)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                    """);
        } catch (Exception e) {
            log.warn("Scheme MySQL schema initializer note: {}", e.getMessage());
        }
    }
}
