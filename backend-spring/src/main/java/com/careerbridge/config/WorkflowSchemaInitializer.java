package com.careerbridge.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

/**
 * Ensures additive MySQL schema changes for community-scoped mentor assignments,
 * hospital timezones, UTC appointment timestamps, and auth-less doctor profiles exist
 * without executing MySQL-specific SQL against H2 in tests.
 */
@Component
public class WorkflowSchemaInitializer {

    private static final Logger log = LoggerFactory.getLogger(WorkflowSchemaInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public WorkflowSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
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
            log.warn("Skipping MySQL workflow schema check: {}", e.getMessage());
            return;
        }

        safeExecute("""
                CREATE TABLE IF NOT EXISTS `community_mentor_assignments` (
                  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL PRIMARY KEY,
                  `communityId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
                  `userId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
                  `assignedByAdminId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
                  `status` VARCHAR(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
                  `assignedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  UNIQUE KEY `uq_community_mentor` (`communityId`, `userId`),
                  INDEX `idx_cm_assign_comm_status` (`communityId`, `status`),
                  INDEX `idx_cm_assign_user_status` (`userId`, `status`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);

        safeAddColumn("healthcarefacility", "timezone", "VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata'");
        safeAddColumn("hospitalappointment", "timezone", "VARCHAR(64) NULL");
        safeAddColumn("hospitalappointment", "scheduledAtUtc", "DATETIME(3) NULL");
        safeExecute("""
                CREATE TABLE IF NOT EXISTS `appointment_reschedule_requests` (
                  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
                  `appointmentId` VARCHAR(191) NOT NULL,
                  `hospitalId` VARCHAR(191) NOT NULL,
                  `patientUserId` VARCHAR(191) NOT NULL,
                  `requestedByRole` VARCHAR(32) NOT NULL DEFAULT 'PATIENT',
                  `originalDate` VARCHAR(32) NOT NULL,
                  `originalTime` VARCHAR(32) NOT NULL,
                  `requestedDate` VARCHAR(32) NOT NULL,
                  `requestedTime` VARCHAR(32) NOT NULL,
                  `requestedDoctorStaffId` VARCHAR(191) NULL,
                  `requestedDoctorName` VARCHAR(191) NULL,
                  `requestedRoomNumber` VARCHAR(64) NULL,
                  `reason` TEXT NULL,
                  `rejectionReason` TEXT NULL,
                  `status` VARCHAR(32) NOT NULL DEFAULT 'PENDING',
                  `reviewedByUserId` VARCHAR(191) NULL,
                  `reviewedAt` DATETIME(3) NULL,
                  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                  INDEX `idx_resched_appt` (`appointmentId`, `status`),
                  INDEX `idx_resched_hosp` (`hospitalId`, `status`),
                  INDEX `idx_resched_patient` (`patientUserId`, `status`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                """);
        makeHospitalStaffUserIdNullable();
    }

    private void makeHospitalStaffUserIdNullable() {
        try {
            String isNullable = jdbcTemplate.queryForObject(
                    "SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hospitalstaff' AND COLUMN_NAME = 'userId'",
                    String.class
            );
            if ("NO".equalsIgnoreCase(isNullable)) {
                jdbcTemplate.execute("ALTER TABLE `hospitalstaff` MODIFY COLUMN `userId` VARCHAR(191) NULL");
            }
        } catch (Exception e) {
            log.warn("HospitalStaff nullable userId migration note: {}", e.getMessage());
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
            }
        } catch (Exception e) {
            log.warn("Workflow schema column check for {}.{}: {}", table, column, e.getMessage());
        }
    }

    private void safeExecute(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception e) {
            log.warn("Workflow MySQL schema note: {}", e.getMessage());
        }
    }
}
