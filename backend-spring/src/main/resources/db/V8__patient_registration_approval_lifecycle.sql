-- V8: Patient Registration and Hospital Approval Lifecycle
-- Tracks the lifecycle of patient onboarding with assigned hospital: UNREGISTERED, PENDING_APPROVAL, APPROVED, REJECTED

ALTER TABLE maternalpatient
    ADD COLUMN hospitalRegistrationStatus VARCHAR(64) NOT NULL DEFAULT 'UNREGISTERED',
    ADD COLUMN hospitalRegistrationNotes TEXT NULL DEFAULT NULL,
    ADD COLUMN hospitalRejectionReason VARCHAR(255) NULL DEFAULT NULL,
    ADD COLUMN hospitalApprovedAt DATETIME(3) NULL DEFAULT NULL,
    ADD COLUMN hospitalApprovedByStaffId VARCHAR(191) NULL DEFAULT NULL,
    ADD COLUMN hospitalApprovedByName VARCHAR(191) NULL DEFAULT NULL;

CREATE INDEX idx_maternal_reg_status ON maternalpatient(hospitalRegistrationStatus);
CREATE INDEX idx_maternal_hosp_status ON maternalpatient(assignedHospitalId, hospitalRegistrationStatus);

-- Backfill existing assigned patients as APPROVED so existing active data is preserved
UPDATE maternalpatient
SET 
    hospitalRegistrationStatus = 'APPROVED',
    hospitalApprovedAt = COALESCE(hospitalAssignedAt, CURRENT_TIMESTAMP(3)),
    hospitalApprovedByName = 'Hospital Administration'
WHERE assignedHospitalId IS NOT NULL 
  AND assignedHospitalId != ''
  AND assignedHospitalId != 'null';

-- Update hospitalpatientaccess consent status for pending or granted access
UPDATE hospitalpatientaccess hpa
JOIN maternalpatient mp ON hpa.patientUserId = mp.userId AND hpa.hospitalId = mp.assignedHospitalId
SET hpa.consentStatus = 'GRANTED'
WHERE mp.hospitalRegistrationStatus = 'APPROVED';
