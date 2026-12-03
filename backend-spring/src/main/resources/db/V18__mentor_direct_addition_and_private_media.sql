-- Mentorship & Community Delta Update: Direct Mentor Addition, Mentor Profile Enhancements & Private Mentorship Attachments

ALTER TABLE `mentor_profiles`
    ADD COLUMN `companyName` VARCHAR(191) NULL,
    ADD COLUMN `languages` VARCHAR(255) NULL,
    ADD COLUMN `addedMethod` VARCHAR(32) NOT NULL DEFAULT 'APPLICATION',
    ADD COLUMN `addedByAdminId` VARCHAR(191) NULL,
    ADD COLUMN `isActive` TINYINT(1) NOT NULL DEFAULT 1,
    ADD COLUMN `resumeDocumentKey` VARCHAR(255) NULL,
    ADD COLUMN `resumeFilename` VARCHAR(255) NULL;

ALTER TABLE `mentorship_messages`
    ADD COLUMN `attachmentKey` VARCHAR(255) NULL,
    ADD COLUMN `attachmentFilename` VARCHAR(255) NULL,
    ADD COLUMN `attachmentMimeType` VARCHAR(128) NULL,
    ADD COLUMN `attachmentSize` BIGINT NULL;
