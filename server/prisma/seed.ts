import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Initializing Career Bridge MySQL database with fresh startup & reference catalog data...');

  const adminPassword = await bcrypt.hash('Admin@2026!', 10);

  // 1. Seed initial Platform Administrator account (idempotent)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@careerbridge.org' },
    update: {
      role: 'ADMIN',
      status: 'ACTIVE',
    },
    create: {
      email: 'admin@careerbridge.org',
      password: adminPassword,
      role: 'ADMIN',
      status: 'ACTIVE',
      profile: {
        create: {
          fullName: 'Career Bridge Administrator',
          headline: 'Platform Operations & Verification Administrator',
          bio: 'Official system administrator account for Career Bridge moderation, recruiter verification, and support ticket resolution.',
          lifeSituation: 'CAREER_BREAK_RETURN',
          preferredLocation: 'India (Remote)',
          readinessScore: 100,
          profileVisibility: 'PRIVATE',
          consentAccepted: true,
        },
      },
    },
  });

  console.log(`✅ Admin ready: ${admin.email} (temporary password: Admin@2026!)`);

  // 2. Seed Reference Courses (if empty)
  if ((await prisma.course.count()) === 0) {
    await prisma.course.createMany({
      data: [
        {
          title: 'Modern React & TypeScript for Returners',
          description:
            'Bridge the gap between older frontend libraries and contemporary React 18+ patterns, functional components, hooks, and TypeScript typing.',
          category: 'Tech',
          difficulty: 'Intermediate',
          duration: '4 weeks (3 hrs/week)',
          provider: 'Career Bridge Academy',
          isFree: true,
          url: 'https://react.dev/learn',
          targetRoles: 'Frontend Developer, Full Stack Developer',
          tags: 'React, TypeScript, State Management, Vite',
        },
        {
          title: 'Agile Team Workflows & Async Tools',
          description:
            'Master modern collaboration tools including Jira, GitHub project boards, Slack etiquette, and asynchronous product standups.',
          category: 'Leadership',
          difficulty: 'Beginner',
          duration: '2 weeks (2 hrs/week)',
          provider: 'Atlassian University',
          isFree: true,
          url: 'https://www.atlassian.com/agile',
          targetRoles: 'Product Manager, QA Engineer, Developer',
          tags: 'Agile, Scrum, Remote Work, Jira',
        },
        {
          title: 'Full-Stack Node.js & MySQL Architecture',
          description:
            'Refresh backend engineering fundamentals with Express, Prisma ORM, relational databases, and secure JWT authentication.',
          category: 'Tech',
          difficulty: 'Advanced',
          duration: '6 weeks (4 hrs/week)',
          provider: 'Career Bridge Academy',
          isFree: true,
          url: 'https://www.prisma.io/docs',
          targetRoles: 'Full Stack Developer, Backend Developer',
          tags: 'Node.js, Express, MySQL, Prisma, APIs',
        },
        {
          title: 'Confidence, Executive Presence & Gap Pitching',
          description:
            'Transform interview anxiety into quiet confidence. Learn how to address employment gaps compellingly and advocate for workplace flexibility.',
          category: 'Communication',
          difficulty: 'Beginner',
          duration: '2 weeks (1.5 hrs/week)',
          provider: 'Career Bridge Mentoring',
          isFree: true,
          url: 'https://grow.google/certificates/interview-warmup/',
          targetRoles: 'All Returners',
          tags: 'Interviews, Salary Negotiation, Confidence',
        },
        {
          title: 'Data Analysis Essentials with SQL & Python',
          description:
            'Hands-on practical business intelligence and exploratory data analysis using SQL window functions, Pandas, and data storytelling.',
          category: 'Data & AI',
          difficulty: 'Intermediate',
          duration: '5 weeks (3 hrs/week)',
          provider: 'freeCodeCamp',
          isFree: true,
          url: 'https://www.freecodecamp.org/learn/data-analysis-with-python/',
          targetRoles: 'Data Analyst, Business Analyst',
          tags: 'SQL, Python, Analytics, Dashboards',
        },
        {
          title: 'AI Productivity & Assisted Coding Workflows',
          description:
            'Harness modern AI developer tools, automated code reviews, and structured prompting to upskill faster.',
          category: 'Tech',
          difficulty: 'Beginner',
          duration: '3 weeks (2 hrs/week)',
          provider: 'DeepLearning.AI',
          isFree: true,
          url: 'https://www.deeplearning.ai/short-courses/',
          targetRoles: 'Software Engineer, QA Engineer, Product Manager',
          tags: 'AI, Generative AI, Prompt Engineering, Productivity',
        },
      ],
    });
    console.log('✅ Reference Course catalog seeded');
  }

  // 3. Seed Reference Learning Resources Catalog (replaces Supabase learning_resources table)
  if ((await prisma.learningResource.count()) === 0) {
    await prisma.learningResource.createMany({
      data: [
        {
          title: 'React Official Interactive Documentation & Learn Track',
          skill: 'React',
          category: 'Frontend Development',
          platform: 'React.dev',
          description:
            'Official component-first curriculum covering Thinking in React, hooks, state management, and modern UI composition.',
          resource_type: 'Documentation',
          difficulty: 'Beginner',
          resource_url: 'https://react.dev/learn',
          is_free: true,
        },
        {
          title: 'TypeScript Handbook for JavaScript Engineers',
          skill: 'TypeScript',
          category: 'Frontend Development',
          platform: 'Microsoft Learn / TypeScript',
          description:
            'Step-by-step guide to static typing, interfaces, generics, and type-safe API integrations.',
          resource_type: 'Article',
          difficulty: 'Intermediate',
          resource_url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
          is_free: true,
        },
        {
          title: 'SQL Bolt Interactive Database Exercises',
          skill: 'SQL',
          category: 'Data & Analytics',
          platform: 'SQLBolt',
          description:
            'Interactive SQL lessons covering SELECT, JOINs, aggregations, and schema design directly in the browser.',
          resource_type: 'Course',
          difficulty: 'Beginner',
          resource_url: 'https://sqlbolt.com/',
          is_free: true,
        },
        {
          title: 'Google Data Analytics & Career Readiness Certificate Prep',
          skill: 'Data Analysis',
          category: 'Data & Analytics',
          platform: 'Coursera',
          description:
            'Structured spreadsheets, SQL, Tableau, and stakeholder data visualization foundation for career returners.',
          resource_type: 'Course',
          difficulty: 'Beginner',
          resource_url: 'https://grow.google/certificates/data-analytics/',
          is_free: false,
        },
        {
          title: 'Playwright End-to-End Test Automation Tutorial',
          skill: 'QA Automation',
          category: 'Quality Assurance',
          platform: 'Playwright Docs',
          description:
            'Modern browser testing across Chromium, Firefox, and WebKit with reliable locators and CI integration.',
          resource_type: 'Documentation',
          difficulty: 'Intermediate',
          resource_url: 'https://playwright.dev/docs/intro',
          is_free: true,
        },
        {
          title: 'Product Management & Agile Delivery Playbook',
          skill: 'Product Management',
          category: 'Product & Leadership',
          platform: 'Atlassian Coach',
          description:
            'Practical roadmapping, sprint rituals, OKRs, and cross-functional prioritization for returning product leads.',
          resource_type: 'Video',
          difficulty: 'Intermediate',
          resource_url: 'https://www.atlassian.com/agile/product-management',
          is_free: true,
        },
        {
          title: 'CS50x Introduction to Computer Science',
          skill: 'Algorithms & Python',
          category: 'Computer Science',
          platform: 'Harvard edX',
          description:
            'Foundational computer science refresher spanning C, Python, SQL, and web application engineering.',
          resource_type: 'Video',
          difficulty: 'Beginner',
          resource_url: 'https://cs50.harvard.edu/x/',
          is_free: true,
        },
        {
          title: 'Interview Warmup & Career Gap Storytelling Studio',
          skill: 'Interview Preparation',
          category: 'Career Readiness',
          platform: 'Grow with Google',
          description:
            'Interactive practice questions to articulate your career break strengths cleanly and calmly.',
          resource_type: 'Course',
          difficulty: 'Beginner',
          resource_url: 'https://grow.google/certificates/interview-warmup/',
          is_free: true,
        },
      ],
    });
    console.log('✅ Reference LearningResource catalog seeded');
  }

  // 4. Seed Reference Support Resources (helplines & verified directories)
  if ((await prisma.supportResource.count()) === 0) {
    await prisma.supportResource.createMany({
      data: [
        {
          title: 'National Commission for Women — Maternity Benefit & Workplace Rights',
          category: 'WORK_LIFE_BALANCE',
          description:
            'Official guidance on paid maternity leave, crèche entitlements under the Maternity Benefit (Amendment) Act, and workplace re-entry protections.',
          providerName: 'Ministry of Women & Child Development (India)',
          location: 'Online / Nationwide',
          contactInfo: 'Women Helpline: 181 | NCW: +91-11-26942369',
          externalUrl: 'https://wcd.gov.in/',
          isVerified: true,
        },
        {
          title: 'Pradhan Mantri Matru Vandana Yojana (PMMVY) Helpline Directory',
          category: 'HEALTHCARE',
          description:
            'Direct maternity cash benefit support and antenatal registration assistance through Anganwadi and accredited public health centers.',
          providerName: 'Government of India — MoWCD',
          location: 'Online / Nationwide',
          contactInfo: 'PMMVY Helpline: 14408 | Janani Shishu Suraksha: 104',
          externalUrl: 'https://pmmvy.wcd.gov.in/',
          isVerified: true,
        },
        {
          title: 'Tele-MANAS Perinatal & Maternal Mental Wellbeing Helpline',
          category: 'MENTAL_WELLBEING',
          description:
            '24x7 confidential mental health counseling supporting expectant mothers, postpartum transition, and return-to-work anxiety.',
          providerName: 'Ministry of Health & Family Welfare (NIMHANS)',
          location: 'Online / Nationwide',
          contactInfo: 'Toll-Free 24/7: 14416 or 1800-891-4416',
          externalUrl: 'https://telemanas.mohfw.gov.in/',
          isVerified: true,
        },
        {
          title: 'Palna National Creche & Verified Employer Childcare Directory',
          category: 'CHILDCARE',
          description:
            'Standards and accredited early childhood care centers supporting working mothers and returning professionals.',
          providerName: 'Mission Shakti / Palna Scheme',
          location: 'Online / Nationwide',
          contactInfo: 'Childline Emergency: 1098',
          externalUrl: 'https://missionshakti.wcd.gov.in/',
          isVerified: true,
        },
      ],
    });
    console.log('✅ Reference SupportResource catalog seeded');
  }

  // 5. Seed Verified Partner Maternity Healthcare Facilities
  if ((await prisma.healthcareFacility.count()) === 0) {
    await prisma.healthcareFacility.createMany({
      data: [
        {
          name: 'Cloudnine Maternity & Multi-Specialty Hospital',
          facilityType: 'HOSPITAL',
          location: '#1533, 9th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru',
          city: 'Bengaluru',
          specialties: 'High-Risk Obstetrics, Level III NICU, Fetal Diagnostics, 4D Ultrasound, Lactation Support',
          phone: '+91 80 4966 6900',
          emergencyPhone: '1066 (24/7 Obstetric SOS)',
          websiteUrl: 'https://www.cloudninecare.com',
          appointmentUrl: 'https://www.cloudninecare.com/book-appointment',
          distanceEstimate: '3.4 km',
          rating: 4.9,
          isVerified: true,
          isActive: true,
        },
        {
          name: 'Apollo Cradle & Children’s Hospital',
          facilityType: 'HOSPITAL',
          location: 'No. 58, 5th Cross, 18th Main, 6th Block, Koramangala, Bengaluru',
          city: 'Bengaluru',
          specialties: 'Painless Labor & Delivery, High-Risk Pregnancy Care, Level III NICU, Postnatal Physiotherapy',
          phone: '+91 80 4424 4424',
          emergencyPhone: '1066',
          websiteUrl: 'https://www.apollocradle.com',
          appointmentUrl: 'https://www.apollocradle.com/appointments',
          distanceEstimate: '5.1 km',
          rating: 4.8,
          isVerified: true,
          isActive: true,
        },
        {
          name: 'Rainbow Children’s Hospital & BirthRight Centre',
          facilityType: 'HOSPITAL',
          location: 'Survey No. 8/5, Marathahalli - Sarjapur Outer Ring Road, Kadubeesanahalli, Bengaluru',
          city: 'Bengaluru',
          specialties: 'Fetal Medicine, Perinatology, Level IV Quaternary NICU, Pre-Conception Genetic Counseling',
          phone: '+91 80 4242 5000',
          emergencyPhone: '1800 2122',
          websiteUrl: 'https://www.rainbowhospitals.in',
          appointmentUrl: 'https://www.rainbowhospitals.in/book-appointment',
          distanceEstimate: '6.8 km',
          rating: 4.85,
          isVerified: true,
          isActive: true,
        },
        {
          name: 'Fortis La Femme Centre for Women',
          facilityType: 'MATERNITY_CENTER',
          location: 'No. 62, Richmond Road, Behind Sacred Heart Church, Bengaluru',
          city: 'Bengaluru',
          specialties: 'Boutique Birthing Suites, Midwifery-Led Care, Postpartum Mental Wellness, Lactation Consultation',
          phone: '+91 80 6621 4444',
          emergencyPhone: '+91 80 6621 4000',
          websiteUrl: 'https://www.fortishealthcare.com',
          appointmentUrl: 'https://www.fortishealthcare.com/book-appointment',
          distanceEstimate: '4.2 km',
          rating: 4.75,
          isVerified: true,
          isActive: true,
        },
        {
          name: 'Fernandez Hospital Stork Home',
          facilityType: 'HOSPITAL',
          location: 'Plot No. 769, Road No. 44, Jubilee Hills, Hyderabad',
          city: 'Hyderabad',
          specialties: 'Natural Birthing, Kangaroo Mother Care, Perinatal Mental Health, Kangaroo Ward',
          phone: '+91 40 4063 2000',
          emergencyPhone: '+91 40 4063 2108',
          websiteUrl: 'https://www.fernandez.foundation',
          appointmentUrl: 'https://www.fernandez.foundation/appointment',
          distanceEstimate: '7.5 km',
          rating: 4.9,
          isVerified: true,
          isActive: true,
        },
        {
          name: 'Surya Hospitals Women & Child Care',
          facilityType: 'HOSPITAL',
          location: '101, Khira Industrial Estate, SV Road, Santacruz West, Mumbai',
          city: 'Mumbai',
          specialties: 'High Risk Obstetrics, Advance Fetal Echo, NICU Level III, Fertility Support',
          phone: '+91 22 6153 8989',
          emergencyPhone: '+91 22 6153 8900',
          websiteUrl: 'https://suryahospitals.com',
          appointmentUrl: 'https://suryahospitals.com/book-appointment',
          distanceEstimate: '8.0 km',
          rating: 4.8,
          isVerified: true,
          isActive: true,
        },
      ],
    });
    console.log('✅ Verified HealthcareFacility catalog seeded');
  }

  console.log('🎉 Fresh MySQL initialization completed (zero fake candidates, jobs, or posts seeded).');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
