import { Router, Request, Response } from 'express';

const router = Router();

export interface GovernmentScheme {
  id: string;
  name: string;
  shortName: string;
  ministry: string;
  category: 'RESKILLING' | 'MATERNITY_BENEFITS' | 'ENTREPRENEURSHIP' | 'CHILDCARE' | 'LEGAL_RIGHTS';
  level: 'CENTRAL' | 'STATE' | 'GLOBAL';
  benefitAmount: string;
  benefitType: 'Grant / Fellowship' | 'Direct Benefit Transfer' | 'Subsidized Loan' | 'Free Training & Certification' | 'Statutory Mandate';
  targetAudience: string;
  breakDurationAllowed: string;
  ageCriteria?: string;
  description: string;
  keyBenefits: string[];
  eligibilityCriteria: string[];
  requiredDocuments: string[];
  applicationSteps: string[];
  officialUrl: string;
  helplinePhone?: string;
  tags: string[];
}

export const SCHEMES_DATABASE: GovernmentScheme[] = [
  {
    id: 'scheme-wise-kiran',
    name: 'Women in Science and Engineering (WISE-KIRAN) / WOS Scheme',
    shortName: 'WISE-KIRAN Fellowship',
    ministry: 'Department of Science and Technology (DST)',
    category: 'RESKILLING',
    level: 'CENTRAL',
    benefitAmount: 'Up to ₹55,000 / month + ₹3 Lakh/year research grant',
    benefitType: 'Grant / Fellowship',
    targetAudience: 'Women scientists, engineers, technologists & IT professionals who had a career break',
    breakDurationAllowed: 'Minimum 1 year career break',
    ageCriteria: '27 to 57 years',
    description: 'A flagship national program specifically created for qualified women who took a career pause due to motherhood, caregiving, or family relocation to regain financial independence and re-enter research, technology development, and industrial tech innovation.',
    keyBenefits: [
      'Monthly fellowship stipend of ₹31,000 to ₹55,000 depending on qualification (B.Tech / M.Tech / M.Sc / Ph.D)',
      'Substantial project contingency and consumable grant up to ₹3,00,000 annually',
      'Flexible 3-year tenure with mentorship from premier research institutes & tech incubators',
      'Option to pivot into industry AI, Data Science, or Biotechnology translation'
    ],
    eligibilityCriteria: [
      'Indian women citizens aged 27 to 57 years',
      'Minimum break duration of 1 year from mainstream professional employment',
      'Degree in Engineering, Technology, Computing, Pharmacy, Medicine, or Science (B.Tech, BE, M.Tech, MCA, M.Sc, Ph.D)',
      'Not currently holding regular permanent salaried appointment'
    ],
    requiredDocuments: [
      'Proof of Date of Birth (Aadhaar or 10th Certificate)',
      'Highest Academic Degree & Marksheets (B.Tech / MCA / M.Sc / Ph.D)',
      'Self-declaration / Affidavit stating career break duration and reason',
      'Brief 2-page project proposal or re-skilling specialization intent',
      'Host institution acceptance letter or consent from accredited research center / university'
    ],
    applicationSteps: [
      'Register on the ePMS portal (onlinedst.gov.in)',
      'Select WISE-KIRAN / Women Scientist Scheme (WOS-A or WOS-B)',
      'Upload academic credentials, career break affidavit, and proposal draft',
      'Submit application and track peer-review committee decision'
    ],
    officialUrl: 'https://dst.gov.in/scientific-programmes/scientific-engineering-research/women-scientists-programs',
    helplinePhone: '011-26590308',
    tags: ['Tech Return', 'Fellowship', 'STEM', 'Career Break', 'Engineering']
  },
  {
    id: 'scheme-pmmvy',
    name: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
    shortName: 'PMMVY Maternity Benefit',
    ministry: 'Ministry of Women and Child Development',
    category: 'MATERNITY_BENEFITS',
    level: 'CENTRAL',
    benefitAmount: '₹5,000 to ₹6,000 Direct Cash Benefit Transfer',
    benefitType: 'Direct Benefit Transfer',
    targetAudience: 'Pregnant and lactating mothers re-entering or planning transition to work',
    breakDurationAllowed: 'Any break duration during pregnancy and early child rearing',
    ageCriteria: '19 years and above',
    description: 'A maternity cash incentive scheme providing direct bank transfer to mothers to partly compensate for wage loss during early childbirth and ensure adequate nutrition, maternal rest, and health checkups.',
    keyBenefits: [
      '₹5,000 paid in installments directly into mother’s Aadhaar-seeded bank account for the first child',
      'Additional ₹6,000 incentive in a single installment for the birth of a second girl child under Mission Shakti',
      'Facilitates institutional delivery, infant vaccination, and maternal wellness',
      'Zero intermediaries via direct government DBT infrastructure'
    ],
    eligibilityCriteria: [
      'Pregnant women and lactating mothers for first and second live child',
      'Belonging to non-formal employment / private career returnees / families with annual income under ₹8 Lakh',
      'Beneficiary must register at the nearest Anganwadi Centre (AWC) or online citizen portal'
    ],
    requiredDocuments: [
      'Mother and Father Aadhaar Card copy',
      'Mother-Child Protection (MCP) card with antenatal checkup details',
      'Aadhaar-seeded bank passbook copy',
      'Child birth certificate (for later installment)'
    ],
    applicationSteps: [
      'Access the citizen portal at pmmvy.wcd.gov.in',
      'Authenticate with mobile OTP and Aadhaar',
      'Fill Form 1A/1B and upload MCP card scans',
      'Track DBT release directly in public bank account'
    ],
    officialUrl: 'https://pmmvy.wcd.gov.in',
    helplinePhone: '181 / 011-23382393',
    tags: ['Maternity', 'Cash Support', 'DBT', 'Childcare', 'Health']
  },
  {
    id: 'scheme-stand-up-india',
    name: 'Stand-Up India Scheme for Women Entrepreneurs',
    shortName: 'Stand-Up India',
    ministry: 'Ministry of Finance & SIDBI',
    category: 'ENTREPRENEURSHIP',
    level: 'CENTRAL',
    benefitAmount: '₹10 Lakh to ₹1 Crore Collateral-Free Composite Bank Loan',
    benefitType: 'Subsidized Loan',
    targetAudience: 'Women launching greenfield businesses, tech consultancies, manufacturing, or service firms',
    breakDurationAllowed: 'No restriction — ideal for women pivoting from corporate break to business',
    ageCriteria: '18 years and above',
    description: 'Enables women seeking career comeback through enterprise ownership to secure bank credit between ₹10 Lakhs and ₹1 Crore to set up new greenfield projects in services, digital tech, trading, or manufacturing.',
    keyBenefits: [
      'Composite loan covering both term loan (equipment/infrastructure) and working capital',
      'Interest rate is the lowest applicable rate of the bank for that category (Base Rate/MCLR + 3% + tenor premium)',
      'Repayable in 7 years with a maximum moratorium period of 18 months',
      'Handholding support through SIDBI Connect Centers and credit guarantee fund coverage'
    ],
    eligibilityCriteria: [
      'Exclusively for women enterprise founders (holding at least 51% stake & controlling interest)',
      'Enterprise must be a greenfield venture (first-time business or new subsidiary)',
      'Borrower should not be in default to any bank or financial institution'
    ],
    requiredDocuments: [
      'Identity & Address Proof (Aadhaar, PAN, Passport)',
      'Detailed Project Report (DPR) detailing business plan and financial projections',
      'Proof of business registration / Udyam MSME certificate',
      'Last 6 months bank statement'
    ],
    applicationSteps: [
      'Visit standupmitra.in portal and sign up as a Woman Entrepreneur',
      'Prepare project report or use automated financial report builder',
      'Select preferred scheduled commercial bank or lead bank branch',
      'Submit application and attend bank assessment interview'
    ],
    officialUrl: 'https://www.standupmitra.in',
    helplinePhone: '1800-180-1111',
    tags: ['Entrepreneurship', 'Funding', 'Business Loan', 'Startup', 'Comeback']
  },
  {
    id: 'scheme-maternity-act',
    name: 'Maternity Benefit (Amendment) Act 2017 & Crèche Mandate',
    shortName: 'Maternity Leave & Crèche Law',
    ministry: 'Ministry of Labour & Employment',
    category: 'LEGAL_RIGHTS',
    level: 'CENTRAL',
    benefitAmount: '26 Weeks Full Paid Leave + Mandatory Crèche in 50+ Employee Companies',
    benefitType: 'Statutory Mandate',
    targetAudience: 'Working women, mothers re-entering corporate employment, and adoptive mothers',
    breakDurationAllowed: 'Applicable during leave and upon immediate re-entry',
    ageCriteria: 'All working ages',
    description: 'Statutory legal rights protecting women from termination during career breaks for childbirth, granting 26 weeks paid leave, mandating on-site or neighborhood crèches, and permitting mutually agreed work-from-home provisions.',
    keyBenefits: [
      '26 weeks (182 calendar days) paid leave with 100% average daily wage',
      'Every establishment employing 50 or more employees MUST provide crèche facility within 500 meters',
      '4 daily visits permitted to the crèche including rest intervals for nursing mothers',
      'Legal option for Work-From-Home (WFH) if nature of work permits upon mutual employer agreement',
      'Strict legal prohibition on termination or dismissal during maternity leave'
    ],
    eligibilityCriteria: [
      'Employed for at least 80 days in the 12 months preceding expected delivery date',
      'Applies to all factories, mines, IT parks, shops, and corporate establishments with 10+ employees'
    ],
    requiredDocuments: [
      'Notice of maternity leave in writing to HR / employer',
      'Medical certificate from registered medical practitioner',
      'Child birth certificate upon delivery'
    ],
    applicationSteps: [
      'Submit Form B (Notice of claim for maternity benefit) to HR 7 weeks prior to expected date',
      'Receive paid wage disbursement as per regular payroll cycle',
      'Request flexible ramp-up or crèche facility access upon return date'
    ],
    officialUrl: 'https://labour.gov.in/women-labour-cells',
    helplinePhone: '1800-11-0031',
    tags: ['Legal Rights', 'Paid Leave', 'Creche', 'Work From Home', 'Protection']
  },
  {
    id: 'scheme-palna-creche',
    name: 'Mission Shakti - Palna (National Crèche Scheme)',
    shortName: 'Palna Crèche Scheme',
    ministry: 'Ministry of Women and Child Development',
    category: 'CHILDCARE',
    level: 'CENTRAL',
    benefitAmount: 'Safe, Subsidized Daycare + Infant Nutrition for 6mo to 6yrs',
    benefitType: 'Free Training & Certification',
    targetAudience: 'Working women and women seeking job interviews / skill courses after a career pause',
    breakDurationAllowed: 'Any break duration',
    ageCriteria: 'Children aged 6 months to 6 years',
    description: 'Under the revamped Mission Shakti, Palna provides community and workplace crèches for children of working and job-hunting women, offering 7.5 hours of daily safe care, age-appropriate play, nutritious meals, and health monitoring.',
    keyBenefits: [
      'Daily 7.5 hours comprehensive daycare facility (8:30 AM to 5:00 PM)',
      'Supplementary nutrition (hot cooked meals & morning snacks)',
      'Monthly growth monitoring, immunization tie-ups, and early childhood stimulation',
      'Extremely nominal or zero fee structure designed for women resuming employment'
    ],
    eligibilityCriteria: [
      'Open to women who are employed, self-employed, or actively enrolled in job training / returnship search',
      'Child aged between 6 months and 6 years'
    ],
    requiredDocuments: [
      'Mother Aadhaar and Employment/Course Enrollment Letter',
      'Child Birth Certificate and Immunization Record',
      'Address proof in jurisdiction area'
    ],
    applicationSteps: [
      'Locate the nearest Palna Crèche Center through the Anganwadi / District Child Protection Unit',
      'Submit child registration form with immunization card',
      'Obtain crèche admission pass for daily drop-off'
    ],
    officialUrl: 'https://wcd.nic.in/schemes/national-creche-scheme',
    helplinePhone: '1098 / 181',
    tags: ['Childcare', 'Daycare', 'Working Mothers', 'Infant Care', 'Mission Shakti']
  },
  {
    id: 'scheme-pmkvy-women',
    name: 'Pradhan Mantri Kaushal Vikas Yojana (PMKVY 4.0 - Women Special Batches)',
    shortName: 'PMKVY Upskilling for Returners',
    ministry: 'Ministry of Skill Development and Entrepreneurship (MSDE)',
    category: 'RESKILLING',
    level: 'CENTRAL',
    benefitAmount: '100% Free Industry Training + Assessment Fee Paid + ₹1,000 to ₹1,500 Stipend',
    benefitType: 'Free Training & Certification',
    targetAudience: 'Women looking to upskill in modern IT, Cloud, AI, and digital administration after a career gap',
    breakDurationAllowed: 'Any career gap',
    ageCriteria: '18 to 45 years',
    description: 'Offers completely free, industry-certified vocational and high-tech skilling batches across Cloud computing, Web Development, Data Entry, Digital Marketing, and Healthcare management with Recognition of Prior Learning (RPL).',
    keyBenefits: [
      'NSQF (National Skills Qualifications Framework) government certification valid pan-India',
      'Dedicated women batches with flexible morning and weekend schedules',
      'Post-placement support, resume workshops, and Rozgar Melas (job fairs)',
      'Direct monetary conveyance support / test assessment fees covered 100%'
    ],
    eligibilityCriteria: [
      'Indian women possessing basic school/college qualifications matching the course module',
      'Valid Aadhaar card and active bank account'
    ],
    requiredDocuments: [
      'Aadhaar Card',
      'Highest educational marksheet (10th/12th/Graduation)',
      'Bank passbook scan'
    ],
    applicationSteps: [
      'Register on skillindia.gov.in or pmkvyofficial.org',
      'Filter for Women Returnee batches or Special Project Centers',
      'Enroll in preferred course (e.g., Junior Software Developer, Web Designer)',
      'Complete 150-300 hours course and take NSQF certification exam'
    ],
    officialUrl: 'https://www.pmkvyofficial.org',
    helplinePhone: '088000-55555',
    tags: ['Free Courses', 'Upskilling', 'Certification', 'Tech Jobs', 'Skill India']
  },
  {
    id: 'scheme-meity-tide',
    name: 'TIDE 2.0 / MeitY Women Technologist Grant-in-Aid',
    shortName: 'MeitY Women in Deep Tech',
    ministry: 'Ministry of Electronics and Information Technology (MeitY)',
    category: 'ENTREPRENEURSHIP',
    level: 'CENTRAL',
    benefitAmount: 'Up to ₹7 Lakh Prototype Grant + ₹30,000 / month EiR Stipend',
    benefitType: 'Grant / Fellowship',
    targetAudience: 'Female techies and software engineers returning to build AI, IoT, Cloud, and Software IP',
    breakDurationAllowed: 'No break duration cap',
    ageCriteria: '21 years and above',
    description: 'Provides technical handholding, infrastructure access, lab facilities, and non-dilutive equity-free funding to women technologists returning from a pause to launch software, hardware, or AI startups.',
    keyBenefits: [
      'Entrepreneur-in-Residence (EiR) monthly stipend of ₹30,000 for up to 12 months',
      'Grant-in-Aid support up to ₹7,00,000 for building MVP and software prototyping',
      'Free high-speed cloud credits (AWS, Google Cloud, Azure) via affiliated incubators',
      'Direct mentorship from senior female CTOs and startup founders'
    ],
    eligibilityCriteria: [
      'Female citizen with technology background (B.Tech, MCA, MSc CS, or 2+ years software experience)',
      'Innovative product idea in AI, EdTech, MedTech, IoT, or Cyber Security'
    ],
    requiredDocuments: [
      'Pitch deck and MVP architecture document',
      'Resume demonstrating past software experience or degree',
      'Identity proof and PAN card'
    ],
    applicationSteps: [
      'Apply through partner TIDE 2.0 incubator (IIT, NIT, or IIM tech cells)',
      'Submit 5-slide concept presentation',
      'Pitch to screening panel and receive grant sanction letter'
    ],
    officialUrl: 'https://meitystartuphub.in',
    helplinePhone: '011-24301756',
    tags: ['Deep Tech', 'AI Grant', 'Startup', 'Software', 'Incubation']
  },
  {
    id: 'scheme-mudra-mahila',
    name: 'Pradhan Mantri Mudra Yojana (Mahila Udyami / Tarun & Kishor)',
    shortName: 'Mudra Mahila Loan',
    ministry: 'Ministry of Finance & PMMY',
    category: 'ENTREPRENEURSHIP',
    level: 'CENTRAL',
    benefitAmount: 'Up to ₹10 Lakh Collateral-Free Business Loan with 0.25% Interest Concession',
    benefitType: 'Subsidized Loan',
    targetAudience: 'Women launching boutique IT services, digital agencies, tuition centers, or retail ventures',
    breakDurationAllowed: 'Any break duration',
    ageCriteria: '18 years and above',
    description: 'Enables women restarting their independent financial journeys to secure collateral-free loans across three tiers: Shishu (up to ₹50,000), Kishor (₹50,000 to ₹5 Lakh), and Tarun (₹5 Lakh to ₹10 Lakh).',
    keyBenefits: [
      'Zero collateral or third-party guarantee required',
      '0.25% interest rate discount specially designated for female business owners',
      'Mudra Debit Card provided for immediate working capital liquidity',
      'Zero processing fees for Shishu and Kishor loans'
    ],
    eligibilityCriteria: [
      'Any female individual or enterprise owner engaged in services, trading, or micro-manufacturing',
      'Clear CIBIL track record without active defaults'
    ],
    requiredDocuments: [
      'Identity and Address Proof',
      'Business plan / quotation of equipment or software licenses to be purchased',
      'Bank account statement for previous 6 months'
    ],
    applicationSteps: [
      'Visit udyamimitra.in portal or any public sector bank branch',
      'Select PMMY category (Shishu, Kishor, or Tarun)',
      'Submit quotation and business registration details',
      'Loan sanctioned within 7-14 working days'
    ],
    officialUrl: 'https://www.mudra.org.in',
    helplinePhone: '1800-180-1111',
    tags: ['Micro Loan', 'Collateral Free', 'Self Employment', 'Mudra', 'Finance']
  },
  {
    id: 'scheme-step-women',
    name: 'Support to Training and Employment Programme for Women (STEP)',
    shortName: 'STEP Livelihood Scheme',
    ministry: 'Ministry of Women and Child Development',
    category: 'RESKILLING',
    level: 'CENTRAL',
    benefitAmount: '100% Free Skill Training + Linkages to Self-Help Groups & Cooperative Employment',
    benefitType: 'Free Training & Certification',
    targetAudience: 'Marginalized and returnee women seeking practical sustainable skills in modern craft and services',
    breakDurationAllowed: 'Any break duration',
    ageCriteria: '16 years and above',
    description: 'Provides competency-based training in emerging trades, technical services, food processing, IT literacy, and modern crafts to ensure women achieve sustainable, dignified income generation.',
    keyBenefits: [
      'Government grants cover training costs, raw materials, and instructor stipends up to 90%',
      'Direct linkage with cooperatives, MSMEs, and e-commerce vendor accounts',
      'Childcare support arranged at training locations during instructional hours',
      'Financial literacy, digital banking, and market linkage workshops included'
    ],
    eligibilityCriteria: [
      'Women in rural, semi-urban, or urban clusters looking to restart earning',
      'Annual household income criteria as per state guidelines'
    ],
    requiredDocuments: [
      'Aadhaar card copy',
      'Income declaration certificate',
      'Passport size photographs'
    ],
    applicationSteps: [
      'Apply through recognized implementing NGOs, state corporations, or district women welfare offices',
      'Attend batch orientation and skill assessment',
      'Receive completion certificate and market onboarding'
    ],
    officialUrl: 'https://wcd.nic.in/schemes/support-training-and-employment-programme-women-step',
    helplinePhone: '011-23381611',
    tags: ['Livelihood', 'Vocational', 'MSME', 'Empowerment', 'STEP']
  },
  {
    id: 'scheme-global-stem',
    name: 'STEM Returners & Re-entry International Vouchers',
    shortName: 'Global STEM Returner Program',
    ministry: 'Global Career Comeback Alliance & Tech Returners Network',
    category: 'RESKILLING',
    level: 'GLOBAL',
    benefitAmount: 'Paid 12-to-16 Week Transition Fellowships + Mentorship Allowance',
    benefitType: 'Grant / Fellowship',
    targetAudience: 'Software engineers, data scientists, and QA analysts returning after 1+ year break to global firms',
    breakDurationAllowed: '1 to 10+ years career break',
    ageCriteria: 'All ages',
    description: 'International benchmark program facilitating paid transitional returnships with remote/hybrid flexibility across multinational tech enterprises, offering 1-on-1 career coaching, tech refreshers, and direct conversion to full-time roles.',
    keyBenefits: [
      'Market-rate paid stipend throughout the 12-16 week ramp-up period',
      '96% permanent employment conversion rate among completed cohorts',
      'Tailored upskilling in modern Git, CI/CD, React, TypeScript, and AWS cloud',
      'No penalty for long career breaks—the break is celebrated as transferable experience'
    ],
    eligibilityCriteria: [
      'Prior professional experience in IT, Software, Engineering, or Data before break',
      'Minimum career pause of 12 months',
      'Readiness to commit to 25-40 hours per week of remote or hybrid engagement'
    ],
    requiredDocuments: [
      'Updated Resume / Career Gap Passport',
      'LinkedIn profile or portfolio repository',
      'Statement of intent explaining return motivations'
    ],
    applicationSteps: [
      'Browse matching returnship cohorts on Career Bridge or STEM Returners portal',
      'Submit Career Gap Passport with 1-click verification',
      'Participate in supportive conversation-style technical interview (no trick questions)',
      'Begin paid cohort with assigned mentor'
    ],
    officialUrl: 'https://www.stemreturners.com',
    helplinePhone: '+44 2382 026210',
    tags: ['Remote', 'Returnship', 'Tech Jobs', 'Global', 'Coaching']
  }
];

// GET /api/schemes - List government schemes with search and category filters
router.get('/', (req: Request, res: Response) => {
  try {
    const { category, level, q } = req.query;

    let results = [...SCHEMES_DATABASE];

    if (category && category !== 'ALL') {
      results = results.filter(
        (s) => s.category.toUpperCase() === String(category).toUpperCase()
      );
    }

    if (level && level !== 'ALL') {
      results = results.filter(
        (s) => s.level.toUpperCase() === String(level).toUpperCase()
      );
    }

    if (q) {
      const queryStr = String(q).toLowerCase();
      results = results.filter(
        (s) =>
          s.name.toLowerCase().includes(queryStr) ||
          s.shortName.toLowerCase().includes(queryStr) ||
          s.description.toLowerCase().includes(queryStr) ||
          s.ministry.toLowerCase().includes(queryStr) ||
          s.tags.some((t) => t.toLowerCase().includes(queryStr))
      );
    }

    res.json({ schemes: results, total: results.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch government schemes' });
  }
});

// GET /api/schemes/categories - Category breakdown and count
router.get('/categories', (req: Request, res: Response) => {
  try {
    const counts: Record<string, number> = {};
    for (const scheme of SCHEMES_DATABASE) {
      counts[scheme.category] = (counts[scheme.category] || 0) + 1;
    }
    res.json({ categories: counts, total: SCHEMES_DATABASE.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch categories' });
  }
});

// GET /api/schemes/:id - Get single scheme details
router.get('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const scheme = SCHEMES_DATABASE.find((s) => s.id === id);

    if (!scheme) {
      return res.status(404).json({ error: 'Government scheme not found' });
    }

    res.json({ scheme });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch scheme' });
  }
});

// POST /api/schemes/check-eligibility - Evaluate user profile against schemes
router.post('/check-eligibility', (req: Request, res: Response) => {
  try {
    const { breakReason, breakDurationYears, targetGoal, hasChildrenUnder6, qualifications } = req.body;

    const scoredSchemes = SCHEMES_DATABASE.map((scheme) => {
      let score = 60; // baseline match
      const matchedReasons: string[] = [];

      // Break duration match
      const breakNum = parseFloat(breakDurationYears) || 2;
      if (breakNum >= 1) {
        score += 15;
        matchedReasons.push(`Meets minimum career pause threshold (${breakNum} years break)`);
      }

      // Goal match
      if (targetGoal === 'TECH_CAREER' && (scheme.category === 'RESKILLING' || scheme.id.includes('wise') || scheme.id.includes('global'))) {
        score += 25;
        matchedReasons.push('Directly aligns with your goal of re-entering tech & software development');
      } else if (targetGoal === 'ENTREPRENEURSHIP' && scheme.category === 'ENTREPRENEURSHIP') {
        score += 25;
        matchedReasons.push('Tailored for women launching independent enterprises or consultancies');
      } else if (targetGoal === 'CHILDCARE' && (scheme.category === 'CHILDCARE' || scheme.category === 'MATERNITY_BENEFITS')) {
        score += 25;
        matchedReasons.push('Designed for families needing infant/toddler daycare and nutrition backing');
      }

      // Child age check
      if (hasChildrenUnder6 && (scheme.category === 'CHILDCARE' || scheme.id === 'scheme-palna-creche' || scheme.id === 'scheme-maternity-act')) {
        score += 20;
        matchedReasons.push('You have young child(ren) eligible for mandated daycare & crèche support');
      }

      // Qualification
      if (qualifications?.toLowerCase().includes('tech') || qualifications?.toLowerCase().includes('eng') || qualifications?.toLowerCase().includes('science')) {
        if (scheme.id === 'scheme-wise-kiran' || scheme.id === 'scheme-meity-tide') {
          score += 20;
          matchedReasons.push('Your STEM / Technical educational background qualifies for premier fellowship grants');
        }
      }

      const matchPercent = Math.min(score, 98);
      return {
        scheme,
        matchPercent,
        matchedReasons: matchedReasons.length > 0 ? matchedReasons : ['Open to all eligible career returnees'],
        isHighMatch: matchPercent >= 80,
      };
    });

    scoredSchemes.sort((a, b) => b.matchPercent - a.matchPercent);

    res.json({
      matches: scoredSchemes,
      topRecommendation: scoredSchemes[0],
      totalEvaluated: scoredSchemes.length,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to check scheme eligibility' });
  }
});

export default router;
