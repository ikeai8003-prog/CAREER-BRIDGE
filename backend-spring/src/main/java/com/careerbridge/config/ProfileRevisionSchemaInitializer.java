package com.careerbridge.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

@Component
public class ProfileRevisionSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(ProfileRevisionSchemaInitializer.class);
    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public ProfileRevisionSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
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
            log.warn("Skipping MySQL profile revision schema check: {}", e.getMessage());
            return;
        }

        safeAddColumn("healthcarefacility", "description", "TEXT NULL");
        safeAddColumn("healthcarefacility", "facilitiesJson", "TEXT NULL");
        safeAddColumn("healthcarefacility", "profileApprovalStatus", "VARCHAR(64) NULL DEFAULT 'APPROVED'");

        safeAddColumn("companies", "registrationNumber", "VARCHAR(191) NULL");
        safeAddColumn("companies", "companySize", "VARCHAR(128) NULL");
        safeAddColumn("companies", "address", "TEXT NULL");
        safeAddColumn("companies", "contactPerson", "VARCHAR(191) NULL");
        safeAddColumn("companies", "contactEmail", "VARCHAR(191) NULL");
        safeAddColumn("companies", "contactPhone", "VARCHAR(64) NULL");
        safeAddColumn("companies", "hiringInfo", "TEXT NULL");
        safeAddColumn("companies", "logoUrl", "TEXT NULL");
        safeAddColumn("companies", "verificationDocumentsUrl", "TEXT NULL");
        safeAddColumn("companies", "profileApprovalStatus", "VARCHAR(64) NULL DEFAULT 'APPROVED'");

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `profile_revisions` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `organizationType` VARCHAR(32) NOT NULL,
                  `organizationId` VARCHAR(191) NOT NULL,
                  `organizationName` VARCHAR(191) NOT NULL,
                  `revisionNumber` INT NOT NULL DEFAULT 1,
                  `status` VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
                  `previousDataJson` LONGTEXT NOT NULL,
                  `proposedDataJson` LONGTEXT NOT NULL,
                  `changedFieldsJson` TEXT NULL,
                  `submittedByUserId` VARCHAR(191) NOT NULL,
                  `submittedByName` VARCHAR(191) NULL,
                  `submittedByEmail` VARCHAR(191) NULL,
                  `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `reviewedByUserId` VARCHAR(191) NULL,
                  `reviewedByName` VARCHAR(191) NULL,
                  `reviewedAt` DATETIME(3) NULL,
                  `rejectionReason` TEXT NULL,
                  `adminNotes` TEXT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_prof_rev_org` (`organizationType`, `organizationId`, `revisionNumber`),
                  INDEX `idx_prof_rev_status` (`status`, `submittedAt`)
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
            log.warn("Profile revision schema note: {}", e.getMessage());
        }
    }
}
