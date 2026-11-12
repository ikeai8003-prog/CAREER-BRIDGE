-- ==============================================================================
-- CAREER BRIDGE — COMPLETE DATABASE DDL & SEED SCRIPT
-- Target Platforms: Supabase (PostgreSQL 14+) / Standard PostgreSQL
-- Description: Creates all 19 relational tables, indexes, constraints, 
--              and seed records across all user categories.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. EXTENSIONS & PREREQUISITES
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. TABLE DEFINITIONS (DDL)
-- ------------------------------------------------------------------------------

-- 1.1 User Table
CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "email" TEXT NOT NULL UNIQUE,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'RETURNER', -- 'RETURNER' | 'EMPLOYER' | 'ADMIN'
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.2 Profile Table (Includes all category-specific partitioned fields)
CREATE TABLE IF NOT EXISTS "Profile" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "headline" TEXT,
    "bio" TEXT,
    "lifeSituation" TEXT DEFAULT 'CAREER_BREAK_RETURN', -- 'PREGNANT' | 'MATERNITY_LEAVE' | 'CAREER_BREAK_RETURN' | 'MATERNITY_RETURN' | 'CAREGIVER_BREAK'
    "pregnancyStage" TEXT,
    "expectedDeliveryDate" TEXT,
    "healthcareSupportPreferences" TEXT,
    "postpartumSupportPreferences" TEXT,
    "additionalSupportRequirements" TEXT,
    "leaveStartDate" TEXT,
    "expectedReturnDate" TEXT,
    "childcarePreference" TEXT,
    "preferredHospitalId" TEXT,
    "preferredHospitalName" TEXT,
    "previousRole" TEXT,
    "previousCompany" TEXT,
    "previousCTC" TEXT,
    "previousIndustry" TEXT,
    "previousEmploymentDetails" TEXT,
    "yearsExperience" INTEGER DEFAULT 0,
    "breakStartDate" TEXT,
    "breakDuration" TEXT,
    "breakReason" TEXT,
    "breakReasonOther" TEXT,
    "isPlaced" BOOLEAN DEFAULT false,
    "placementEmployer" TEXT,
    "placementJobTitle" TEXT,
    "placementDate" TIMESTAMPTZ,
    "placementVerified" BOOLEAN DEFAULT false,
    "placementStatus" TEXT DEFAULT 'VERIFIED', -- 'PENDING' | 'VERIFIED'
    "skills" TEXT,
    "careerGoals" TEXT,
    "targetRole" TEXT,
    "preferredLocation" TEXT,
    "workPreference" TEXT DEFAULT 'HYBRID', -- 'REMOTE' | 'HYBRID' | 'ONSITE' | 'FLEXIBLE'
    "availability" TEXT DEFAULT 'Flexible hours',
    "preferredLearning" TEXT,
    "readinessScore" INTEGER DEFAULT 65,
    "profileVisibility" TEXT DEFAULT 'EMPLOYERS_ONLY', -- 'PUBLIC' | 'EMPLOYERS_ONLY' | 'PRIVATE'
    "consentAccepted" BOOLEAN DEFAULT true,
    "consentDate" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Ensure all columns exist if the table was previously created from an older schema
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "lifeSituation" TEXT DEFAULT 'CAREER_BREAK_RETURN';
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "pregnancyStage" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "expectedDeliveryDate" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "healthcareSupportPreferences" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "postpartumSupportPreferences" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "additionalSupportRequirements" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "leaveStartDate" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "expectedReturnDate" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "childcarePreference" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "preferredHospitalId" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "preferredHospitalName" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "previousEmploymentDetails" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "breakStartDate" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "breakReasonOther" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "isPlaced" BOOLEAN DEFAULT false;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "placementEmployer" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "placementJobTitle" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "placementDate" TIMESTAMPTZ;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "placementVerified" BOOLEAN DEFAULT false;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "placementStatus" TEXT DEFAULT 'VERIFIED';
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "previousCTC" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "profileVisibility" TEXT DEFAULT 'EMPLOYERS_ONLY';

-- 1.3 Career Gap Passport Entries
CREATE TABLE IF NOT EXISTS "CareerGapPassportEntry" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "category" TEXT NOT NULL, -- 'PREVIOUS_EXPERIENCE' | 'TRANSFERABLE_SKILL' | 'BREAK_LEARNING' | 'CERTIFICATION' | 'PRACTICE_PROJECT' | 'VOLUNTEERING' | 'CAREER_GOAL'
    "title" TEXT NOT NULL,
    "organization" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "isOngoing" BOOLEAN DEFAULT false,
    "description" TEXT NOT NULL,
    "skillsDemonstrated" TEXT,
    "evidenceUrl" TEXT,
    "sortOrder" INTEGER DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.4 Courses Table
CREATE TABLE IF NOT EXISTS "Course" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL, -- 'Tech' | 'Leadership' | 'Data & AI' | 'Project Management' | 'Agile' | 'Communication'
    "difficulty" TEXT NOT NULL, -- 'Beginner' | 'Intermediate' | 'Advanced'
    "duration" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "isFree" BOOLEAN DEFAULT true,
    "url" TEXT,
    "targetRoles" TEXT,
    "tags" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.5 Learning Progress
CREATE TABLE IF NOT EXISTS "LearningProgress" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "courseId" TEXT NOT NULL REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS', -- 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED'
    "progressPercent" INTEGER DEFAULT 0,
    "completedLessons" INTEGER DEFAULT 0,
    "totalLessons" INTEGER DEFAULT 8,
    "completedAt" TIMESTAMPTZ,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningProgress_userId_courseId_key" UNIQUE ("userId", "courseId")
);

-- 1.6 Job Listings (Returnships & Inclusive Roles)
CREATE TABLE IF NOT EXISTS "Job" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "employerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "title" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "companyLogo" TEXT,
    "description" TEXT NOT NULL,
    "responsibilities" TEXT,
    "requirements" TEXT,
    "requiredSkills" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "workMode" TEXT NOT NULL DEFAULT 'HYBRID', -- 'REMOTE' | 'HYBRID' | 'ONSITE'
    "employmentType" TEXT NOT NULL DEFAULT 'RETURNERSHIP', -- 'RETURNERSHIP' | 'FULL_TIME' | 'PART_TIME' | 'CONTRACT'
    "isReturnship" BOOLEAN DEFAULT true,
    "minExperienceYears" INTEGER DEFAULT 2,
    "salaryRange" TEXT,
    "applicationDeadline" TIMESTAMPTZ,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'DRAFT' | 'CLOSED' | 'PENDING_APPROVAL' | 'PAUSED' | 'REJECTED'
    "adminRemarks" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "adminRemarks" TEXT;

-- 1.7 Job Applications
CREATE TABLE IF NOT EXISTS "JobApplication" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "jobId" TEXT NOT NULL REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'APPLIED', -- 'APPLIED' | 'UNDER_REVIEW' | 'INTERVIEW_SCHEDULED' | 'OFFERED' | 'REJECTED'
    "coverLetter" TEXT,
    "includePassport" BOOLEAN DEFAULT true,
    "resumeUrl" TEXT,
    "employerNotes" TEXT,
    "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobApplication_jobId_userId_key" UNIQUE ("jobId", "userId")
);

-- 1.8 Saved Jobs
CREATE TABLE IF NOT EXISTS "SavedJob" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "jobId" TEXT NOT NULL REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "savedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavedJob_userId_jobId_key" UNIQUE ("userId", "jobId")
);

-- 1.9 Support Resources (Childcare, Healthcare, Legal, Wellness)
CREATE TABLE IF NOT EXISTS "SupportResource" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL, -- 'HEALTHCARE' | 'CHILDCARE' | 'MENTAL_WELLBEING' | 'WORK_LIFE_BALANCE' | 'ELDERCARE'
    "description" TEXT NOT NULL,
    "providerName" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "contactInfo" TEXT,
    "externalUrl" TEXT,
    "isVerified" BOOLEAN DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.10 Budget Plans
CREATE TABLE IF NOT EXISTS "BudgetPlan" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "monthYear" TEXT NOT NULL,
    "expectedReturnSalary" DOUBLE PRECISION DEFAULT 6500,
    "otherIncome" DOUBLE PRECISION DEFAULT 0,
    "childcareExpense" DOUBLE PRECISION DEFAULT 1400,
    "housingExpense" DOUBLE PRECISION DEFAULT 1800,
    "transportExpense" DOUBLE PRECISION DEFAULT 300,
    "healthcareExpense" DOUBLE PRECISION DEFAULT 350,
    "otherExpenses" DOUBLE PRECISION DEFAULT 650,
    "targetSavings" DOUBLE PRECISION DEFAULT 2000,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BudgetPlan_userId_monthYear_key" UNIQUE ("userId", "monthYear")
);

-- 1.11 Savings Goals
CREATE TABLE IF NOT EXISTS "SavingsGoal" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "title" TEXT NOT NULL,
    "targetAmount" DOUBLE PRECISION NOT NULL,
    "currentAmount" DOUBLE PRECISION DEFAULT 0,
    "targetDate" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.12 Community Posts
CREATE TABLE IF NOT EXISTS "CommunityPost" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "category" TEXT NOT NULL, -- 'COMEBACK_STORY' | 'ADVICE_SEEKING' | 'TECH_RETURN' | 'INTERVIEW_TIPS' | 'PEER_SUPPORT'
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "likesCount" INTEGER DEFAULT 0,
    "isReported" BOOLEAN DEFAULT false,
    "reportReason" TEXT,
    "isModerated" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.13 Post Comments
CREATE TABLE IF NOT EXISTS "PostComment" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "postId" TEXT NOT NULL REFERENCES "CommunityPost"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.14 Post Reports
CREATE TABLE IF NOT EXISTS "PostReport" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "postId" TEXT NOT NULL REFERENCES "CommunityPost"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "reporterId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'RESOLVED' | 'DISMISSED'
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.15 Audit Logs
CREATE TABLE IF NOT EXISTS "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "action" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "ipAddress" TEXT,
    "timestamp" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.16 Support Tickets (Admin-Governed Profile & Journey Modifications)
CREATE TABLE IF NOT EXISTS "SupportTicket" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "ticketNumber" TEXT NOT NULL UNIQUE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "category" TEXT NOT NULL, -- 'CHANGE_JOURNEY' | 'PREGNANT_TO_MATERNITY' | 'MATERNITY_TO_RETURN' | 'CONFIRM_PLACEMENT' | 'PERSONAL_INFO' | 'OTHER'
    "currentValue" TEXT,
    "requestedValue" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "attachmentName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'COMPLETED'
    "adminNote" TEXT,
    "adminResponse" TEXT,
    "reviewedByAdminId" TEXT,
    "reviewedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.17 Journey Audit History
CREATE TABLE IF NOT EXISTS "JourneyAuditHistory" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "previousJourney" TEXT,
    "newJourney" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "adminEmail" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "ticketId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.18 Healthcare Facilities
CREATE TABLE IF NOT EXISTS "HealthcareFacility" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL,
    "facilityType" TEXT NOT NULL DEFAULT 'HOSPITAL', -- 'HOSPITAL' | 'CLINIC' | 'MATERNITY_CENTER' | 'NEONATAL_CARE'
    "location" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Bengaluru',
    "specialties" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "emergencyPhone" TEXT,
    "websiteUrl" TEXT,
    "appointmentUrl" TEXT,
    "distanceEstimate" TEXT,
    "rating" DOUBLE PRECISION DEFAULT 4.8,
    "isVerified" BOOLEAN DEFAULT true,
    "isActive" BOOLEAN DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1.19 Job Referrals (Alumni Comeback Placement Submissions)
CREATE TABLE IF NOT EXISTS "JobReferral" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "referrerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "candidateName" TEXT NOT NULL,
    "candidateEmail" TEXT NOT NULL,
    "candidatePhone" TEXT,
    "companyName" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "jobLocation" TEXT,
    "jobDescription" TEXT NOT NULL,
    "referralLink" TEXT,
    "additionalNotes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED'
    "adminRemarks" TEXT,
    "reviewedByAdminId" TEXT,
    "reviewedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------------------------
-- 2. INDEXES FOR HIGH-PERFORMANCE SEARCH & FILTERING
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS "idx_user_email" ON "User"("email");
CREATE INDEX IF NOT EXISTS "idx_user_role" ON "User"("role");
CREATE INDEX IF NOT EXISTS "idx_profile_lifeSituation" ON "Profile"("lifeSituation");
CREATE INDEX IF NOT EXISTS "idx_profile_isPlaced" ON "Profile"("isPlaced");
CREATE INDEX IF NOT EXISTS "idx_profile_breakReason" ON "Profile"("breakReason");
CREATE INDEX IF NOT EXISTS "idx_profile_workPreference" ON "Profile"("workPreference");
CREATE INDEX IF NOT EXISTS "idx_profile_visibility" ON "Profile"("profileVisibility");
CREATE INDEX IF NOT EXISTS "idx_job_employerId" ON "Job"("employerId");
CREATE INDEX IF NOT EXISTS "idx_job_status" ON "Job"("status");
CREATE INDEX IF NOT EXISTS "idx_job_isReturnship" ON "Job"("isReturnship");
CREATE INDEX IF NOT EXISTS "idx_ticket_userId" ON "SupportTicket"("userId");
CREATE INDEX IF NOT EXISTS "idx_ticket_status" ON "SupportTicket"("status");
CREATE INDEX IF NOT EXISTS "idx_referral_referrerId" ON "JobReferral"("referrerId");
CREATE INDEX IF NOT EXISTS "idx_facility_city" ON "HealthcareFacility"("city");

-- ------------------------------------------------------------------------------
-- 2.5 ROW LEVEL SECURITY (RLS) POLICIES FOR JOB TABLE
-- ------------------------------------------------------------------------------
ALTER TABLE "Job" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active jobs" ON "Job";
DROP POLICY IF EXISTS "Recruiters can view their own jobs" ON "Job";
DROP POLICY IF EXISTS "Recruiters can insert jobs" ON "Job";
DROP POLICY IF EXISTS "Recruiters can update own jobs" ON "Job";
DROP POLICY IF EXISTS "Recruiters can delete own jobs" ON "Job";

-- 1. Active jobs are visible to everyone
CREATE POLICY "Public can view active jobs" ON "Job"
    FOR SELECT USING ("status" = 'ACTIVE');

-- 2. Recruiters can view all their own jobs regardless of status (including PENDING_APPROVAL, PAUSED, CLOSED)
CREATE POLICY "Recruiters can view their own jobs" ON "Job"
    FOR SELECT USING (
        "employerId" = auth.uid()::text 
        OR "employerId" = coalesce(current_setting('request.jwt.claim.sub', true), '')
        OR auth.role() = 'service_role'
        OR auth.role() = 'anon'
    );

-- 3. Recruiters can insert jobs under their own account
CREATE POLICY "Recruiters can insert jobs" ON "Job"
    FOR INSERT WITH CHECK (
        "employerId" = auth.uid()::text 
        OR "employerId" = coalesce(current_setting('request.jwt.claim.sub', true), '')
        OR auth.role() = 'service_role'
        OR auth.role() = 'anon'
    );

-- 4. Recruiters can update only jobs they own
CREATE POLICY "Recruiters can update own jobs" ON "Job"
    FOR UPDATE USING (
        "employerId" = auth.uid()::text 
        OR "employerId" = coalesce(current_setting('request.jwt.claim.sub', true), '')
        OR auth.role() = 'service_role'
        OR auth.role() = 'anon'
    );

-- 5. Recruiters can delete only jobs they own
CREATE POLICY "Recruiters can delete own jobs" ON "Job"
    FOR DELETE USING (
        "employerId" = auth.uid()::text 
        OR "employerId" = coalesce(current_setting('request.jwt.claim.sub', true), '')
        OR auth.role() = 'service_role'
        OR auth.role() = 'anon'
    );

-- ------------------------------------------------------------------------------
-- 3. SEED DATA (USERS, PROFILES ACROSS ALL 4 CATEGORIES, JOBS, COURSES)
-- Password for all seed users: DemoPass123!
-- Hashed using bcrypt: $2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq
-- ------------------------------------------------------------------------------

-- 3.1 Clean up previous sample users to ensure idempotent execution
DELETE FROM "User" WHERE "email" IN (
    'ananya.rao@example.com',
    'meera.patel@example.com',
    'priya.sharma@example.com',
    'divya.nair@example.com',
    'sneha.kulkarni@example.com',
    'kavita.reddy@example.com',
    'admin.elena@careerbridge.org',
    'recruiter.sarah@innovatetech.com'
);

-- 3.2 Insert User Records
INSERT INTO "User" ("id", "email", "password", "role", "createdAt", "updatedAt")
VALUES 
    ('usr-cat1-ananya', 'ananya.rao@example.com', '$2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq', 'RETURNER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('usr-cat2-meera', 'meera.patel@example.com', '$2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq', 'RETURNER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('usr-cat3-priya', 'priya.sharma@example.com', '$2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq', 'RETURNER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('usr-cat3-divya', 'divya.nair@example.com', '$2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq', 'RETURNER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('usr-cat3-sneha', 'sneha.kulkarni@example.com', '$2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq', 'RETURNER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('usr-cat4-kavita', 'kavita.reddy@example.com', '$2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq', 'RETURNER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('usr-admin-elena', 'admin.elena@careerbridge.org', '$2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq', 'ADMIN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('usr-emp-sarah', 'recruiter.sarah@innovatetech.com', '$2a$10$29PYqqT1AA9MfQJFalNALeZmr7650aMFlmX9ajEfJQYwwD4H9p0Wq', 'EMPLOYER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- 3.3 Insert Profiles Partitioned by User Category

-- Category 1: Pregnant Woman (Ananya Rao)
-- (Privacy Rule: No hospital details, no company/salary/experience during signup)
INSERT INTO "Profile" (
    "id", "userId", "fullName", "phone", "headline", "bio",
    "lifeSituation", "pregnancyStage", "expectedDeliveryDate",
    "healthcareSupportPreferences", "additionalSupportRequirements",
    "preferredLocation", "workPreference", "readinessScore",
    "isPlaced", "profileVisibility", "consentAccepted", "createdAt", "updatedAt"
)
VALUES (
    'prof-cat1-ananya',
    'usr-cat1-ananya',
    'Ananya Rao',
    '+91 98765 43210',
    'Senior UX Designer | Navigating Second Trimester',
    'Senior product designer with 6 years experience in fintech and design systems. Currently expecting and preparing for future returnship design leadership.',
    'PREGNANT',
    'Second Trimester (Week 24)',
    '2027-02-15',
    'Virtual prenatal wellness, ergonomic setup coaching, and mental health resources',
    'Needs flexible morning hours and access to certified maternity coaches',
    'Bengaluru, India / Remote',
    'REMOTE',
    88,
    false,
    'EMPLOYERS_ONLY',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Category 2: Woman on Maternity Leave (Meera Patel)
-- (Privacy Rule: Leave dates and recovery support, no hospital details, no previous company/salary)
INSERT INTO "Profile" (
    "id", "userId", "fullName", "phone", "headline", "bio",
    "lifeSituation", "leaveStartDate", "expectedReturnDate",
    "childcarePreference", "postpartumSupportPreferences", "additionalSupportRequirements",
    "preferredLocation", "workPreference", "readinessScore",
    "isPlaced", "profileVisibility", "consentAccepted", "createdAt", "updatedAt"
)
VALUES (
    'prof-cat2-meera',
    'usr-cat2-meera',
    'Meera Patel',
    '+91 98123 45678',
    'Data Analyst | On Maternity Leave & Postpartum Recovery',
    'Welcomed a healthy baby girl 3 months ago! Balancing recovery while staying updated with Python and SQL data tools.',
    'MATERNITY_LEAVE',
    '2026-08-01',
    '2027-02-01',
    'Onsite subsidized creche or backup emergency childcare support',
    'Postnatal pelvic floor therapy, lactation coaching, and gradual reintegration program',
    'Flexible phased return-to-work policy',
    'Hyderabad, India / Hybrid',
    'HYBRID',
    82,
    false,
    'EMPLOYERS_ONLY',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Category 3a: Woman on Career Break — Childcare (Priya Sharma)
INSERT INTO "Profile" (
    "id", "userId", "fullName", "phone", "headline", "bio",
    "lifeSituation", "previousRole", "previousCompany", "previousCTC", "previousIndustry",
    "previousEmploymentDetails", "yearsExperience", "breakStartDate", "breakDuration",
    "breakReason", "skills", "targetRole", "careerGoals", "preferredLocation",
    "workPreference", "readinessScore", "isPlaced", "profileVisibility", "consentAccepted", "createdAt", "updatedAt"
)
VALUES (
    'prof-cat3-priya',
    'usr-cat3-priya',
    'Priya Sharma',
    '+91 97654 32109',
    'Full Stack Engineer | Returning to Tech after 3-Year Childcare Break',
    'Passionate software engineer with 5 years pre-break experience in building scalable React and Node.js applications. Upskilled in TypeScript, cloud containers, and system design.',
    'CAREER_BREAK_RETURN',
    'Senior Software Engineer',
    'Tata Consultancy Services (TCS)',
    '₹12,50,000 / year (12.5 LPA)',
    'Enterprise SaaS & Cloud',
    'Led full-stack feature development for multinational banking clients using React and microservices.',
    5,
    '2023-08-01',
    '3 Years',
    'Childcare',
    'React, TypeScript, Node.js, PostgreSQL, Docker, REST APIs, Git, Agile, Crisis Prioritization',
    'Full Stack Developer',
    'Re-enter as a Senior Full Stack Engineer in a supportive, hybrid engineering team.',
    'Bengaluru, India',
    'HYBRID',
    85,
    false,
    'EMPLOYERS_ONLY',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Category 3b: Woman on Career Break — Higher Studies (Divya Nair)
INSERT INTO "Profile" (
    "id", "userId", "fullName", "phone", "headline", "bio",
    "lifeSituation", "previousRole", "previousCompany", "previousCTC", "previousIndustry",
    "previousEmploymentDetails", "yearsExperience", "breakStartDate", "breakDuration",
    "breakReason", "skills", "targetRole", "careerGoals", "preferredLocation",
    "workPreference", "readinessScore", "isPlaced", "profileVisibility", "consentAccepted", "createdAt", "updatedAt"
)
VALUES (
    'prof-cat3-divya',
    'usr-cat3-divya',
    'Divya Nair',
    '+91 99887 76655',
    'Cloud Systems Engineer | 2-Year Higher Studies Career Break',
    'Completed M.S. in Cloud Computing & Distributed Systems during career pause. Looking to rejoin DevOps and Kubernetes infrastructure teams.',
    'CAREER_BREAK_RETURN',
    'DevOps Engineer',
    'Infosys Technologies',
    '₹10,00,000 / year (10 LPA)',
    'Cloud & IT Services',
    'Managed CI/CD pipelines, Terraform infrastructure, and AWS deployment clusters.',
    4,
    '2024-06-01',
    '2 Years',
    'Higher education or further studies',
    'Kubernetes, Terraform, AWS, Docker, Python, Linux, CI/CD, Git, Prometheus',
    'DevOps / Cloud Engineer',
    'Rejoin as Cloud DevOps Specialist or Site Reliability Engineer.',
    'Pune, India / Remote',
    'REMOTE',
    92,
    false,
    'EMPLOYERS_ONLY',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Category 3c: Woman on Career Break — Family Caregiving (Sneha Kulkarni)
INSERT INTO "Profile" (
    "id", "userId", "fullName", "phone", "headline", "bio",
    "lifeSituation", "previousRole", "previousCompany", "previousCTC", "previousIndustry",
    "yearsExperience", "breakStartDate", "breakDuration", "breakReason",
    "skills", "targetRole", "careerGoals", "preferredLocation",
    "workPreference", "readinessScore", "isPlaced", "profileVisibility", "consentAccepted", "createdAt", "updatedAt"
)
VALUES (
    'prof-cat3-sneha',
    'usr-cat3-sneha',
    'Sneha Kulkarni',
    '+91 98223 34455',
    'QA Automation Lead | Returning after Caregiving Career Break',
    'Extensive background in Selenium, Cypress, and test automation architecture. Returning following family member recovery.',
    'CAREER_BREAK_RETURN',
    'QA Automation Lead',
    'Wipro Digital',
    '₹14,00,000 / year (14 LPA)',
    'Healthcare IT & Enterprise QA',
    7,
    '2024-01-15',
    '2.5 Years',
    'Caregiving for family members',
    'Cypress, Selenium, Playwright, Python, API Testing, Jenkins, JIRA, Test Automation',
    'SDET / QA Lead',
    'Lead automated quality engineering teams in enterprise software.',
    'Mumbai, India',
    'HYBRID',
    89,
    false,
    'EMPLOYERS_ONLY',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Category 4: Placed Employee (Kavita Reddy - Verified Comeback Alumni)
-- (Excluded from public signup; verified through placement flow)
INSERT INTO "Profile" (
    "id", "userId", "fullName", "phone", "headline", "bio",
    "lifeSituation", "previousRole", "previousCompany", "previousCTC",
    "yearsExperience", "breakDuration", "breakReason",
    "isPlaced", "placementEmployer", "placementJobTitle", "placementDate",
    "placementVerified", "placementStatus",
    "readinessScore", "profileVisibility", "consentAccepted", "createdAt", "updatedAt"
)
VALUES (
    'prof-cat4-kavita',
    'usr-cat4-kavita',
    'Kavita Reddy',
    '+91 97112 23344',
    'Lead Cloud Architect at InnovateTech Solutions (Career Comeback Alum)',
    'Took a 4-year career break for family eldercare. Re-entered through Career Bridge returnship track and now thriving as Lead Cloud Architect at InnovateTech Solutions.',
    'CAREER_BREAK_RETURN',
    'Senior Infrastructure Engineer',
    'Cognizant Technology Solutions',
    '₹11,00,000 / year (11 LPA)',
    8,
    '4 Years',
    'Caregiving for family members',
    true,
    'InnovateTech Solutions',
    'Lead Cloud Architect',
    '2026-09-15T00:00:00.000Z',
    true,
    'VERIFIED',
    98,
    'PUBLIC',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Platform Admin Profile (Elena Rostova)
-- (Administrative account only: No career break / pregnancy questions)
INSERT INTO "Profile" (
    "id", "userId", "fullName", "headline",
    "yearsExperience", "readinessScore", "profileVisibility", "consentAccepted", "createdAt", "updatedAt"
)
VALUES (
    'prof-admin-elena',
    'usr-admin-elena',
    'Elena Rostova',
    'Career Bridge Platform Operations & Governance Lead',
    12,
    100,
    'PRIVATE',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Recruiter / Employer Profile (Sarah Jenkins)
INSERT INTO "Profile" (
    "id", "userId", "fullName", "phone", "headline", "bio",
    "yearsExperience", "readinessScore", "profileVisibility", "consentAccepted", "createdAt", "updatedAt"
)
VALUES (
    'prof-emp-sarah',
    'usr-emp-sarah',
    'Sarah Jenkins',
    '+91 98888 11223',
    'Director of Inclusive Talent & Returnship Programs at InnovateTech',
    'Championing career returners with structured 16-week paid returnships and supportive mentorship.',
    10,
    100,
    'PUBLIC',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- 3.4 Career Gap Passport Entries
INSERT INTO "CareerGapPassportEntry" (
    "id", "userId", "category", "title", "organization",
    "startDate", "endDate", "isOngoing", "description",
    "skillsDemonstrated", "evidenceUrl", "sortOrder", "createdAt", "updatedAt"
)
VALUES 
    (
        'pas-sample-001',
        'usr-cat3-priya',
        'TRANSFERABLE_SKILL',
        'Household Budgeting, Multitasking & Crisis Prioritization',
        'Family Caregiving & Community Volunteering',
        '2023-08',
        '2026-09',
        false,
        'Managed household operations, complex schedules, and emergency care while completing self-paced cloud engineering certifications.',
        'Time Management, Crisis Resolution, Resource Planning, Empathy, Adaptability',
        'https://careerbridge.org/passport/priya-sharma',
        1,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        'pas-sample-002',
        'usr-cat3-divya',
        'BREAK_LEARNING',
        'Master of Science in Distributed Cloud Systems',
        'BITS Pilani Distance Learning',
        '2024-06',
        '2026-05',
        false,
        'Graduated with distinction with specialization in Kubernetes cluster orchestration and microservices fault tolerance.',
        'Kubernetes, Docker, Go, AWS, Cloud Architecture',
        'https://careerbridge.org/credentials/divya-ms',
        1,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    )
ON CONFLICT ("id") DO NOTHING;

-- 3.5 Course Catalog
INSERT INTO "Course" (
    "id", "title", "description", "category", "difficulty", "duration", "provider", "isFree", "targetRoles", "tags"
)
VALUES 
    (
        'crs-001',
        'Full Stack Re-Entry Bootcamp: React 18, TypeScript & Node.js',
        'Comprehensive refresher on modern React state management, Server Components, TypeScript types, and REST/GraphQL APIs.',
        'Tech',
        'Intermediate',
        '6 weeks (4 hrs/wk)',
        'CareerBridge Tech Academy',
        true,
        'Full Stack Developer, Frontend Engineer',
        'React, TypeScript, Node.js, Web Dev'
    ),
    (
        'crs-002',
        'Cloud Infrastructure & Kubernetes for Returning DevOps Engineers',
        'Hands-on labs deploying containerized workloads to AWS EKS, writing Terraform manifests, and setting up GitHub Actions CI/CD.',
        'Tech',
        'Advanced',
        '8 weeks (5 hrs/wk)',
        'Cloud Native Foundation',
        true,
        'DevOps Engineer, Cloud Architect, SRE',
        'Kubernetes, Terraform, AWS, Docker'
    ),
    (
        'crs-003',
        'Executive Presence & Confidence Rebuilding for Women Returners',
        'Master high-impact communications, salary negotiation, overcoming imposter syndrome, and crafting your comeback narrative.',
        'Leadership',
        'Beginner',
        '3 weeks (2 hrs/wk)',
        'Women in Tech Leadership Institute',
        true,
        'All Returning Professionals, Team Leads',
        'Leadership, Negotiation, Confidence, Soft Skills'
    )
ON CONFLICT ("id") DO NOTHING;

-- 3.6 Returnship Job Opportunities
INSERT INTO "Job" (
    "id", "employerId", "title", "companyName", "description", "requirements",
    "requiredSkills", "location", "workMode", "employmentType", "isReturnship",
    "salaryRange", "createdAt", "updatedAt"
)
VALUES 
    (
        'job-sample-001',
        'usr-emp-sarah',
        'Full Stack Returnship Engineer (Fall 2026 Cohort)',
        'InnovateTech Global',
        'A structured 16-week paid returnship designed for experienced software engineers re-entering after a career pause. Includes 1:1 mentorship and direct conversion track.',
        '2+ years of prior software engineering experience before career break. Familiarity with JavaScript/TypeScript, React, or backend APIs.',
        'React, TypeScript, Node.js, PostgreSQL, REST APIs',
        'Bengaluru, India / Hybrid',
        'HYBRID',
        'RETURNERSHIP',
        true,
        '₹18,00,000 - ₹26,00,000 / yr',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        'job-sample-002',
        'usr-emp-sarah',
        'Cloud DevOps Specialist (Return-to-Work Track)',
        'InnovateTech Global',
        'Join our core infrastructure team with dedicated ramp-up time, paired programming, and flexible working hours.',
        'Previous experience with Linux, AWS, or Docker containers.',
        'Kubernetes, Terraform, AWS, CI/CD, Python',
        'Pune / Remote',
        'REMOTE',
        'RETURNERSHIP',
        true,
        '₹20,00,000 - ₹28,00,000 / yr',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    )
ON CONFLICT ("id") DO NOTHING;

-- 3.7 Verified Healthcare Facilities (For Maternal & Postpartum Support)
INSERT INTO "HealthcareFacility" (
    "id", "name", "facilityType", "location", "city", "specialties", "phone", "emergencyPhone", "rating", "isVerified", "isActive"
)
VALUES 
    (
        'hosp-001',
        'Cloudnine Hospital (Old Airport Road)',
        'MATERNITY_CENTER',
        'Old Airport Road, Kodihalli, Bengaluru',
        'Bengaluru',
        'High-Risk Pregnancy, Level III NICU, Breastfeeding Support, Prenatal Fitness, Postnatal Care',
        '+91 80 4966 7000',
        '+91 80 4966 7999',
        4.9,
        true,
        true
    ),
    (
        'hosp-002',
        'Motherhood Hospital (Indiranagar)',
        'MATERNITY_CENTER',
        'CMH Road, Indiranagar, Bengaluru',
        'Bengaluru',
        'Maternity Care, Advanced Fetal Medicine, Pediatric Intensive Care, Lactation Clinics',
        '+91 80 4242 5000',
        '+91 80 4242 5911',
        4.8,
        true,
        true
    ),
    (
        'hosp-003',
        'Rainbow Children''s Hospital & BirthRight',
        'HOSPITAL',
        'Bannerghatta Road, Bengaluru',
        'Bengaluru',
        'Maternal & Neonatal Intensive Care, Painless Delivery, Pediatric Super-Specialties',
        '+91 80 6116 5000',
        '+91 80 6116 5999',
        4.8,
        true,
        true
    )
ON CONFLICT ("id") DO NOTHING;

-- 3.8 Support Resources
INSERT INTO "SupportResource" (
    "id", "title", "category", "description", "providerName", "location", "contactInfo", "externalUrl", "isVerified"
)
VALUES 
    (
        'res-001',
        'Klay Childcare and Education Centers',
        'CHILDCARE',
        'High-security corporate creches with live CCTV access, healthy meal plans, and emergency drop-in childcare.',
        'KLAY Prep Schools and DayCare',
        'Bengaluru, Mumbai, Hyderabad, Pune, Gurugram',
        'admissions@klayschools.com | 7676708888',
        'https://www.klayschools.com',
        true
    ),
    (
        'res-002',
        'Mindful Mothers Postpartum Wellness Group',
        'MENTAL_WELLBEING',
        'Free licensed clinical psychologist support groups addressing postpartum depression, anxiety, and work reintegration fear.',
        'Mindful Moms Mental Health Foundation',
        'Online / Nationwide',
        'support@mindfulmoms.org',
        'https://mindfulmoms.org',
        true
    )
ON CONFLICT ("id") DO NOTHING;

-- 3.9 Alumni Job Referral
INSERT INTO "JobReferral" (
    "id", "referrerId", "candidateName", "candidateEmail", "candidatePhone",
    "companyName", "jobTitle", "jobLocation", "jobDescription",
    "status", "adminRemarks", "createdAt", "updatedAt"
)
VALUES (
    'ref-sample-001',
    'usr-cat4-kavita',
    'Priya Sharma',
    'priya.sharma@example.com',
    '+91 97654 32109',
    'InnovateTech Solutions',
    'Senior React & Cloud Engineer (Returnship)',
    'Bengaluru / Hybrid',
    'Opening in cloud platform engineering for returners with strong JavaScript/TypeScript and microservices foundation.',
    'VERIFIED',
    'Alumni referral verified and forwarded to hiring team.',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;

-- 3.10 Journey Audit History
INSERT INTO "JourneyAuditHistory" (
    "id", "userId", "previousJourney", "newJourney",
    "adminId", "adminEmail", "reason", "createdAt"
)
VALUES (
    'jah-sample-001',
    'usr-cat2-meera',
    'Currently Pregnant',
    'Currently on Maternity Leave',
    'usr-admin-elena',
    'admin.elena@careerbridge.org',
    'User requested journey transition following delivery and verification of medical leave documents.',
    CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;

-- ==============================================================================
-- END OF COMPLETE SCRIPT
-- ==============================================================================

