package com.careerbridge.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

@Component
public class JobEnhancementSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(JobEnhancementSchemaInitializer.class);
    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public JobEnhancementSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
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
            log.warn("Skipping MySQL job enhancement schema check: {}", e.getMessage());
            return;
        }

        safeAddColumn("job", "descriptionFormat", "VARCHAR(32) NULL DEFAULT 'HTML'");
        safeAddColumn("job", "department", "VARCHAR(191) NULL");
        safeAddColumn("job", "responsibilitiesListJson", "TEXT NULL");
        safeAddColumn("job", "requiredSkillsListJson", "TEXT NULL");
        safeAddColumn("job", "qualificationsListJson", "TEXT NULL");
        safeAddColumn("job", "benefitsListJson", "TEXT NULL");
        safeAddColumn("job", "requiredExperience", "VARCHAR(191) NULL");
        safeAddColumn("job", "workingHours", "VARCHAR(191) NULL");
        safeAddColumn("job", "flexibleWorkingHours", "TINYINT(1) NOT NULL DEFAULT 0");
        safeAddColumn("job", "partTimeAvailable", "TINYINT(1) NOT NULL DEFAULT 0");
        safeAddColumn("job", "careerBreakFriendly", "TINYINT(1) NOT NULL DEFAULT 1");
        safeAddColumn("job", "maternityReturnerFriendly", "TINYINT(1) NOT NULL DEFAULT 0");
        safeAddColumn("job", "trainingAndRejoiningSupport", "TEXT NULL");
        safeAddColumn("job", "numberOfOpenings", "INT NOT NULL DEFAULT 1");

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `job_documents` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `jobId` VARCHAR(191) NULL,
                  `recruiterId` VARCHAR(191) NOT NULL,
                  `originalFilename` VARCHAR(255) NOT NULL,
                  `mimeType` VARCHAR(128) NOT NULL,
                  `fileSize` BIGINT NOT NULL,
                  `storageKey` VARCHAR(255) NOT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_job_docs_job` (`jobId`),
                  INDEX `idx_job_docs_recruiter` (`recruiterId`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);
    }

    private void safeAddColumn(String table, String column, String definition) {
        try {
            Integer count = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
                    Integer.class, table, column
            );
            if (count == null || count == 0) {
                jdbcTemplate.execute("ALTER TABLE `" + table + "` ADD COLUMN `" + column + "` " + definition);
                log.info("Added column {}.{}", table, column);
            }
        } catch (Exception e) {
            log.warn("Column check/add for {}.{} note: {}", table, column, e.getMessage());
        }
    }

    private void safeExecute(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception e) {
            log.warn("Job enhancement schema note: {}", e.getMessage());
        }
    }
}

