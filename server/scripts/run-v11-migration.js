const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const SCHEMES = [
  {
    id: "scheme-pmmvy",
    name: "Pradhan Mantri Matru Vandana Yojana (PMMVY)",
    shortName: "PMMVY Maternity Benefit",
    ministry: "Ministry of Women and Child Development",
    category: "MATERNITY_BENEFITS",
    level: "CENTRAL",
    benefitAmount: "₹5,000 to ₹6,000 Direct Cash Benefit Transfer",
    benefitType: "Direct Benefit Transfer",
    targetAudience: "Pregnant and lactating mothers re-entering or planning transition to work",
    breakDurationAllowed: "Any break duration during pregnancy and early child rearing",
    ageCriteria: "19 years and above",
    description: "A flagship maternity cash incentive scheme providing direct bank transfer to mothers to partly compensate for wage loss during early childbirth and ensure adequate nutrition, maternal rest, and health checkups.",
    keyBenefits: [
      "₹5,000 paid in installments directly into mother's Aadhaar-seeded bank account for the first child",
      "Additional ₹6,000 incentive in a single installment for the birth of a second girl child",
      "Facilitates institutional delivery, infant vaccination, and maternal wellness",
      "Zero intermediaries via direct government DBT infrastructure"
    ],
    eligibilityCriteria: [
      "Pregnant women and lactating mothers for first and second live child",
      "Annual household income under ₹8 Lakh or holder of EWS / BPL card",
      "Registered at Anganwadi Centre or verified citizen portal"
    ],
    requiredDocuments: [
      "Aadhaar Card copy of mother and husband",
      "Mother-Child Protection (MCP) card",
      "Bank passbook copy with active Aadhaar link",
      "Child birth certificate (for subsequent tranche)"
    ],
    applicationSteps: [
      "Access the verified official PMMVY portal (pmmvy.wcd.gov.in)",
      "Authenticate with mobile OTP and Aadhaar registration",
      "Fill online Form 1A/1B and upload Mother-Child Protection (MCP) card",
      "Submit and track direct DBT installment status"
    ],
    officialUrl: "https://pmmvy.wcd.gov.in",
    applicationUrl: "https://pmmvy.wcd.gov.in",
    helplinePhone: "181 / 011-23382393",
    tags: ["Maternity", "Cash Support", "DBT", "Childcare", "Health"],
    officialSource: "Ministry of Women and Child Development (MWCD), Govt. of India",
    lastVerifiedDate: "2026-11-15",
    isVerified: true,
    applicationAvailable: true
  },
  {
    id: "scheme-maternity-act",
    name: "Maternity Benefit (Amendment) Act 2017 & Crèche Mandate",
    shortName: "Maternity Leave & Crèche Law",
    ministry: "Ministry of Labour & Employment",
    category: "LEGAL_RIGHTS",
    level: "CENTRAL",
    benefitAmount: "26 Weeks Full Paid Leave + Mandatory Crèche in 50+ Employee Companies",
    benefitType: "Statutory Mandate",
    targetAudience: "Working women, mothers re-entering corporate employment, and adoptive mothers",
    breakDurationAllowed: "Applicable during leave and upon immediate re-entry",
    ageCriteria: "All working ages",
    description: "Statutory legal rights protecting women from termination during career breaks for childbirth, granting 26 weeks paid leave, mandating on-site or neighborhood crèches, and permitting mutually agreed work-from-home provisions.",
    keyBenefits: [
      "26 weeks paid leave with 100% average daily wage continuity",
      "Mandatory crèche facility within 500 meters for establishments with 50+ staff",
      "4 daily crèche visits permitted including rest intervals",
      "Legal option for Work-From-Home upon mutual employer-employee agreement",
      "Strict legal prohibition on termination or disadvantageous notice during leave"
    ],
    eligibilityCriteria: [
      "Employed for at least 80 days in the 12 months immediately preceding delivery date",
      "Applies to all factories, mines, plantations, shops, and corporate establishments with 10+ employees"
    ],
    requiredDocuments: [
      "Notice of maternity leave in writing (Form B to HR)",
      "Medical certificate of pregnancy / expected date of confinement",
      "Child birth certificate upon delivery"
    ],
    applicationSteps: [
      "Submit formal written notice (Form B) to employer HR 7 weeks prior to expected delivery",
      "Receive regular payroll salary continuity without deductions",
      "Request workplace crèche access or structured ramp-up schedule upon return",
      "File grievance with District Labour Officer if statutory rights are denied"
    ],
    officialUrl: "https://labour.gov.in/women-labour-cells",
    applicationUrl: null,
    helplinePhone: "1800-11-0031",
    tags: ["Legal Rights", "Paid Leave", "Creche", "Work From Home", "Protection"],
    officialSource: "Ministry of Labour & Employment, Govt. of India",
    lastVerifiedDate: "2026-11-20",
    isVerified: true,
    applicationAvailable: false
  },
  {
    id: "scheme-palna-creche",
    name: "Mission Shakti - Palna (National Crèche Scheme)",
    shortName: "Palna Crèche Scheme",
    ministry: "Ministry of Women and Child Development",
    category: "CHILDCARE",
    level: "CENTRAL",
    benefitAmount: "Safe, Subsidized Daycare + Infant Nutrition for 6mo to 6yrs",
    benefitType: "Free Daycare & Childcare",
    targetAudience: "Working women and women seeking job interviews / skill courses after a career pause",
    breakDurationAllowed: "Any break duration",
    ageCriteria: "Children aged 6 months to 6 years",
    description: "Under Mission Shakti, Palna provides community and workplace crèches for children of working and job-hunting women, offering 7.5 hours of daily safe care, nutritious meals, and health monitoring.",
    keyBenefits: [
      "Daily 7.5 hours comprehensive daycare and infant supervision",
      "Hot cooked meals and supplementary morning nutrition",
      "Growth monitoring and immunization tie-ups with primary health centers",
      "Nominal or zero fee structure for low-to-middle income families"
    ],
    eligibilityCriteria: [
      "Open to employed, self-employed, or actively job-seeking women",
      "Child aged between 6 months and 6 years",
      "Priority for women returning to the workforce following childbirth"
    ],
    requiredDocuments: [
      "Mother's Aadhaar Card & proof of employment/job application",
      "Child birth certificate & immunization card",
      "Local residential address verification"
    ],
    applicationSteps: [
      "Locate nearest Palna Crèche Center via local Anganwadi or District Child Protection Unit",
      "Submit child admission application form with immunization records",
      "Obtain crèche admission card and attend caregiver orientation"
    ],
    officialUrl: "https://wcd.nic.in/schemes/national-creche-scheme",
    applicationUrl: null,
    helplinePhone: "1098 / 181",
    tags: ["Childcare", "Daycare", "Working Mothers", "Infant Care", "Mission Shakti"],
    officialSource: "Ministry of Women and Child Development, Govt. of India",
    lastVerifiedDate: "2026-11-18",
    isVerified: true,
    applicationAvailable: false
  },
  {
    id: "scheme-wise-kiran",
    name: "Women in Science and Engineering (WISE-KIRAN) / WOS Scheme",
    shortName: "WISE-KIRAN Fellowship",
    ministry: "Department of Science and Technology (DST)",
    category: "RESKILLING",
    level: "CENTRAL",
    benefitAmount: "Up to ₹55,000 / month + ₹3 Lakh/year research grant",
    benefitType: "Grant / Fellowship",
    targetAudience: "Women scientists, engineers, technologists & IT professionals who had a career break",
    breakDurationAllowed: "Minimum 1 year career break",
    ageCriteria: "27 to 57 years",
    description: "A flagship national program specifically created for qualified women who took a career pause due to motherhood, caregiving, or family relocation to regain financial independence and re-enter research, technology development, and industrial tech innovation.",
    keyBenefits: [
      "Monthly fellowship stipend of ₹31,000 to ₹55,000 depending on qualification (B.Tech / M.Tech / M.Sc / Ph.D)",
      "Substantial project contingency and consumable grant up to ₹3,00,000 annually",
      "Flexible 3-year tenure with mentorship from premier research institutes & tech incubators",
      "Option to pivot into industry AI, Data Science, or Biotechnology translation"
    ],
    eligibilityCriteria: [
      "Indian women citizens aged 27 to 57 years",
      "Minimum break duration of 1 year from mainstream professional employment",
      "Degree in Engineering, Technology, Computing, Pharmacy, Medicine, or Science",
      "Not currently holding regular permanent salaried appointment"
    ],
    requiredDocuments: [
      "Proof of Date of Birth & Aadhaar Card",
      "Highest Academic Degree certificate and marksheets",
      "Career break self-declaration with timeline details",
      "2-page project proposal in technology or engineering",
      "Host institution acceptance / consent letter"
    ],
    applicationSteps: [
      "Register on the official DST ePMS portal (onlinedst.gov.in)",
      "Select WISE-KIRAN / WOS-A or WOS-B program track",
      "Fill online proposal form and upload verified academic credentials",
      "Submit application and track peer-review committee decision"
    ],
    officialUrl: "https://dst.gov.in/scientific-programmes/scientific-engineering-research/women-scientists-programs",
    applicationUrl: "https://onlinedst.gov.in",
    helplinePhone: "011-26590308",
    tags: ["Tech Return", "Fellowship", "STEM", "Career Break", "Engineering"],
    officialSource: "Department of Science & Technology (DST), Govt. of India",
    lastVerifiedDate: "2026-11-10",
    isVerified: true,
    applicationAvailable: true
  },
  {
    id: "scheme-stand-up-india",
    name: "Stand-Up India Scheme for Women Entrepreneurs",
    shortName: "Stand-Up India",
    ministry: "Ministry of Finance & SIDBI",
    category: "ENTREPRENEURSHIP",
    level: "CENTRAL",
    benefitAmount: "₹10 Lakh to ₹1 Crore Collateral-Free Composite Bank Loan",
    benefitType: "Subsidized Loan",
    targetAudience: "Women launching greenfield businesses, tech consultancies, manufacturing, or service firms",
    breakDurationAllowed: "No restriction — ideal for women pivoting from corporate break to business",
    ageCriteria: "18 years and above",
    description: "Enables women seeking career comeback through enterprise ownership to secure bank credit between ₹10 Lakhs and ₹1 Crore to set up new greenfield projects in services, digital tech, trading, or manufacturing.",
    keyBenefits: [
      "Composite loan covering term loan and working capital expenditure",
      "Lowest applicable category interest rate across scheduled commercial banks",
      "Repayable in up to 7 years with a comprehensive 18-month moratorium period",
      "SIDBI Stand-Up Connect Center pre-loan handholding and mentorship"
    ],
    eligibilityCriteria: [
      "Exclusively for women enterprise founders holding >=51% shareholding",
      "Greenfield enterprise in manufacturing, services, tech, or trading sector",
      "No active borrower default with any bank or financial institution"
    ],
    requiredDocuments: [
      "Identity proof, PAN, and Aadhaar",
      "Detailed Project Report (DPR) with cash-flow projection",
      "Udyam MSME registration certificate",
      "Last 6 months personal and enterprise bank account statements"
    ],
    applicationSteps: [
      "Sign up on the official Stand-Up Mitra portal (standupmitra.in)",
      "Prepare and upload Detailed Project Report (DPR)",
      "Select preferred scheduled commercial bank branch",
      "Submit application and attend bank credit appraisal meeting"
    ],
    officialUrl: "https://www.standupmitra.in",
    applicationUrl: "https://www.standupmitra.in/Login/Register",
    helplinePhone: "1800-180-1111",
    tags: ["Entrepreneurship", "Funding", "Business Loan", "Startup", "Comeback"],
    officialSource: "Small Industries Development Bank of India (SIDBI) & Ministry of Finance",
    lastVerifiedDate: "2026-11-16",
    isVerified: true,
    applicationAvailable: true
  },
  {
    id: "scheme-pmkvy-women",
    name: "Pradhan Mantri Kaushal Vikas Yojana (PMKVY 4.0 - Women Special Batches)",
    shortName: "PMKVY Upskilling for Returners",
    ministry: "Ministry of Skill Development and Entrepreneurship (MSDE)",
    category: "RESKILLING",
    level: "CENTRAL",
    benefitAmount: "100% Free Industry Training + Assessment Fee Paid + ₹1,000 to ₹1,500 Stipend",
    benefitType: "Free Training & Certification",
    targetAudience: "Women looking to upskill in modern IT, Cloud, AI, and digital administration after a career gap",
    breakDurationAllowed: "Any career gap",
    ageCriteria: "18 to 45 years",
    description: "Offers completely free, industry-certified vocational and high-tech skilling batches across Cloud computing, Web Development, Data Entry, Digital Marketing, and Healthcare management.",
    keyBenefits: [
      "NSQF government certification recognized across Indian and global tech employers",
      "Dedicated women cohorts with flexible day and weekend schedules",
      "Post-placement interview linkages and Rozgar Mela access",
      "Training fees, course materials, and examination fees 100% covered by government"
    ],
    eligibilityCriteria: [
      "Indian women seeking reskilling or digital certification",
      "Valid Aadhaar Card and active bank account",
      "Basic educational background matching course prerequisite"
    ],
    requiredDocuments: [
      "Aadhaar Card copy",
      "Highest educational qualification certificate / marksheet",
      "Bank passbook or cancelled cheque copy for stipend release"
    ],
    applicationSteps: [
      "Register on the Skill India Digital portal (skillindiadigital.gov.in)",
      "Filter for women returnee cohorts and choose course topic",
      "Enroll with preferred affiliated training partner or online center",
      "Complete guided module, pass NSQF exam, and receive credential"
    ],
    officialUrl: "https://www.pmkvyofficial.org",
    applicationUrl: "https://www.skillindiadigital.gov.in",
    helplinePhone: "088000-55555",
    tags: ["Free Courses", "Upskilling", "Certification", "Tech Jobs", "Skill India"],
    officialSource: "National Skill Development Corporation (NSDC) & MSDE",
    lastVerifiedDate: "2026-11-12",
    isVerified: true,
    applicationAvailable: true
  },
  {
    id: "scheme-meity-tide",
    name: "TIDE 2.0 / MeitY Women Technologist Grant-in-Aid",
    shortName: "MeitY Women in Deep Tech",
    ministry: "Ministry of Electronics and Information Technology (MeitY)",
    category: "ENTREPRENEURSHIP",
    level: "CENTRAL",
    benefitAmount: "Up to ₹7 Lakh Prototype Grant + ₹30,000 / month EiR Stipend",
    benefitType: "Grant / Fellowship",
    targetAudience: "Female techies and software engineers returning to build AI, IoT, Cloud, and Software IP",
    breakDurationAllowed: "No break duration cap",
    ageCriteria: "21 years and above",
    description: "Provides technical handholding, infrastructure access, lab facilities, and non-dilutive equity-free funding to women technologists returning from a pause to build innovative digital solutions.",
    keyBenefits: [
      "Entrepreneur-in-Residence (EiR) monthly stipend of ₹30,000 for up to 12 months",
      "Grant-in-Aid funding of up to ₹7,00,000 for prototype & MVP engineering",
      "Free cloud infrastructure credits, GPU cluster access, and software licenses",
      "Dedicated technical mentoring from senior women tech founders and CTOs"
    ],
    eligibilityCriteria: [
      "Female citizen with computing, engineering, or scientific background",
      "Working prototype or well-formed technical concept in AI, HealthTech, EdTech, or IoT"
    ],
    requiredDocuments: [
      "Technical proposal and 5-slide pitch deck",
      "Detailed resume / Career Gap Passport highlighting past engineering delivery",
      "Identity verification and PAN card"
    ],
    applicationSteps: [
      "Visit MeitY Startup Hub portal (meitystartuphub.in)",
      "Select TIDE 2.0 Incubation Partner Center",
      "Submit online proposal with system architecture",
      "Present to screening panel and enter incubation cohort"
    ],
    officialUrl: "https://meitystartuphub.in",
    applicationUrl: "https://meitystartuphub.in/startups/schemes/tide-2-0",
    helplinePhone: "011-24301756",
    tags: ["Deep Tech", "AI Grant", "Startup", "Software", "Incubation"],
    officialSource: "MeitY Startup Hub (MSH), Govt. of India",
    lastVerifiedDate: "2026-11-08",
    isVerified: true,
    applicationAvailable: true
  },
  {
    id: "scheme-mudra-mahila",
    name: "Pradhan Mantri Mudra Yojana (Mahila Udyami / Tarun & Kishor)",
    shortName: "Mudra Mahila Loan",
    ministry: "Ministry of Finance & PMMY",
    category: "ENTREPRENEURSHIP",
    level: "CENTRAL",
    benefitAmount: "Up to ₹10 Lakh Collateral-Free Business Loan with 0.25% Interest Concession",
    benefitType: "Subsidized Loan",
    targetAudience: "Women launching boutique IT services, digital agencies, tuition centers, or retail ventures",
    breakDurationAllowed: "Any break duration",
    ageCriteria: "18 years and above",
    description: "Enables women restarting their independent financial journeys to secure collateral-free loans across Shishu, Kishor, and Tarun tiers for service and commercial ventures.",
    keyBenefits: [
      "Zero collateral or third-party guarantee required",
      "Special 0.25% interest rate discount exclusively for women entrepreneurs",
      "Mudra Debit Card provided for convenient working capital withdrawal",
      "Zero loan processing fees for Shishu (up to ₹50k) and Kishor (up to ₹5L) categories"
    ],
    eligibilityCriteria: [
      "Any female citizen running or establishing a non-farm micro enterprise",
      "Satisfactory credit record without non-performing asset defaults"
    ],
    requiredDocuments: [
      "Proof of Identity, Address, and Business registration / Udyam MSME",
      "Quotation of equipment, machinery, or office infrastructure to be purchased",
      "Past 6 months personal / enterprise bank statement"
    ],
    applicationSteps: [
      "Open Udyami Mitra portal (udyamimitra.in) or visit nearest bank branch",
      "Select PMMY Mudra loan category and input loan requirement",
      "Upload quotations and proof of identity",
      "Receive sanction and Mudra card within 7 to 14 business days"
    ],
    officialUrl: "https://www.mudra.org.in",
    applicationUrl: "https://www.udyamimitra.in",
    helplinePhone: "1800-180-1111",
    tags: ["Micro Loan", "Collateral Free", "Self Employment", "Mudra", "Finance"],
    officialSource: "Micro Units Development & Refinance Agency (MUDRA), Govt. of India",
    lastVerifiedDate: "2026-11-14",
    isVerified: true,
    applicationAvailable: true
  },
  {
    id: "scheme-step-women",
    name: "Support to Training and Employment Programme for Women (STEP)",
    shortName: "STEP Livelihood Scheme",
    ministry: "Ministry of Women and Child Development",
    category: "RESKILLING",
    level: "CENTRAL",
    benefitAmount: "100% Free Skill Training + Linkages to Self-Help Groups & Cooperative Employment",
    benefitType: "Free Training & Certification",
    targetAudience: "Marginalized and returnee women seeking practical sustainable skills",
    breakDurationAllowed: "Any break duration",
    ageCriteria: "16 years and above",
    description: "Provides competency-based training in technical services, IT literacy, and sustainable trades to help women achieve dignified income generation.",
    keyBenefits: [
      "Government grants cover up to 90% training cost",
      "Direct linkage with cooperatives and MSMEs",
      "Childcare arranged at training centers",
      "Financial literacy & digital banking workshops"
    ],
    eligibilityCriteria: [
      "Women seeking income restart and livelihood independence",
      "State income guideline eligibility"
    ],
    requiredDocuments: [
      "Aadhaar card copy",
      "Income declaration certificate",
      "Passport size photographs"
    ],
    applicationSteps: [
      "Apply via partner NGOs or District Women & Child Welfare Office",
      "Attend program orientation and skill mapping session",
      "Receive government certificate and direct cooperative market onboarding"
    ],
    officialUrl: "https://wcd.nic.in/schemes/support-training-and-employment-programme-women-step",
    applicationUrl: null,
    helplinePhone: "011-23381611",
    tags: ["Livelihood", "Vocational", "MSME", "Empowerment", "STEP"],
    officialSource: "Ministry of Women and Child Development, Govt. of India",
    lastVerifiedDate: "2026-11-04",
    isVerified: true,
    applicationAvailable: false
  },
  {
    id: "scheme-global-stem",
    name: "STEM Returners & Re-entry International Vouchers",
    shortName: "Global STEM Returner Program",
    ministry: "Global Career Comeback Alliance & Tech Returners Network",
    category: "RESKILLING",
    level: "GLOBAL",
    benefitAmount: "Paid 12-to-16 Week Transition Fellowships + Mentorship Allowance",
    benefitType: "Grant / Fellowship",
    targetAudience: "Software engineers, data scientists, and QA analysts returning after 1+ year break",
    breakDurationAllowed: "1 to 10+ years career break",
    ageCriteria: "All ages",
    description: "International benchmark program facilitating paid transitional returnships with remote/hybrid flexibility across multinational tech enterprises.",
    keyBenefits: [
      "Market-rate paid stipend during 12-16 week ramp-up",
      "High permanent conversion rate without junior re-entry penalties",
      "Hands-on upskilling in modern engineering stacks (Git, CI/CD, React, TypeScript, Cloud)",
      "Zero career-gap stigma with structured coaching"
    ],
    eligibilityCriteria: [
      "Prior professional experience in Software Engineering, IT, Data, or Product",
      "Minimum career pause of 12 months for motherhood or caregiving",
      "Ready to commit 25 to 40 hours per week"
    ],
    requiredDocuments: [
      "Updated Resume or Career Gap Passport",
      "LinkedIn profile or portfolio link",
      "Brief statement of career re-entry intent"
    ],
    applicationSteps: [
      "Register on the official STEM Returners candidate portal",
      "Submit profile and Career Gap Passport milestones",
      "Participate in supportive technical conversation with cohort lead",
      "Begin paid placement with partner enterprise"
    ],
    officialUrl: "https://www.stemreturners.com",
    applicationUrl: "https://www.stemreturners.com/returner-registration",
    helplinePhone: "+44 2382 026210",
    tags: ["Remote", "Returnship", "Tech Jobs", "Global", "Coaching"],
    officialSource: "STEM Returners UK & Global Industry Alliance",
    lastVerifiedDate: "2026-11-17",
    isVerified: true,
    applicationAvailable: true
  }
];

async function migrate() {
  console.log('Running V11 database migration...');

  // 1. Create tables
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS government_scheme (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        short_name VARCHAR(128) NOT NULL,
        ministry VARCHAR(255) NOT NULL,
        category VARCHAR(64) NOT NULL,
        level VARCHAR(32) NOT NULL,
        benefit_amount VARCHAR(255) NOT NULL,
        benefit_type VARCHAR(128) NOT NULL,
        target_audience TEXT,
        break_duration_allowed VARCHAR(128),
        age_criteria VARCHAR(128),
        description TEXT,
        key_benefits_json TEXT,
        eligibility_criteria_json TEXT,
        required_documents_json TEXT,
        application_steps_json TEXT,
        official_url VARCHAR(512),
        application_url VARCHAR(512),
        helpline_phone VARCHAR(64),
        tags_json TEXT,
        official_source VARCHAR(255),
        last_verified_date VARCHAR(32),
        is_verified BOOLEAN DEFAULT TRUE,
        application_available BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS user_scheme_application (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        scheme_id VARCHAR(64) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'NOT_APPLIED',
        applied_date VARCHAR(32),
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_user_scheme (user_id, scheme_id),
        INDEX idx_user_scheme_user (user_id),
        INDEX idx_user_scheme_scheme (scheme_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  console.log('Tables created or verified.');

  // 2. Upsert schemes
  for (const s of SCHEMES) {
    await prisma.$executeRawUnsafe(`
      INSERT INTO government_scheme (
        id, name, short_name, ministry, category, level, benefit_amount, benefit_type,
        target_audience, break_duration_allowed, age_criteria, description,
        key_benefits_json, eligibility_criteria_json, required_documents_json, application_steps_json,
        official_url, application_url, helpline_phone, tags_json, official_source,
        last_verified_date, is_verified, application_available
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?
      ) ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        short_name = VALUES(short_name),
        ministry = VALUES(ministry),
        category = VALUES(category),
        level = VALUES(level),
        benefit_amount = VALUES(benefit_amount),
        benefit_type = VALUES(benefit_type),
        target_audience = VALUES(target_audience),
        break_duration_allowed = VALUES(break_duration_allowed),
        age_criteria = VALUES(age_criteria),
        description = VALUES(description),
        key_benefits_json = VALUES(key_benefits_json),
        eligibility_criteria_json = VALUES(eligibility_criteria_json),
        required_documents_json = VALUES(required_documents_json),
        application_steps_json = VALUES(application_steps_json),
        official_url = VALUES(official_url),
        application_url = VALUES(application_url),
        helpline_phone = VALUES(helpline_phone),
        tags_json = VALUES(tags_json),
        official_source = VALUES(official_source),
        last_verified_date = VALUES(last_verified_date),
        is_verified = VALUES(is_verified),
        application_available = VALUES(application_available)
    `,
      s.id, s.name, s.shortName, s.ministry, s.category, s.level, s.benefitAmount, s.benefitType,
      s.targetAudience, s.breakDurationAllowed, s.ageCriteria, s.description,
      JSON.stringify(s.keyBenefits), JSON.stringify(s.eligibilityCriteria), JSON.stringify(s.requiredDocuments), JSON.stringify(s.applicationSteps),
      s.officialUrl, s.applicationUrl, s.helplinePhone, JSON.stringify(s.tags), s.officialSource,
      s.lastVerifiedDate, s.isVerified ? 1 : 0, s.applicationAvailable ? 1 : 0
    );
  }

  console.log(`Seeded ${SCHEMES.length} verified government schemes.`);

  // 3. Seed demo tracking entries for demo users so testing is immediate
  const demoUsers = await prisma.user.findMany({
    where: {
      email: {
        in: ['ananya.rao@example.com', 'meera.patel@example.com', 'priya.sharma@example.com']
      }
    }
  });

  for (const u of demoUsers) {
    // Seed PMMVY as APPLIED for pregnant demo user
    await prisma.$executeRawUnsafe(`
      INSERT INTO user_scheme_application (id, user_id, scheme_id, status, applied_date, notes)
      VALUES (?, ?, ?, 'APPLIED', '2026-11-01', 'Submitted Form 1A via citizen portal. MCP Card verified.')
      ON DUPLICATE KEY UPDATE status = 'APPLIED'
    `, `app-${u.id}-pmmvy`, u.id, 'scheme-pmmvy');

    // Seed Maternity Benefit Act as NOT_APPLIED
    await prisma.$executeRawUnsafe(`
      INSERT INTO user_scheme_application (id, user_id, scheme_id, status, applied_date, notes)
      VALUES (?, ?, ?, 'NOT_APPLIED', NULL, 'Under review with employer HR.')
      ON DUPLICATE KEY UPDATE notes = VALUES(notes)
    `, `app-${u.id}-maternity-act`, u.id, 'scheme-maternity-act');
  }

  console.log('Seeded demo tracking applications.');
  await prisma.$disconnect();
}

migrate().catch(e => {
  console.error('Migration failed:', e);
  process.exit(1);
});
