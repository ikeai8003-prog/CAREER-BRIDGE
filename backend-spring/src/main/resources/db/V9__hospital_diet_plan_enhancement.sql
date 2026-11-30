-- V9: Hospital Diet Plan Enhancement
-- Adds recommendations and effectiveDate columns to hospitaldietplan table
ALTER TABLE hospitaldietplan
    ADD COLUMN IF NOT EXISTS recommendations TEXT NULL DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS effectiveDate VARCHAR(64) NULL DEFAULT NULL;
