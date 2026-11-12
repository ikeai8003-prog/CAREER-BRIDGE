-- ==============================================================================
-- Career Bridge — Complete Supabase PostgreSQL Schema & Storage Provisioning
-- Compatible with Supabase SQL Editor and PostgreSQL 14+
-- ==============================================================================

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. CORE AUTH & PROFILES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "email" TEXT NOT NULL UNIQUE,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'RETURNER', -- 'RETURNER' | 'EMPLOYER' | 'ADMIN'
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Profile" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "headline" TEXT,
    "bio" TEXT,
    "lifeSituation" TEXT DEFAULT 'CAREER_BREAK_RETURN', -- 'PREGNANT' | 'MATERNITY_LEAVE' | 'CAREER_BREAK_RETURN'
    "pregnancyStage" TEXT,
    "expectedDeliveryDate" TEXT,
    "healthcareSupportPreferences" TEXT,
    "postpartumSupportPreferences" TEXT,
    "additionalSupportRequirements" TEXT,
    "leaveStartDate" TEXT,
    "expectedReturnDate" TEXT,
    "childcarePreference" TEXT,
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
    "placementStatus" TEXT DEFAULT 'VERIFIED',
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

-- ==============================================================================
-- 3. CAREER GAP PASSPORT
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "CareerGapPassportEntry" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "category" TEXT NOT NULL, -- 'PREVIOUS_EXPERIENCE' | 'TRANSFERABLE_SKILL' | 'BREAK_LEARNING' | 'CERTIFICATION' | 'PRACTICE_PROJECT' | 'VOLUNTEERING' | 'CAREER_GOAL'
    "title" TEXT NOT NULL,
    "organization" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "isOngoing" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT NOT NULL,
    "skillsDemonstrated" TEXT,
    "evidenceUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 4. COURSES & LEARNING PROGRESS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "Course" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "duration" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "isFree" BOOLEAN NOT NULL DEFAULT true,
    "url" TEXT,
    "targetRoles" TEXT,
    "tags" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "LearningProgress" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "courseId" TEXT NOT NULL REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "completedLessons" INTEGER NOT NULL DEFAULT 0,
    "totalLessons" INTEGER NOT NULL DEFAULT 8,
    "completedAt" TIMESTAMPTZ,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningProgress_userId_courseId_key" UNIQUE ("userId", "courseId")
);

-- ==============================================================================
-- 5. JOBS, RETURNERSHIPS & APPLICATIONS
-- ==============================================================================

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
    "workMode" TEXT NOT NULL DEFAULT 'HYBRID',
    "employmentType" TEXT NOT NULL DEFAULT 'RETURNERSHIP',
    "isReturnship" BOOLEAN NOT NULL DEFAULT true,
    "minExperienceYears" INTEGER NOT NULL DEFAULT 2,
    "salaryRange" TEXT,
    "applicationDeadline" TIMESTAMPTZ,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "JobApplication" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "jobId" TEXT NOT NULL REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'APPLIED',
    "coverLetter" TEXT,
    "includePassport" BOOLEAN NOT NULL DEFAULT true,
    "resumeUrl" TEXT,
    "employerNotes" TEXT,
    "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobApplication_jobId_userId_key" UNIQUE ("jobId", "userId")
);

CREATE TABLE IF NOT EXISTS "SavedJob" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "jobId" TEXT NOT NULL REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "savedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavedJob_userId_jobId_key" UNIQUE ("userId", "jobId")
);

-- ==============================================================================
-- 6. SUPPORT RESOURCES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "SupportResource" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "providerName" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "contactInfo" TEXT,
    "externalUrl" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 7. FINANCIAL RE-ENTRY PLANNER
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "BudgetPlan" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "monthYear" TEXT NOT NULL,
    "expectedReturnSalary" DOUBLE PRECISION NOT NULL DEFAULT 6500,
    "otherIncome" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "childcareExpense" DOUBLE PRECISION NOT NULL DEFAULT 1400,
    "housingExpense" DOUBLE PRECISION NOT NULL DEFAULT 1800,
    "transportExpense" DOUBLE PRECISION NOT NULL DEFAULT 300,
    "healthcareExpense" DOUBLE PRECISION NOT NULL DEFAULT 350,
    "otherExpenses" DOUBLE PRECISION NOT NULL DEFAULT 650,
    "targetSavings" DOUBLE PRECISION NOT NULL DEFAULT 2000,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BudgetPlan_userId_monthYear_key" UNIQUE ("userId", "monthYear")
);

CREATE TABLE IF NOT EXISTS "SavingsGoal" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "title" TEXT NOT NULL,
    "targetAmount" DOUBLE PRECISION NOT NULL,
    "currentAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "targetDate" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 8. COMMUNITY DISCUSSIONS & MODERATION
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "CommunityPost" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "likesCount" INTEGER NOT NULL DEFAULT 0,
    "isReported" BOOLEAN NOT NULL DEFAULT false,
    "reportReason" TEXT,
    "isModerated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "PostComment" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "postId" TEXT NOT NULL REFERENCES "CommunityPost"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "PostReport" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "postId" TEXT NOT NULL REFERENCES "CommunityPost"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "reporterId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "action" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "ipAddress" TEXT,
    "timestamp" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 9. MATERNAL HEALTHCARE, ACCREDITED HOSPITALS & CLINICAL SCANS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "MaternalPatient" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL UNIQUE,
    "patientName" TEXT NOT NULL,
    "isEnrolled" BOOLEAN NOT NULL DEFAULT false,
    "enrolledAt" TIMESTAMPTZ,
    "gestationalWeeks" INTEGER NOT NULL DEFAULT 0,
    "trimester" TEXT NOT NULL DEFAULT 'First Trimester',
    "expectedDueDate" TEXT,
    "bloodGroup" TEXT,
    "emergencyContact" JSONB,
    "allergies" TEXT,
    "medicalHistory" TEXT,
    "hospitalRegistration" JSONB,
    "clinicalVitals" JSONB,
    "dietPlan" JSONB,
    "medicationSchedule" JSONB,
    "adherenceScore" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "ClinicalScanReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "scanType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "gestationalWeek" INTEGER NOT NULL,
    "scanDate" TEXT NOT NULL,
    "hospitalId" TEXT,
    "hospitalName" TEXT NOT NULL,
    "department" TEXT,
    "radiologistName" TEXT NOT NULL,
    "indication" TEXT NOT NULL,
    "fetalCount" TEXT DEFAULT 'Single Active Intrauterine Pregnancy',
    "presentation" TEXT DEFAULT 'Cephalic',
    "placentaLocation" TEXT NOT NULL,
    "amnioticFluidAFI" TEXT NOT NULL,
    "biometrics" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "organSystems" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "organSystemEvaluations" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "impression" TEXT NOT NULL,
    "recommendations" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "scanStatus" TEXT NOT NULL DEFAULT 'CLEARED_NORMAL',
    "sampleImages" JSONB DEFAULT '[]'::jsonb,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "HealthNotification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "scheduledTime" TEXT,
    "medicineId" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "isActioned" BOOLEAN NOT NULL DEFAULT false,
    "actionedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 9b. GOVERNANCE, TICKETING & ALUMNI REFERRALS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "SupportTicket" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "ticketNumber" TEXT NOT NULL UNIQUE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "category" TEXT NOT NULL, -- 'CHANGE_JOURNEY' | 'CONFIRM_PLACEMENT' | 'PERSONAL_INFO' | 'OTHER'
    "currentValue" TEXT,
    "requestedValue" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "attachmentName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'
    "adminNote" TEXT,
    "adminResponse" TEXT,
    "reviewedByAdminId" TEXT,
    "reviewedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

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

-- ==============================================================================
-- 10. INDEXES FOR HIGH-PERFORMANCE SEARCH & FILTERING
-- ==============================================================================

CREATE INDEX IF NOT EXISTS "idx_user_email" ON "User"("email");
CREATE INDEX IF NOT EXISTS "idx_user_role" ON "User"("role");
CREATE INDEX IF NOT EXISTS "idx_profile_targetRole" ON "Profile"("targetRole");
CREATE INDEX IF NOT EXISTS "idx_job_status" ON "Job"("status");
CREATE INDEX IF NOT EXISTS "idx_job_isReturnship" ON "Job"("isReturnship");
CREATE INDEX IF NOT EXISTS "idx_job_employerId" ON "Job"("employerId");
CREATE INDEX IF NOT EXISTS "idx_job_app_userId" ON "JobApplication"("userId");
CREATE INDEX IF NOT EXISTS "idx_passport_userId" ON "CareerGapPassportEntry"("userId");
CREATE INDEX IF NOT EXISTS "idx_community_category" ON "CommunityPost"("category");
CREATE INDEX IF NOT EXISTS "idx_scans_patientId" ON "ClinicalScanReport"("patientId");
CREATE INDEX IF NOT EXISTS "idx_notifications_userId" ON "HealthNotification"("userId");

-- ==============================================================================
-- 11. SUPABASE STORAGE BUCKETS & RLS POLICIES
-- ==============================================================================

-- Provision maternal scans and resume documents storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('maternal-scans', 'maternal-scans', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('resumes', 'resumes', true, 10485760, ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO UPDATE SET public = true;

-- Drop prior policies if they exist to prevent duplication
DROP POLICY IF EXISTS "Public Storage Read Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Storage Upload Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Storage Update Access" ON storage.objects;

-- Create storage bucket access policies
CREATE POLICY "Public Storage Read Access" ON storage.objects
FOR SELECT USING (bucket_id IN ('maternal-scans', 'resumes'));

CREATE POLICY "Public Storage Upload Access" ON storage.objects
FOR INSERT WITH CHECK (bucket_id IN ('maternal-scans', 'resumes'));

CREATE POLICY "Public Storage Update Access" ON storage.objects
FOR UPDATE USING (bucket_id IN ('maternal-scans', 'resumes'));

-- ==============================================================================
-- 12. INITIAL DEMO SEED DATA (PRIYA, SARAH, ELENA & CORE CATALOG)
-- ==============================================================================

-- Seed Demo Users (Password: DemoPass123!)
-- Hash generated with bcrypt: $2a$10$wE9l1e4f4rE9zVd3uW.1bOLyQYxGg8vD1bK9zDq4.rN6c9xK9wW8e
INSERT INTO "User" ("id", "email", "password", "role")
VALUES 
  ('usr-returner-priya', 'priya.sharma@example.com', '$2a$10$f6655cQ7uW1q1c57eZpYueqP6qK4D.zQfE/n1z4kS0Y8q3w3g3Kce', 'RETURNER'),
  ('usr-employer-sarah', 'recruiter.sarah@innovatetech.com', '$2a$10$f6655cQ7uW1q1c57eZpYueqP6qK4D.zQfE/n1z4kS0Y8q3w3g3Kce', 'EMPLOYER'),
  ('usr-admin-elena', 'admin.elena@careerbridge.org', '$2a$10$f6655cQ7uW1q1c57eZpYueqP6qK4D.zQfE/n1z4kS0Y8q3w3g3Kce', 'ADMIN')
ON CONFLICT ("email") DO NOTHING;

-- Seed Profile for Priya Sharma
INSERT INTO "Profile" (
  "userId", "fullName", "headline", "bio", "previousRole", "previousCompany", 
  "previousCTC", "yearsExperience", "breakDuration", "breakReason", "skills", 
  "targetRole", "workPreference", "readinessScore"
)
VALUES (
  'usr-returner-priya',
  'Priya Sharma',
  'Full Stack Engineer | Returning to Tech after 3-Year Childcare Break',
  'Passionate software engineer with 5 years of pre-break experience in building scalable web applications. Completed refreshers in modern React, TypeScript, and cloud services while raising two toddlers.',
  'Senior Software Engineer',
  'Tata Consultancy Services (TCS)',
  '₹12,50,000 / year (12.5 LPA)',
  5,
  '3 Years',
  'Maternity & Early Childcare',
  'React, TypeScript, Node.js, PostgreSQL, REST APIs, Git, Agile, Crisis Prioritization',
  'Full Stack Developer',
  'HYBRID',
  82
)
ON CONFLICT ("userId") DO NOTHING;

-- Seed Profile for Sarah Jenkins
INSERT INTO "Profile" ("userId", "fullName", "headline", "yearsExperience", "readinessScore")
VALUES (
  'usr-employer-sarah',
  'Sarah Jenkins',
  'Director of Inclusive Talent & Returnship Programs at InnovateTech',
  10,
  100
)
ON CONFLICT ("userId") DO NOTHING;

-- Seed Active Returnship Job
INSERT INTO "Job" (
  "id", "employerId", "title", "companyName", "description", "requirements", 
  "requiredSkills", "location", "workMode", "employmentType", "isReturnship", "salaryRange"
)
VALUES (
  'job-ret-001',
  'usr-employer-sarah',
  'Full Stack Returnship Engineer (Fall 2026)',
  'InnovateTech Global',
  'A structured 16-week paid returnship designed for experienced software engineers who have taken a career break of 1+ years. Includes 1:1 mentorship and path to permanent placement.',
  '2+ years of prior software engineering experience before break. Familiarity with JavaScript/TypeScript and web development.',
  'React, TypeScript, Node.js, PostgreSQL, REST APIs',
  'Bengaluru, India / Hybrid',
  'HYBRID',
  'RETURNERSHIP',
  true,
  '₹18,00,000 - ₹26,00,000 / yr pro-rated'
)
ON CONFLICT ("id") DO NOTHING;

-- Seed Verified Support Resources
INSERT INTO "SupportResource" ("id", "title", "category", "description", "providerName", "location")
VALUES
  ('res-001', 'WISE-KIRAN Government Women in Science Returnee Fellowship', 'HEALTHCARE', 'Department of Science and Technology research fellowship for women scientists taking career breaks.', 'Government of India (DST)', 'Nationwide'),
  ('res-002', 'Subsidized Daycare & Creche Network for Corporate Returnees', 'CHILDCARE', 'Accredited high-quality childcare network with emergency backup nanny services and CCTV app access.', 'CareNest Daycare Alliance', 'Bengaluru, Mumbai, Delhi-NCR')
ON CONFLICT ("id") DO NOTHING;
