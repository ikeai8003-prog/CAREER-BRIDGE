package com.careerbridge.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

@Component
public class JobConfigurationSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(JobConfigurationSchemaInitializer.class);
    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public JobConfigurationSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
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
            log.warn("Skipping MySQL job configuration schema check: {}", e.getMessage());
            return;
        }

        safeAddColumn("job", "companyId", "VARCHAR(191) NULL");
        safeAddColumn("job", "jobRole", "VARCHAR(191) NULL");

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `company_job_configurations` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `companyId` VARCHAR(191) NOT NULL,
                  `configType` VARCHAR(32) NOT NULL,
                  `name` VARCHAR(191) NOT NULL,
                  `normalizedName` VARCHAR(191) NOT NULL,
                  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
                  `source` VARCHAR(32) NOT NULL DEFAULT 'MANUAL',
                  `sourceDocumentName` VARCHAR(255) NULL,
                  `createdByUserId` VARCHAR(191) NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_company_job_cfg` (`companyId`, `configType`, `normalizedName`),
                  INDEX `idx_company_job_cfg_lookup` (`companyId`, `configType`, `isActive`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeExecute("""
                UPDATE `job` j
                JOIN `companies` c ON c.`ownerUserId` = j.`employerId`
                SET j.`companyId` = c.`id`
                WHERE j.`companyId` IS NULL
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
            log.warn("Job configuration schema note: {}", e.getMessage());
        }
    }
}
