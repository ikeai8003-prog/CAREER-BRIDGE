# Career Bridge — Complete System Architecture & Platform Documentation

> **Tagline:** One Identity. One Timeline. One Connected Ecosystem.  
> **Mission:** From Career Break to Career Comeback — An AI-powered integrated return-to-work ecosystem empowering women re-entering the workforce after maternity, caregiving, health, or personal pauses.

---

## 1. Executive Summary & Vision

### 1.1 The Challenge
Modern hiring pipelines treat career breaks as resume voids, risks, or liabilities. When women pause work for maternity, child-rearing, eldercare, or health recovery, they face:
- **Resume Bias & Applicant Tracking System (ATS) Penalties:** Automated filtering discards resumes with multi-year gaps.
- **Skill Confidence Erosion:** Rapid changes in software, tooling, and workflows create hesitation regarding workplace readiness.
- **Financial Uncertainty:** Unclear financial calculus where gross return salary is swallowed by private infant/toddler daycare and commuting costs.
- **Fragmented Healthcare & Family Care Systems:** Mothers lack a consolidated platform connecting maternity healthcare, lactation rights, pediatric networks, and legal return protections.
- **Absence of Staged Re-entry:** The binary transition ("all-in" or "stay home") ignores flexible ramp-ups, returnships, and mentoring.

### 1.2 The Career Bridge Solution
**Career Bridge** re-architects the return-to-work journey. Instead of apologizing for a career pause, the platform transforms it into verifiable evidence of adaptability, crisis management, resilience, and lifelong learning through:
1. **Career Gap Passport™:** A strengths-first portfolio articulating transferable caregiving skills, practice projects, break learning, and prior professional achievements.
2. **AI Career Comeback Coach:** Multi-model AI (Google Gemini, OpenAI, and deterministic local fallback) providing 30-60-90 day roadmaps, skill gap benchmarking, and 45-second interview gap scripts.
3. **Inclusive Returnships & Jobs Marketplace:** Returnships with structured mentorship cohorts, paid ramp-ups, childcare stipends, and flexible core hours.
4. **Maternal Health & Pediatric Portal:** Live hospital directory, delivery packages, clinical scan storage, medication alarms, and diet/hydration tracking.
5. **Government Schemes & Welfare Portal:** Automated eligibility wizard across national and state women-empowerment programs.
6. **Return Financial Calculator:** Gross-to-net projection factoring in taxes, infant care, and transition reserve funds.
7. **Dynamic Life Journeys & Support Ticket Engine:** Multi-stage lifecycle (`PREGNANT` → `MATERNITY_LEAVE` → `MATERNITY_RETURN` → `CAREER_BREAK_RETURN` → `PLACED`) with strict administrative verification and audit trails.
8. **Recruiter & Admin Governance:** Robust dual-portal system for recruiters to evaluate passports and admins to moderate jobs, verify recruiters, and track ecosystem metrics.

---

## 2. Technology Stack & System Architecture

### 2.1 Architecture Diagram
```
                     ┌─────────────────────────────────────────────────────────────┐
                     │                      CLIENT LAYER                           │
                     │  React 18 + TypeScript + Vite 5 + Tailwind CSS + Recharts   │
                     │  Cross-Platform: Web App & Capacitor 8 Android Native Build │
                     └──────────────────────────────┬──────────────────────────────┘
                                                    │
                                     HTTP / REST API & JWT Auth
                                                    │
                     ┌──────────────────────────────▼──────────────────────────────┐
                     │                   BACKEND APPLICATION LAYER                 │
                     │  Node.js + Express + TypeScript (ES2022 / NodeNext)         │
                     │  Zod Validation • Bcryptjs • Role-Based Access Guards       │
                     └──────┬───────────────────────┬───────────────────────┬──────┘
                            │                       │                       │
                            ▼                       ▼                       ▼
            ┌────────────────────────┐  ┌───────────────────────┐  ┌───────────────────────┐
            │      PERSISTENCE       │  │       AI ENGINE       │  │    SUPABASE CLOUD     │
            │  Prisma ORM (SQLite /  │  │  Unified Provider     │  │  Storage: Scan/Resume │
            │  PostgreSQL Production)│  │  Gemini 1.5 Flash     │  │  Realtime Channels    │
            │  Local `dev.db`        │  │  OpenAI GPT-4o-Mini   │  │  Learning Sync        │
            │  18 Relational Models  │  │  Deterministic Engine │  │  Cloud Auth & REST    │
            └────────────────────────┘  └───────────────────────┘  └───────────────────────┘
```

### 2.2 Frontend Stack
- **Framework & Language:** React 18.3.1, TypeScript 5.6.2
- **Bundler & Tooling:** Vite 5.4.6, PostCSS, Autoprefixer
- **Styling & Design System:** Tailwind CSS 3.4.11, custom pastel palette (`#FFFCFA`, `#243B5A`, `#A84F70`, `#4F6B8A`, `#F8E8ED`), glassmorphic panels, and responsive print stylesheets for printable resumes and passports.
- **Icons & Data Visualization:** Lucide React (v0.441.0), Recharts (v2.12.7), Canvas-Confetti (v1.9.3)
- **State Management & Routing:** Custom URL sync and deep linking router (`router.ts`), React Context (`AuthContext.tsx`)
- **Native Mobile Runtime:** Capacitor 8.5.3 (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`)

### 2.3 Backend Stack
- **Runtime & Framework:** Node.js v18/v20 LTS, Express 4.21.0
- **Language & Execution:** TypeScript 5.6.2, tsx (runtime watch & execution)
- **Data Access & Schema:** Prisma ORM 5.19.1
  - Default Local: SQLite (`file:./dev.db`)
  - Enterprise/Production: PostgreSQL (`schema.postgresql.prisma`)
- **Authentication & Security:** JSON Web Tokens (`jsonwebtoken` v9.0.2), `bcryptjs` (salt rounds: 10), Zod schema validation
- **Cloud Integrations:** Supabase JS SDK (`@supabase/supabase-js` v2.118.0)
- **AI Integrations:** Google Generative AI (Gemini 1.5 Flash), OpenAI API (`gpt-4o-mini`), and domain-specific deterministic expert system

---

## 3. User Personas & Access Control (RBAC)

Career Bridge enforces strict backend-authenticated role-based access control across three primary personas, supported by a 1-click persona switcher:

| Persona | Name | Email | Role | Core Experience & Workflows |
|---|---|---|---|---|
| **Returning Professional** | Priya Sharma | `priya.sharma@example.com` | `RETURNER` | Builds Career Gap Passport, consults AI Coach, tracks maternity & pediatric health, practices interviews, applies to returnships, calculates return salary, tracks support tickets. |
| **Employer / Recruiter** | Sarah Jenkins | `recruiter.sarah@innovatetech.com` | `EMPLOYER` | Posts returnship listings with flexible terms, reviews applicant passports, manages applicant hiring pipeline, schedules video interviews, configures company profile. |
| **Platform Administrator** | Elena Rostova | `admin.elena@careerbridge.org` | `ADMIN` | Ecosystem analytics & KPIs, user management, recruiter verification, job approval/moderation, learning resource CRUD, healthcare facilities CRUD, ticket resolution, audit logs. |

### 3.1 Dynamic Life Situations
Returning women have distinct timelines. The platform personalizes navigation, dashboards, and support based on the user's `lifeSituation`:
1. `PREGNANT`: Displays pregnancy trimester counter, prenatal hospital suggestions, fetal wellness, hydration tracker, and maternity leave planner.
2. `MATERNITY_LEAVE`: Highlights postpartum recovery, infant care routines, lactation rights, and 6-month re-entry countdown.
3. `MATERNITY_RETURN`: Focuses on returnships offering nursing rooms, creche stipends, flexible core hours, and childcare transition calculators.
4. `CAREER_BREAK_RETURN`: Focuses on multi-year gap reframing, skill refresher modules, AI gap interview simulator, and verified resume exports.
5. `CAREGIVER_BREAK`: Focuses on transferable crisis management, eldercare/family resources, and remote/hybrid work opportunities.
6. `PLACED`: Unlocks the Alumni Portal, "Refer a Candidate" workflow, mentor circles, and placement celebration badge.

---

## 4. Comprehensive Feature & Module Breakdown

### 4.1 Career Gap Passport™ & Master Resume Builder
- **Strengths-First Portfolio:** Captures experience across 7 structured categories:
  - `PREVIOUS_EXPERIENCE`: Corporate history with previous company, designation, and CTC.
  - `TRANSFERABLE_SKILL`: Negotiation, crisis triage, financial budgeting, scheduling, and multi-stakeholder management honed during caregiving.
  - `BREAK_LEARNING`: Self-directed courses, technical reading, and micro-credentials.
  - `CERTIFICATION`: AWS, Google Cloud, PMP, Scrums, or Python certificates.
  - `PRACTICE_PROJECT`: Open-source or sandbox implementations (e.g. *NurseryShare*).
  - `VOLUNTEERING`: School boards, community organizing, non-profit initiatives.
  - `CAREER_GOAL`: Articulated 1-year and 3-year comeback aspirations.
- **AI Executive Summary Synthesis:** One-click generation of a positive, growth-oriented professional bio incorporating life experience.
- **Export & Print Capabilities:** Clean, printable, PDF-ready resume and passport view tailored for returnship recruiters.
- **Direct Resume Storage:** Secure file upload to Supabase Storage with verifiable document URLs.

### 4.2 AI Career Comeback Coach
- **Multi-Model Provider Abstraction (`AIService`):** Automatically utilizes Google Gemini 1.5 Flash when `GEMINI_API_KEY` is present, falls back to OpenAI `gpt-4o-mini` if configured, and gracefully degrades to a domain-specific deterministic expert engine when offline or unconfigured.
- **Conversational Chat Coach:** Addresses career gap hesitation, negotiation techniques, childcare balance strategies, and interview fears.
- **30-60-90 Day Return Roadmap Generator:** Generates custom phased re-entry milestones tailored to the user's target role.
- **Gap Interview Simulator:** Provides 45-second scripts to confidently answer questions like *"Can you explain this 4-year break?"* without apologetic language.
- **Skill Gap Analyzer:** Compares user's current competencies against 2026 hiring benchmarks for modern roles (e.g., React 18, TypeScript, Cloud Architecture, Agile CI/CD).

### 4.3 Inclusive Jobs & Returnships Marketplace
- **Curated Returnships:** Specialized opportunities featuring paid ramp-ups, dedicated mentors, flexible hours, and childcare allowances.
- **Work Mode & Filter Suite:** Quick filters for Remote, Hybrid, Onsite, Returnship-Only, and Experience thresholds.
- **Lifecycle Management:** Jobs move through strict states: `DRAFT` → `PENDING_APPROVAL` → `ACTIVE` → `PAUSED` → `CLOSED` / `REJECTED`. Only `ACTIVE` jobs are surfaced to returners.
- **Application Engine:** Candidates apply with 1-click inclusion of their verified Career Gap Passport and optional cover note.
- **Applicant Pipeline:** Employers review candidates across progressive stages: `APPLIED` → `UNDER_REVIEW` → `SHORTLISTED` → `INTERVIEW_SCHEDULED` → `SELECTED` / `OFFERED` / `REJECTED`.

### 4.4 Skills & Learning Refresher Portal
- **Micro-Courses & Modular Tracks:** Fast-track modules in Full-Stack TypeScript, Modern React, Cloud Computing, Agile Scrum, and Data Analytics.
- **Progress Tracking:** Tracks completed lessons, percentage progress, completion timestamps, and automatically attaches earned credentials to the Career Gap Passport.
- **Supabase Learning Directory:** Synchronized table of verified external learning platforms (Coursera, Udemy, freeCodeCamp, edX) with free/paid filters and difficulty levels.

### 4.5 Healthcare, Maternal Portal & Hospital Network
- **Hospital Directory & Delivery Packages:** Verified maternity hospitals across metropolitan hubs (e.g., Cloudnine, Rainbow Children's Hospital, Apollo Cradle, Manipal). Displays bed capacity, NICU level, normal vs. C-section package pricing, and lead obstetricians/gynecologists.
- **Pregnancy & Maternal Tracker:** Trimester milestones, estimated delivery date counter, and vital monitoring.
- **Daily Wellness & Hydration Tracker:** Interactive water logging (glasses/litres) and meal completion tracking tailored for prenatal and postpartum nutrition.
- **Medication Scheduling & Alarms:** Daily prescription checklists with dosages, timings, taken-status, and audible notifications.
- **Clinical Scan Storage:** Upload, view, and organize ultrasound, Doppler, and blood test reports backed by Supabase Cloud Storage.
- **Emergency SOS & Support:** 1-click emergency hospital dialing, ambulance hotlines, and postpartum mental health counseling contacts.

### 4.6 Return-to-Work Financial Planner
- **Return Salary & Childcare Calculator:** Gross salary input with automated tax deduction modeling, infant/toddler daycare fees, commuting expenses, and projected net family gain.
- **Monthly Budget Planner:** Tracks monthly income against housing, childcare, transport, healthcare, and savings targets.
- **Emergency Reserve & Goals:** Interactive goal-setting with progress bars for return transition funds and family emergency reserves.

### 4.7 Government Schemes & Welfare Portal
- **Comprehensive Database:** Ingests state and central Indian welfare policies including Pradhan Mantri Matru Vandana Yojana (PMMVY), Maternity Benefit Amendment Act (26 weeks paid leave & mandatory crèche), Janani Suraksha Yojana, and Women Scientist Scheme (WOS-A).
- **Eligibility Wizard:** Interactive multi-question matcher evaluating break duration, children under 6, education, and career aspirations to suggest eligible grants, subsidies, and legal entitlements.
- **Bookmarking & Direct Application:** Save schemes locally and navigate directly to official government portals with required document checklists.

### 4.8 Dynamic Support Tickets & Journey Transition Engine
- **Formal Journey Transitions:** Users cannot arbitrarily change their core career status once onboarded; they submit a formal `SupportTicket`.
- **Supported Categories:**
  - `CHANGE_TO_MATERNITY`: Transition from Pregnant to Maternity Leave.
  - `CHANGE_TO_TRYING_JOB`: Transition from Maternity Leave to Active Job Seeker.
  - `JOB_JOINED`: Official report of securing employment with employer name, CTC, and designation.
  - `PROFILE_CORRECTION`: Correction of legal name, previous employment history, or credentials.
- **Ticket Lifecycle:** `PENDING` → `UNDER_REVIEW` → `APPROVED` / `REJECTED` / `COMPLETED`.
- **Administrative Audit Trail (`JourneyAuditHistory`):** Records previous journey, new journey, approving admin ID/email, justification, and timestamp.

### 4.9 Placed Alumni & Candidate Referral Network
- **Referral Engine:** Once a returner is verified as `isPlaced = true`, they gain access to the Referral Hub.
- **Candidate Referral Form:** Placed alumni submit referrals for fellow returners directly to their new employer, entering candidate details, job description, and referral links.
- **Verification & Moderation:** Administrators verify referral legitimacy, track hiring progress, and reward community champions.

### 4.10 Community & Peer Mentorship Circle
- **Inspiring Comeback Stories:** Community feed categorized by `COMEBACK_STORY`, `ADVICE_SEEKING`, `TECH_RETURN`, `INTERVIEW_TIPS`, and `PEER_SUPPORT`.
- **Interactive Engagement:** Upvotes, threaded comments, and peer encouragement.
- **Moderation Queue:** Members can report inappropriate content with reasons (`SPAM`, `HARASSMENT`, `MISINFORMATION`). Reported posts enter the Admin Moderation Queue for review or deletion.

### 4.11 Employer / Recruiter Portal
- **Job Posting Studio:** Compose returnships with salary ranges, work modes (Remote, Hybrid, Onsite), required skills, mentorship cohort tags, and application deadlines.
- **Applicant Tracking Board:** Review applications, inspect full candidate passports, add private employer notes, update hiring statuses, and schedule video interviews with meeting links.
- **Candidate Discovery:** Search across public or employer-visible returner profiles by skills, experience, and target roles.
- **Recruiter Profile Management:** Update company details, recruiter credentials, and verification status.

### 4.12 Platform Administration Console
- **Executive Analytics:** Active returners, verified recruiters, live jobs, pending tickets, placed users, and total applications.
- **User Governance:** Inspect returner profiles, update roles, verify placement statuses, and execute manual journey overrides.
- **Recruiter Onboarding & Verification:** Review recruiter verification requests and approve or reject with feedback.
- **Job Moderation Desk:** Review newly posted jobs before they become visible to candidates. Approve to `ACTIVE` or reject to `REJECTED` with remarks.
- **Support Ticket Operations:** Resolve user requests, inspect attachments, approve journey transitions, and view immutable audit histories.
- **Healthcare & Hospital CRUD:** Add, edit, verify, or deactivate partner hospitals and clinics.
- **Learning Directory CRUD:** Manage platform learning resources and course tracks.

---

## 5. Database Schema & Data Models

Career Bridge utilizes Prisma ORM with 18 distinct relational models:

```
  ┌──────────────┐          1:1          ┌──────────────┐
  │     User     │◄─────────────────────►│   Profile    │
  └──────┬───────┘                       └──────────────┘
         │
         ├─── 1:N ───► CareerGapPassportEntry (Passport portfolio items)
         ├─── 1:N ───► JobApplication (Applications to jobs)
         ├─── 1:N ───► SavedJob (Bookmarked jobs)
         ├─── 1:N ───► LearningProgress (Course enrollments & progress)
         ├─── 1:N ───► BudgetPlan (Monthly financial budgets)
         ├─── 1:N ───► SavingsGoal (Financial reserve targets)
         ├─── 1:N ───► CommunityPost (Peer discussion posts)
         ├─── 1:N ───► PostComment (Comments on posts)
         ├─── 1:N ───► PostReport (Reports filed against posts)
         ├─── 1:N ───► SupportTicket (Dynamic journey & profile change tickets)
         ├─── 1:N ───► JourneyAuditHistory (Audit log of approved transitions)
         ├─── 1:N ───► JobReferral (Candidate referrals by placed alumni)
         ├─── 1:N ───► AuditLog (General system audit logs)
         └─── 1:N ───► Job (Employer posted jobs)

  Independent Master Entities:
  ├── Course (Courses catalog)
  ├── SupportResource (Family, legal & caregiving directory)
  └── HealthcareFacility (Hospitals, maternity clinics, NICUs)
```

### Detailed Prisma Model Specifications
1. **`User`**: Core identity (`id`, `email`, `password`, `role` [`RETURNER` | `EMPLOYER` | `ADMIN`], `createdAt`, `updatedAt`).
2. **`Profile`**: Comprehensive returner profile (`fullName`, `phone`, `headline`, `bio`, `lifeSituation`, `pregnancyStage`, `expectedDeliveryDate`, `leaveStartDate`, `expectedReturnDate`, `childcarePreference`, `previousRole`, `previousCompany`, `previousCTC`, `yearsExperience`, `breakStartDate`, `breakDuration`, `breakReason`, `isPlaced`, `placementEmployer`, `placementJobTitle`, `placementDate`, `placementVerified`, `skills`, `targetRole`, `workPreference`, `readinessScore`, `profileVisibility`, `preferredHospitalId`).
3. **`CareerGapPassportEntry`**: Reframed strengths portfolio (`category`, `title`, `organization`, `startDate`, `endDate`, `isOngoing`, `description`, `skillsDemonstrated`, `evidenceUrl`, `sortOrder`).
4. **`Course`** & **`LearningProgress`**: Upskilling micro-courses with progress percentages, completed lessons count, and completion dates.
5. **`Job`** & **`JobApplication`**: Returnship openings, required skills, work modes, application status (`APPLIED`, `UNDER_REVIEW`, `SHORTLISTED`, `INTERVIEW_SCHEDULED`, `OFFERED`, `REJECTED`), and interview schedules.
6. **`SupportTicket`**: Dynamic state change tickets (`ticketNumber`, `category`, `currentValue`, `requestedValue`, `reason`, `attachmentUrl`, `status`, `adminNote`, `adminResponse`, `reviewedByAdminId`, `reviewedAt`).
7. **`JourneyAuditHistory`**: Immutable log of career journey transitions with admin attribution.
8. **`HealthcareFacility`**: Curated hospitals with specialties, emergency phones, rating, and verification badges.
9. **`JobReferral`**: Alumni candidate referral entries with candidate details, target role, and verification status.
10. **`BudgetPlan`** & **`SavingsGoal`**: Financial planning and childcare expense projections.
11. **`CommunityPost`**, **`PostComment`**, & **`PostReport`**: Community peer feed, upvotes, and moderation queue.

---

## 6. Complete REST API Reference

The backend provides 14 modular Express router endpoints under `/api`:

### 6.1 Authentication (`/api/auth`)
- `POST /api/auth/register`: Create user account (`email`, `password`, `role`, `fullName`, `lifeSituation`).
- `POST /api/auth/login`: Standard email/password authentication returning signed JWT and user profile.
- `POST /api/auth/admin-login`: Dedicated administrative login validating `ADMIN` role.
- `POST /api/auth/demo-login`: 1-click persona login (`role: "RETURNER" | "EMPLOYER" | "ADMIN"`).
- `GET /api/auth/me`: Validates JWT token and returns authenticated user and profile state.
- `POST /api/auth/forgot-password`: Generates password reset request token.
- `POST /api/auth/reset-password`: Resets password using verification token.

### 6.2 Profile Management (`/api/profile`)
- `GET /api/profile`: Retrieve profile of currently authenticated user with readiness score.
- `PUT /api/profile`: Update editable profile fields (skills, career goals, work preferences, privacy settings).
- `POST /api/profile/placement-request`: Returner submits proof of secured employment for admin verification.

### 6.3 Career Gap Passport (`/api/passport`)
- `GET /api/passport`: Fetch all passport entries ordered by category and sort order.
- `POST /api/passport`: Add a new passport item (experience, caregiving skill, certification, or project).
- `PUT /api/passport/:id`: Edit existing passport entry.
- `DELETE /api/passport/:id`: Remove passport entry.
- `POST /api/passport/generate-summary`: AI-powered generation of executive bio based on passport entries.

### 6.4 AI Career Assistant (`/api/ai`)
- `POST /api/ai/chat`: Multi-turn conversational coaching with profile context.
- `POST /api/ai/skill-gap`: Benchmark current skills against 2026 market standards for a given target role.
- `POST /api/ai/interview-prep`: Generate 45-second confident scripts explaining career gaps for interview questions.

### 6.5 Jobs & Applications (`/api/jobs`)
- `GET /api/jobs`: Query active returnship listings with search, location, workMode, and experience filters.
- `GET /api/jobs/:id`: Fetch job details by ID.
- `POST /api/jobs/:id/apply`: Apply to job with optional cover letter and verified passport.
- `POST /api/jobs/:id/save`: Toggle job bookmark.
- `GET /api/jobs/my/applications`: List all jobs applied to by the authenticated returner.
- `GET /api/jobs/my/saved`: List all bookmarked jobs.

### 6.6 Learning & Upskilling (`/api/learning`)
- `GET /api/learning/courses`: Retrieve catalog of available upskilling courses.
- `GET /api/learning/resources`: Retrieve Supabase-synced external learning resources.
- `GET /api/learning/my-progress`: Retrieve progress across enrolled courses for authenticated user.
- `POST /api/learning/enroll/:courseId`: Enroll user into a course.
- `PUT /api/learning/progress/:courseId`: Update completed lessons and progress percentage.
- `GET /api/learning/recommendations`: Personalized course recommendations based on profile skills.

### 6.7 Healthcare & Maternal Portal (`/api/healthcare`)
- `GET /api/healthcare/status`: Retrieve patient maternal profile, trimester stats, and progress.
- `GET /api/healthcare/hospitals`: Full catalog of partner maternity hospitals, packages, and doctors.
- `GET /api/healthcare/facilities`: Database query of verified healthcare facilities.
- `POST /api/healthcare/preferred-facility`: Select and save user's preferred delivery hospital.
- `POST /api/healthcare/enroll`: Enroll into hospital maternity program.
- `POST /api/healthcare/log-hydration`: Log daily water consumption (cups/litres).
- `POST /api/healthcare/mark-meal-eaten`: Mark scheduled prenatal/postpartum meal as consumed.
- `POST /api/healthcare/mark-medication-taken`: Record daily medication compliance.
- `GET /api/healthcare/notifications`: List health alerts, reminders, and appointments.
- `POST /api/healthcare/scan-reports`: Upload and register clinical scan records.

### 6.8 Government Schemes (`/api/schemes`)
- `GET /api/schemes`: Fetch all national and state women-empowerment and maternity schemes.
- `GET /api/schemes/categories`: List scheme categories (Maternity, Returnships, Subsidies, Healthcare).
- `GET /api/schemes/:id`: Retrieve detailed scheme metadata, eligibility rules, and links.
- `POST /api/schemes/check-eligibility`: Calculate scheme compatibility using user profile parameters.

### 6.9 Support Tickets (`/api/tickets`)
- `POST /api/tickets`: Submit dynamic journey transition or profile correction ticket with optional attachment.
- `GET /api/tickets/my-tickets`: Retrieve list of all support tickets submitted by authenticated returner.
- `GET /api/tickets/:id`: Fetch ticket details and admin review comments.

### 6.10 Candidate Referrals (`/api/referrals`)
- `POST /api/referrals`: Placed returner submits candidate referral for a peer.
- `GET /api/referrals/my-referrals`: View history and status of all submitted candidate referrals.

### 6.11 Return Financial Planning (`/api/finance`)
- `GET /api/finance/budget`: Fetch current month's budget plan.
- `POST /api/finance/budget`: Create or update monthly budget plan.
- `GET /api/finance/savings`: List user savings goals and current amounts.
- `POST /api/finance/savings`: Create a new savings goal.
- `PUT /api/finance/savings/:id`: Update goal amounts or target date.
- `DELETE /api/finance/savings/:id`: Delete a savings goal.
- `POST /api/finance/calculate-return`: Project net monthly gain after taxes, daycare, and commuting.

### 6.12 Community Feed (`/api/community`)
- `GET /api/community/posts`: Fetch community posts with category and search filters.
- `POST /api/community/posts`: Publish comeback story or advice query.
- `POST /api/community/posts/:id/like`: Upvote a post.
- `POST /api/community/posts/:id/comments`: Add comment to post.
- `POST /api/community/posts/:id/report`: Report post for moderator review.

### 6.13 Employer Operations (`/api/employer`)
- `GET /api/employer/jobs`: List all jobs posted by the authenticated employer.
- `POST /api/employer/jobs`: Create new returnship opening.
- `PUT /api/employer/jobs/:id`: Update job details.
- `PUT /api/employer/jobs/:id/status`: Change status (`ACTIVE`, `PAUSED`, `CLOSED`).
- `DELETE /api/employer/jobs/:id`: Remove job opening.
- `GET /api/employer/jobs/:id/applicants`: Review candidate applications for a specific listing.
- `PUT /api/employer/applications/:id/status`: Update candidate stage in hiring pipeline.
- `GET /api/employer/candidates`: Search candidates in returner talent directory.
- `GET /api/employer/candidates/:userId/passport`: Inspect candidate's Career Gap Passport.
- `POST /api/employer/interviews`: Schedule video interview with meeting link.
- `GET /api/employer/metrics`: Key recruiter metrics (openings, applicants, interviews).
- `GET /api/employer/company`: Retrieve employer company profile.

### 6.14 Platform Administration (`/api/admin`)
- `GET /api/admin/metrics`: Platform-wide metrics (users, recruiters, jobs, placements).
- `GET /api/admin/users`: List all platform users with filtering.
- `PUT /api/admin/users/:id/role`: Update user role (`RETURNER`, `EMPLOYER`, `ADMIN`).
- `PUT /api/admin/users/:id/placement`: Verify and approve user placement status.
- `POST /api/admin/users/:id/journey`: Administrative override of career journey with mandatory audit trail.
- `GET /api/admin/journey-audit`: Query chronological log of all career journey transitions.
- `GET /api/admin/recruiters`: List all recruiters and their verification statuses.
- `POST /api/admin/recruiters/:id/verify`: Approve or reject recruiter credentials.
- `GET /api/admin/jobs`: List all submitted jobs for review.
- `PUT /api/admin/jobs/:id/status`: Moderate job opening (`ACTIVE` or `REJECTED` with remarks).
- `GET /api/admin/tickets`: List all support tickets pending admin review.
- `PUT /api/admin/tickets/:id/status`: Resolve or reject ticket and execute corresponding profile transitions.
- `GET /api/admin/healthcare/facilities`: CRUD operations for partner healthcare facilities.
- `GET /api/admin/referrals`: Review and verify candidate referrals submitted by placed alumni.
- `GET /api/admin/reports`: Community moderation queue for reported posts.
- `PUT /api/admin/reports/:id/resolve`: Dismiss report or remove offending post.

---

## 7. Routing, Navigation & Client Architecture

The frontend uses a unified custom router (`client/src/services/router.ts`) that maps internal `activeTab` states to clean browser URLs and synchronizes with browser history (`window.history.pushState` and `popstate`):

```
URL Path                    Internal Tab ID           Rendered View
-----------------------------------------------------------------------------------------
/                           landing                   LandingPage (Hero, Pillars, CTA)
/admin/login                admin-login               AdminLoginPage (Dedicated admin access)
/dashboard                  dashboard                 DashboardPage (Returner Command Hub)
/passport                   passport                  CareerGapPassportPage (Passport view)
/resume-builder             resume-builder            CareerGapPassportPage (Resume view)
/ai                         ai                        AIAssistantPage (Chat Coach)
/skills-assessment          skills-assessment         AIAssistantPage (Skill Gap Analyzer)
/interview-prep             interview-prep            AIAssistantPage (Interview Simulator)
/jobs                       jobs                      JobsPage (Returnships Marketplace)
/returnships                returnships               JobsPage (Filtered: Returnships)
/applications               applications              JobsPage (Candidate Application Board)
/learning                   learning                  LearningPage (Courses & Upskilling)
/schemes                    schemes                   GovernmentSchemesPage (Welfare & Schemes)
/resources                  resources                 ResourcesPage (Healthcare & Childcare)
/finance                    finance                   FinancePage (Salary & Budget Calculator)
/community                  community                 CommunityPage (Peer Stories & Forum)
/tickets                    tickets                   DashboardPage (Support Tickets Section)
/referrals                  placed-my-referrals       DashboardPage (Alumni Referral Hub)
/employer                   employer                  EmployerPage (Recruiter Command Center)
/employer/post-job          employer-post-job         EmployerPage (Job Creation Studio)
/employer/candidates        employer-candidates       EmployerPage (Talent Pool & Passports)
/admin                      admin                     AdminPage (Executive Admin Console)
/admin/users                admin-users               AdminPage (User Governance)
/admin/jobs                 admin-jobs                AdminPage (Job Moderation Desk)
/admin/tickets              admin-tickets             AdminPage (Ticket Resolution Queue)
/admin/healthcare           admin-facilities          AdminPage (Healthcare Facility CRUD)
```

---

## 8. Mobile Native App Integration (Capacitor)

Career Bridge includes native Android mobile support configured via Capacitor 8:
- **Configuration File:** `client/capacitor.config.ts` & `capacitor.config.json`
- **Application ID:** `io.careerbridge.app`
- **Native Project Root:** `client/android/`
- **Build Tooling:** Android Gradle Wrapper (`gradlew.bat`)
- **Capabilities:**
  - Responsive viewport optimization for mobile screens.
  - Collapsible mobile navigation drawer with touch gestures.
  - Direct camera and file access for uploading medical scan reports and resumes.
  - Native alert toasts and notification audio chimes.

---

## 9. Security, Privacy & Data Governance

1. **Authentication:** Stateless JSON Web Tokens with strict cryptographic verification and expiration timestamps.
2. **Password Protection:** Irreversible password hashing via `bcryptjs` with 10 salt rounds.
3. **Role Guards:** Route-level middleware (`authenticate`, `requireRole('ADMIN')`, `requireRole('EMPLOYER')`) guarantees that API endpoints cannot be invoked by unprivileged users.
4. **Consent-Aware Profile Privacy:** Returners have full control over profile visibility:
   - `PUBLIC`: Discoverable across community and search.
   - `EMPLOYERS_ONLY` *(Default)*: Visible strictly to verified recruiters and administrators.
   - `PRIVATE`: Fully invisible in talent directories; shared only when explicitly applying to a job.
5. **Auditing & Traceability:** All administrative state overrides, recruiter approvals, and journey shifts create immutable log records in `JourneyAuditHistory` and `AuditLog`.

---

## 10. Automated Testing & Quality Assurance

The codebase includes automated test suites across both backend and frontend:

### 10.1 Frontend Tests (`client/src`)
Executed via Vitest with JSDOM and React Testing Library:
- `App.test.tsx` (8 tests): Validates authentication flow, role-based redirects, unauthenticated guards, and core component mounting.
- `Navigation.test.tsx` (14 tests): Validates deep linking, path-to-tab mappings, URL history updates, and tab selection.
- `FinancePage.test.tsx` (6 tests): Validates return salary calculation arithmetic, tax deductions, daycare expense subtraction, and goal creation.
- **Client Test Status:** 28 passing tests.

### 10.2 Backend Integration Tests (`backend-spring/src/test`)
Executed via Vitest and Supertest:
- `api.test.ts`: Base health check and API smoke tests.
- `job_workflow.test.ts`: Tests recruiter job creation (`PENDING_APPROVAL`), admin approval to `ACTIVE`, visibility filtering, and application submission.
- `auth_jobs_verification.test.ts`: Tests authentication error handling, recruiter verification, and role guards.
- `dynamic_tickets.test.ts`: Tests support ticket creation, dynamic journey transitions, and admin review workflows.

---

## 11. Setup, Installation & Developer Guide

### 11.1 Prerequisites
- **Node.js:** v18.x or v20.x LTS
- **Package Manager:** npm v9+

### 11.2 Installation & Initialization
```powershell
# 1. Clone repository and navigate to root directory
cd "carrier brdge"

# 2. Run one-step setup (installs root, server, and client dependencies, generates Prisma client, seeds DB)
npm run setup
```

### 11.3 Running Development Servers
```powershell
# Starts backend server (Port 5000) and frontend client (Port 5173) concurrently
npm run dev
```
- **Web App:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:5000](http://localhost:5000)
- **API Health Check:** [http://localhost:5000/api/health](http://localhost:5000/api/health)

### 11.4 Environment Configuration (`server/.env`)
```env
PORT=5000
NODE_ENV=development
JWT_SECRET=careerbridge_jwt_secret_dev_key_at_least_32_chars_long_2026
CLIENT_ORIGIN=http://localhost:5173
DATABASE_URL="file:./dev.db"

# Optional Cloud Integrations
GEMINI_API_KEY=""
OPENAI_API_KEY=""
SUPABASE_URL="https://aomtkzxygswttguucrnn.supabase.co"
SUPABASE_ANON_KEY="sb_publishable_yx5G6sMfgAYjOoQLZ-0lPw_bgLVSqeJ"
```

### 11.5 Running the Android Mobile Build
```powershell
# Build web assets and sync to native Android project
npm run android:sync

# Open Android Studio project
npm run android:open

# Compile debug APK via Gradle
npm run android:build
```
The resulting debug APK is generated at `client/android/app/build/outputs/apk/debug/app-debug.apk`.

