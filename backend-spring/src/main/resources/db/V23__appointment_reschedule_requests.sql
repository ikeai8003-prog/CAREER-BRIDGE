-- Migration V23: Dedicated Appointment Reschedule Requests Table (Preserves Confirmed Appointment Integrity)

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
