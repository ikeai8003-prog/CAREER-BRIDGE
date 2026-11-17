-- V7: One Patient, One Assigned Hospital Relationship
-- Enforces that each pregnant patient is assigned to strictly one hospital at a time.

ALTER TABLE maternalpatient
    ADD COLUMN assignedHospitalId VARCHAR(191) NULL DEFAULT NULL,
    ADD COLUMN assignedHospitalName VARCHAR(191) NULL DEFAULT NULL,
    ADD COLUMN assignedDoctorName VARCHAR(191) NULL DEFAULT NULL,
    ADD COLUMN hospitalUhid VARCHAR(191) NULL DEFAULT NULL,
    ADD COLUMN hospitalAssignedAt DATETIME(3) NULL DEFAULT NULL;

CREATE INDEX idx_maternal_assigned_hospital ON maternalpatient(assignedHospitalId);

-- Audit log table for hospital transfer & reassignment
CREATE TABLE IF NOT EXISTS hospital_patient_transfer_log (
    id VARCHAR(191) PRIMARY KEY,
    patientUserId VARCHAR(191) NOT NULL,
    patientName VARCHAR(191) NULL,
    fromHospitalId VARCHAR(191) NULL,
    fromHospitalName VARCHAR(191) NULL,
    toHospitalId VARCHAR(191) NOT NULL,
    toHospitalName VARCHAR(191) NOT NULL,
    transferReason TEXT NULL,
    transferredAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    transferredByUserId VARCHAR(191) NOT NULL,
    KEY idx_transfer_patient (patientUserId),
    KEY idx_transfer_to_hosp (toHospitalId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Backfill existing registrations where hospitalRegistrationJson has hospitalId
UPDATE maternalpatient
SET 
    assignedHospitalId = JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.hospitalId')),
    assignedHospitalName = JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.hospitalName')),
    assignedDoctorName = COALESCE(
        JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.assignedDoctor')),
        JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.doctorName'))
    ),
    hospitalUhid = JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.hospitalUHID')),
    hospitalAssignedAt = CURRENT_TIMESTAMP(3)
WHERE hospitalRegistrationJson IS NOT NULL 
  AND JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.hospitalId')) IS NOT NULL
  AND JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.hospitalId')) != 'null'
  AND JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.hospitalId')) != ''
  AND JSON_UNQUOTE(JSON_EXTRACT(hospitalRegistrationJson, '$.isRegistered')) = 'true';
