package com.careerbridge.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

@Component
public class OnboardingSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(OnboardingSchemaInitializer.class);
    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public OnboardingSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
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
            log.warn("Skipping MySQL onboarding schema check: {}", e.getMessage());
            return;
        }

        // 1. Ensure user table allows nullable email and has phone + phoneVerified
        safeExecute("ALTER TABLE `user` MODIFY COLUMN `email` VARCHAR(191) NULL");
        safeAddColumn("user", "phone", "VARCHAR(64) NULL");
        safeAddColumn("user", "phoneVerified", "TINYINT(1) NOT NULL DEFAULT 0");
        safeCreateIndex("CREATE UNIQUE INDEX `uq_user_phone` ON `user` (`phone`)");

        // 2. Ensure profile table has structured preference & onboarding fields
        safeAddColumn("profile", "education", "VARCHAR(128) NULL");
        safeAddColumn("profile", "preferredLanguage", "VARCHAR(64) NULL DEFAULT 'en'");
        safeAddColumn("profile", "privacyAccepted", "TINYINT(1) NOT NULL DEFAULT 0");
        safeAddColumn("profile", "termsAccepted", "TINYINT(1) NOT NULL DEFAULT 0");
        safeAddColumn("profile", "onboardingStatus", "VARCHAR(64) NOT NULL DEFAULT 'INCOMPLETE'");
        safeAddColumn("profile", "onboardingCompleted", "TINYINT(1) NOT NULL DEFAULT 0");

        // Consent must be given, never assumed
        safeExecute("ALTER TABLE `profile` ALTER COLUMN `consentAccepted` SET DEFAULT 0");
        safeExecute("ALTER TABLE `profile` MODIFY COLUMN `consentDate` DATETIME(3) NULL DEFAULT NULL");

        // Backfill existing profiles that already saved support requirements
        safeExecute("""
                UPDATE `profile`
                SET `onboardingStatus` = 'COMPLETED',
                    `onboardingCompleted` = 1,
                    `privacyAccepted` = 1,
                    `termsAccepted` = 1
                WHERE `consentAccepted` = 1 AND `consentDate` IS NOT NULL AND (`onboardingStatus` IS NULL OR `onboardingStatus` = 'INCOMPLETE')
                  AND `additionalSupportRequirements` IS NOT NULL
                  AND TRIM(`additionalSupportRequirements`) <> ''
                  AND TRIM(`additionalSupportRequirements`) <> '[]'
                """);

        // 3. Create normalized user_support_requirements table
        safeExecute("""
                CREATE TABLE IF NOT EXISTS `user_support_requirements` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `userId` VARCHAR(191) NOT NULL,
                  `requirementCode` VARCHAR(128) NOT NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_user_support_req` (`userId`, `requirementCode`),
                  INDEX `idx_usr_sup_user` (`userId`),
                  CONSTRAINT `fk_usr_sup_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        // 4. Create mobile_otp_verifications table
        safeExecute("""
                CREATE TABLE IF NOT EXISTS `mobile_otp_verifications` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `phone` VARCHAR(64) NOT NULL,
                  `purpose` VARCHAR(32) NOT NULL,
                  `otpHash` VARCHAR(255) NOT NULL,
                  `expiresAt` DATETIME(3) NOT NULL,
                  `attempts` INT NOT NULL DEFAULT 0,
                  `verified` TINYINT(1) NOT NULL DEFAULT 0,
                  `verificationToken` VARCHAR(191) NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  INDEX `idx_otp_phone_purpose` (`phone`, `purpose`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);
        verifySchema();
    }

    /** Fail fast with a clear message instead of starting with a half-migrated database. */
    private void verifySchema() {
        for (String[] c : new String[][]{{"user", "phone"}, {"user", "phoneVerified"}, {"profile", "education"},
                {"profile", "preferredLanguage"}, {"profile", "privacyAccepted"}, {"profile", "termsAccepted"},
                {"profile", "onboardingStatus"}, {"profile", "onboardingCompleted"},
                {"user_support_requirements", "requirementCode"}, {"mobile_otp_verifications", "otpHash"}}) {
            Integer count = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
                    Integer.class, c[0], c[1]);
            if (count == null || count == 0) {
                throw new IllegalStateException("Database is missing " + c[0] + "." + c[1]
                        + ". Run the SQL migrations in backend-spring/src/main/resources/db (V13) and restart.");
            }
        }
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

    private void safeCreateIndex(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception ignored) {
            // Index already exists
        }
    }

    private void safeExecute(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception e) {
            log.warn("Schema initializer note: {}", e.getMessage());
        }
    }
}
