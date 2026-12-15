-- V17: tables and columns used by the hospital module entities that had no SQL migration.

-- MySQL has no "ADD COLUMN / CREATE INDEX IF NOT EXISTS"; these helpers make the script safe to re-run.
DROP PROCEDURE IF EXISTS cb_add_column;
DROP PROCEDURE IF EXISTS cb_add_index;
DELIMITER //
CREATE PROCEDURE cb_add_column(IN t VARCHAR(64), IN c VARCHAR(64), IN def TEXT)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = t AND COLUMN_NAME = c) THEN
    SET @cb_sql = CONCAT('ALTER TABLE `', t, '` ADD COLUMN `', c, '` ', def);
    PREPARE cb_stmt FROM @cb_sql; EXECUTE cb_stmt; DEALLOCATE PREPARE cb_stmt;
  END IF;
END //
CREATE PROCEDURE cb_add_index(IN t VARCHAR(64), IN i VARCHAR(64), IN cols TEXT, IN uniq INT)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = t AND INDEX_NAME = i) THEN
    SET @cb_sql = CONCAT('CREATE ', IF(uniq = 1, 'UNIQUE ', ''), 'INDEX `', i, '` ON `', t, '` (', cols, ')');
    PREPARE cb_stmt FROM @cb_sql; EXECUTE cb_stmt; DEALLOCATE PREPARE cb_stmt;
  END IF;
END //
DELIMITER ;

CALL cb_add_column('healthcarefacility', 'contactPersonName', 'varchar(191) NULL');
CALL cb_add_column('healthcarefacility', 'registrationCertificateUrl', 'text NULL');
CALL cb_add_column('healthcarefacility', 'rejectionReason', 'text NULL');
CALL cb_add_column('healthcarefacility', 'state', 'varchar(191) NULL');
CALL cb_add_column('healthcarefacility', 'verificationDocumentsUrl', 'text NULL');
CALL cb_add_column('hospitalappointment', 'approvalType', 'varchar(64) NULL');
CALL cb_add_column('hospitalappointment', 'autoApprovalEvaluationJson', 'text NULL');
CALL cb_add_column('hospitalappointment', 'failureReason', 'text NULL');
CALL cb_add_column('hospitalmedicationplan', 'prescribedByDoctorId', 'varchar(191) NULL');
CALL cb_add_column('hospitalmedicationplan', 'prescriptionUrl', 'text NULL');
CALL cb_add_column('hospitalpatientmessage', 'attachmentName', 'varchar(255) NULL');
CALL cb_add_column('hospitalpatientmessage', 'attachmentUrl', 'text NULL');
CALL cb_add_column('hospitalpatientmessage', 'recipientName', 'varchar(191) NULL');
CALL cb_add_column('hospitalpatientmessage', 'recipientType', 'varchar(32) NULL');
CALL cb_add_column('hospitalpatientmessage', 'recipientUserId', 'varchar(191) NULL');
CALL cb_add_column('hospitalstaff', 'scheduleJson', 'text NULL');
CALL cb_add_column('user', 'mustChangePassword', 'bit(1) NOT NULL DEFAULT b''0''');

CREATE TABLE IF NOT EXISTS `appointment_approval_audit` (
  `id` varchar(191) NOT NULL,
  `appointmentId` varchar(191) DEFAULT NULL,
  `approvalDecision` varchar(64) NOT NULL,
  `approvalType` varchar(64) NOT NULL,
  `createdAt` datetime(6) NOT NULL,
  `doctorStaffId` varchar(191) DEFAULT NULL,
  `evaluatedConditionsJson` text,
  `failureReason` text,
  `hospitalId` varchar(191) NOT NULL,
  `requestedDate` varchar(32) NOT NULL,
  `requestedTime` varchar(32) NOT NULL,
  `ruleVersion` varchar(32) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `hospitaltransferrequest` (
  `id` varchar(191) NOT NULL,
  `completedAt` datetime(6) DEFAULT NULL,
  `fromHospitalId` varchar(191) NOT NULL,
  `fromHospitalName` varchar(191) NOT NULL,
  `medicalRecordConsent` bit(1) NOT NULL,
  `patientName` varchar(191) NOT NULL,
  `patientUserId` varchar(191) NOT NULL,
  `rejectionReason` text,
  `requestedAt` datetime(6) NOT NULL,
  `reviewedAt` datetime(6) DEFAULT NULL,
  `reviewedByName` varchar(191) DEFAULT NULL,
  `reviewedByUserId` varchar(191) DEFAULT NULL,
  `status` varchar(64) NOT NULL,
  `toHospitalId` varchar(191) NOT NULL,
  `toHospitalName` varchar(191) NOT NULL,
  `transferReason` text NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS cb_add_column;
DROP PROCEDURE IF EXISTS cb_add_index;
