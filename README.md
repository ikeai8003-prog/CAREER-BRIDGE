# Career Bridge — From Career Break to Career Comeback

> **One Identity. One Timeline. One Connected Ecosystem.**
> An AI-powered integrated return-to-work platform empowering women returning after caregiving, maternity, or personal pauses.

---

## 🌟 Overview & Concept

**Career Bridge** re-architects how women re-enter the workforce. Instead of treating a career break as an unexplained void or an apology, Career Bridge reframes it into evidence of resilience, crisis management, adaptability, and continuous learning.

### Core Ecosystem Pillars:
1. **Career Gap Passport™ (Differentiating Feature):**
   - Chronological, strengths-first presentation of previous professional experience, transferable skills acquired during caregiving, certifications, practice projects (e.g. *NurseryShare*), and community volunteering.
   - One-click **AI Executive Summary Synthesis** that generates a positive, growth-oriented professional bio.
   - Clean printable/exportable profile view for returnship applications.
2. **AI Career Comeback Coach:**
   - Multi-mode AI assistant with conversational chat, **30-60-90 Day Action Plan** roadmap generator, and **Gap Interview Simulator** offering confident 45-second scripts to answer resume gap questions.
   - **Skill Gap Analyzer** comparing profile skills against modern 2026 hiring benchmarks.
   - **Provider Abstraction:** Connects to Google Gemini or OpenAI when an API key is provided, and gracefully defaults to an intelligent deterministic local engine when no API key is set.
3. **Inclusive Jobs & Returnships Marketplace:**
   - Curated returnships and flexible positions offering mentorship cohorts, paid ramp-ups, childcare stipends, and flexible core hours.
   - Search, filters (Remote, Hybrid, Returnship only), and one-click application with verified Career Gap Passport.
4. **Skills & Learning Refresher Modules:**
   - Fast-track micro-courses in modern TypeScript, React 18, Agile collaboration, and data analytics.
   - Progress tracking (0-100%) and instant completion certification added directly to the passport.
5. **Healthcare, Childcare & Family Resource Directory:**
   - Direct access to verified emergency childcare networks, postpartum counseling hotlines, and federal lactation rights guides.
6. **Return-to-Work Financial Planning:**
   - **Return Salary Calculator:** Transparently calculates gross salary, estimated taxes, and infant/toddler daycare expenses to project true monthly net family gain.
   - Monthly budget planner and transition reserve fund tracker.
7. **Community & Mentorship Circle:**
   - Peer discussion forum, inspiring comeback milestone stories, and moderation reporting tools.
8. **Role-Based Portals:**
   - **Career Returner (Priya):** Full personal dashboard, passport editor, learning, and job applications.
   - **Employer / Recruiter (Sarah):** Post returnship listings, review candidate applications, and inspect candidate Career Gap Passports.
   - **Platform Admin (Elena):** User role controls, moderation queue for reported posts, and ecosystem metrics.

---

## 🛠️ Technology Stack

- **Frontend:** React 18, TypeScript, Vite 5, Tailwind CSS
- **Design System:** Custom soft purple, blue, pink and white palette, glassmorphism, responsive sidebar & mobile drawer
- **Icons & Visualization:** Lucide React, Recharts
- **Backend:** Node.js, Express, TypeScript (NodeNext / ES2022)
- **Database & ORM:** SQLite (zero-config local default `dev.db`) + PostgreSQL schema configuration via Prisma ORM
- **Authentication:** JWT (JSON Web Tokens) with `bcryptjs` password hashing and role-based guards
- **AI Engine:** Provider abstraction supporting Google Gemini API (`gemini-1.5-flash`), OpenAI API (`gpt-4o-mini`), and a deterministic domain-specific fallback engine
- **Automated Testing:** Vitest, React Testing Library, Supertest (14 passing automated tests)

---

## 🚀 Quick Start & Installation

### 1. Prerequisites
- Node.js v18+ or v20+ LTS
- npm v9+

### 2. Clone and Setup
```powershell
# From the project root
npm run setup
```
*Note: `npm run setup` automatically installs dependencies for both server and client, generates the Prisma client, creates the database tables, and seeds realistic demo data.*

### 3. Start Development Servers
```powershell
npm run dev
```
- **Frontend URL:** [http://localhost:5173](http://localhost:5173)
- **Backend API URL:** [http://localhost:5000](http://localhost:5000)
- **API Health Check:** [http://localhost:5000/api/health](http://localhost:5000/api/health)

---

## ☕ Spring Boot Backend (the API the client actually uses)

The React client proxies `/api` to the Spring Boot backend on port 8080 (`client/vite.config.ts`, `gateway/nginx.conf`).
The `server/` Node backend is a legacy duplicate.

Requirements: **Java 17+**, **MySQL 8**. Maven is not needed (`backend-spring/mvnw.cmd` is included).

```powershell
# 1. Create database, app user, full schema, doctor seed and backend-spring/.env (safe to re-run)
.\scripts\setup_mysql_db.ps1 -MysqlBin "C:\path\to\mysql\bin" -RootPassword "<root password>"

# 2. Build and run
cd backend-spring
.\mvnw.cmd -DskipTests package
java -jar target\careerbridge-core-0.0.1-SNAPSHOT.jar    # http://localhost:8080/api/health

# 3. Client (from repo root)
npm --prefix client run dev                              # http://localhost:5173
```

New installs use `backend-spring/src/main/resources/db/baseline/career_bridge_schema.sql`.
The `V1..V20` scripts are only for upgrading older databases.

---

## 🔑 Demo Credentials (1-Click Switcher Available!)

For hackathon judges and evaluators, the application includes a **1-Click Persona Switcher** directly in the top navigation bar and login dialog:

| Role | Name | Email | Password | Key Showcase |
|---|---|---|---|---|
| **Returner** | Priya Sharma | `priya.sharma@example.com` | `DemoPass123!` | Career Gap Passport, AI Coach, Apply to Returnships |
| **Employer** | Sarah Jenkins | `recruiter.sarah@innovatetech.com` | `DemoPass123!` | Post returnship openings, review candidate passports |
| **Admin** | Elena Rostova | `admin.elena@careerbridge.org` | `DemoPass123!` | Platform analytics, role management, moderation queue |

---

## 🗄️ Database Setup & PostgreSQL Switch

By default, Career Bridge runs out of the box using SQLite (`file:./dev.db`), requiring zero database installation.

To use **PostgreSQL**:
1. In `server/.env`, set:
   ```env
   DATABASE_URL="postgresql://postgres:yourpassword@localhost:5432/careerbridge?schema=public"
   ```
2. Run database push with the PostgreSQL schema:
   ```powershell
   cd server
   npx prisma db push --schema=prisma/schema.postgresql.prisma
   npm run db:seed
   ```

---

## 🧪 Running Automated Tests

Run backend integration tests (11 tests):
```powershell
cd server
npm run test
```

Run frontend unit & component tests (3 tests):
```powershell
cd client
npm run test
```

Run all tests together from root:
```powershell
npm run test
```

---

## 📁 Project Architecture

```
career-bridge/
├── package.json              # Monorepo workspaces config & concurrent dev scripts
├── .env.example              # Environment variables template
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma             # SQLite schema
│   │   ├── schema.postgresql.prisma  # PostgreSQL alternative schema
│   │   └── seed.ts                   # Realistic seed script
│   └── src/
│       ├── index.ts                  # Express server entry point
│       ├── config.ts                 # Configuration & environment loader
│       ├── prisma.ts                 # Prisma singleton
│       ├── middleware/
│       │   ├── auth.ts               # JWT & role authorization
│       │   └── error.ts              # Error handling middleware
│       ├── routes/
│       │   ├── auth.ts               # Auth, registration, demo login
│       │   ├── profile.ts            # Profile & readiness calculation
│       │   ├── passport.ts           # Career Gap Passport CRUD & summary
│       │   ├── ai.ts                 # AI assistant, skill gaps, interview prep
│       │   ├── jobs.ts               # Jobs marketplace & application tracking
│       │   ├── learning.ts           # Courses catalog & progress tracking
│       │   ├── resources.ts          # Healthcare & family resources
│       │   ├── finance.ts            # Return salary calculator & budget
│       │   ├── community.ts          # Stories, comments, reports
│       │   ├── employer.ts           # Employer listings & candidate review
│       │   └── admin.ts              # Admin governance & moderation
│       ├── services/
│       │   └── aiService.ts          # Gemini / OpenAI / Deterministic AI engine
│       └── tests/
│           └── api.test.ts           # Vitest + Supertest integration suite
└── client/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── App.tsx                   # Main App router and view manager
        ├── index.css                 # Design system, glassmorphism & print CSS
        ├── types/index.ts            # TypeScript interfaces
        ├── services/api.ts           # Fetch API client
        ├── context/AuthContext.tsx   # Auth & persona state
        ├── components/
        │   ├── layout/               # Navbar, Sidebar, Footer
        │   └── auth/AuthModal.tsx    # Sign-in & register modal
        └── pages/
            ├── LandingPage.tsx       # Landing page with hero & ecosystem grid
            ├── DashboardPage.tsx     # Personalized returnee hub & readiness score
            ├── CareerGapPassportPage.tsx # Hero feature: Passport builder & printer
            ├── AIAssistantPage.tsx   # AI career coach, skill gaps, interview simulator
            ├── JobsPage.tsx          # Returnships marketplace & apply flow
            ├── LearningPage.tsx      # Skills upskilling & progress tracker
            ├── ResourcesPage.tsx     # Healthcare, childcare, and wellness directory
            ├── FinancePage.tsx       # Return salary & childcare calculator
            ├── CommunityPage.tsx     # Comeback stories & discussion feed
            ├── EmployerPage.tsx      # Recruiter portal & applicant inspector
            └── AdminPage.tsx         # Platform admin console & moderation
```

---

## 🔒 Security & Privacy

- Passwords securely hashed with `bcryptjs` (salt rounds: 10).
- Stateless JWT tokens with expiration.
- Server-side input validation with `zod`.
- Strict role-based authorization enforced on the backend (not just hidden UI buttons).
- Consent-aware profile visibility (`EMPLOYERS_ONLY`, `PUBLIC`, `PRIVATE`).
- No hardcoded API keys or credentials.
