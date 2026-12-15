-- V14__profile_approval_workflow.sql
-- Profile revision history & approval workflow for Hospitals and Companies/Recruiters

ALTER TABLE healthcarefacility
  ADD COLUMN IF NOT EXISTS description TEXT NULL,
  ADD COLUMN IF NOT EXISTS facilitiesJson TEXT NULL,
  ADD COLUMN IF NOT EXISTS profileApprovalStatus VARCHAR(64) NULL DEFAULT 'APPROVED';

ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS registrationNumber VARCHAR(191) NULL,
  ADD COLUMN IF NOT EXISTS companySize VARCHAR(128) NULL,
  ADD COLUMN IF NOT EXISTS address TEXT NULL,
  ADD COLUMN IF NOT EXISTS contactPerson VARCHAR(191) NULL,
  ADD COLUMN IF NOT EXISTS contactEmail VARCHAR(191) NULL,
  ADD COLUMN IF NOT EXISTS contactPhone VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS hiringInfo TEXT NULL,
  ADD COLUMN IF NOT EXISTS logoUrl TEXT NULL,
  ADD COLUMN IF NOT EXISTS verificationDocumentsUrl TEXT NULL,
  ADD COLUMN IF NOT EXISTS profileApprovalStatus VARCHAR(64) NULL DEFAULT 'APPROVED';

CREATE TABLE IF NOT EXISTS profile_revisions (
  id VARCHAR(191) NOT NULL PRIMARY KEY,
  organizationType VARCHAR(32) NOT NULL,
  organizationId VARCHAR(191) NOT NULL,
  organizationName VARCHAR(191) NOT NULL,
  revisionNumber INT NOT NULL DEFAULT 1,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
  previousDataJson LONGTEXT NOT NULL,
  proposedDataJson LONGTEXT NOT NULL,
  changedFieldsJson TEXT NULL,
  submittedByUserId VARCHAR(191) NOT NULL,
  submittedByName VARCHAR(191) NULL,
  submittedByEmail VARCHAR(191) NULL,
  submittedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  reviewedByUserId VARCHAR(191) NULL,
  reviewedByName VARCHAR(191) NULL,
  reviewedAt DATETIME(3) NULL,
  rejectionReason TEXT NULL,
  adminNotes TEXT NULL,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_prof_rev_org (organizationType, organizationId, revisionNumber),
  INDEX idx_prof_rev_status (status, submittedAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
