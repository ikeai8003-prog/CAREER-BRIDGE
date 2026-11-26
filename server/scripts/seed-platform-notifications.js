const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const crypto = require('crypto');

async function seed() {
  console.log('Seeding platform-specific notifications...');

  // Identify users for all 6 platforms
  const adminUser = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const hospitalUser = await prisma.user.findFirst({ where: { role: { in: ['HOSPITAL_ADMIN', 'DOCTOR'] } } });
  const pregnantUser = await prisma.user.findFirst({ where: { role: 'RETURNER', profile: { lifeSituation: 'PREGNANT' } } });
  const maternityUser = await prisma.user.findFirst({ where: { role: 'RETURNER', profile: { lifeSituation: 'MATERNITY_LEAVE' } } });
  let placedUser = await prisma.user.findFirst({ where: { role: 'RETURNER', profile: { isPlaced: true } } });
  const careerBreakUser = await prisma.user.findFirst({
    where: { role: 'RETURNER', profile: { isPlaced: false, lifeSituation: { notIn: ['PREGNANT', 'MATERNITY_LEAVE'] } } }
  });

  // Also check demo users specifically so demo logins have rich notifications
  const demoUsers = await prisma.user.findMany({
    where: {
      email: {
        in: [
          'ananya.rao@example.com',
          'meera.patel@example.com',
          'priya.sharma@example.com',
          'admin@careerbridge.org',
          'admin.elena@careerbridge.org',
          'hospital.care@careerbridge.org',
          'hospb.d99c99f6@example.com',
          'careerbreak.ticket.test@careerbridge.org',
          'ritu.return@example.com'
        ]
      }
    },
    include: { profile: true }
  });

  console.log('Key users identified:');
  console.log('Admin:', adminUser?.email);
  console.log('Hospital:', hospitalUser?.email);
  console.log('Pregnant:', pregnantUser?.email);
  console.log('Maternity:', maternityUser?.email);
  console.log('Placed:', placedUser?.email);
  console.log('Career Break:', careerBreakUser?.email);

  // Platform Notification Definitions
  const platformNotifs = {
    PREGNANT: [
      {
        category: 'Pregnancy Health',
        title: 'Weekly Maternal Health Snapshot (Week 24)',
        message: 'Your second trimester glucose and blood pressure parameters remain within normal target thresholds. Next routine scan scheduled in 4 weeks.',
        type: 'HEALTH',
        referenceId: 'health-w24-check',
        isRead: false,
        hoursAgo: 1,
      },
      {
        category: 'Appointments',
        title: 'Antenatal Ultrasound Appointment Confirmed',
        message: 'Anomaly scan confirmed for tomorrow at 10:30 AM with Dr. Sunita Rao at Cloudnine Maternity Hospital.',
        type: 'APPOINTMENT',
        referenceId: 'appt-antenatal-001',
        isRead: false,
        hoursAgo: 4,
      },
      {
        category: 'Hospital Messages',
        title: 'Doctor Note from Dr. Meera Nambiar',
        message: 'Please review your thyroid panel results uploaded to your health profile. Maintain current medication dosage until next visit.',
        type: 'MESSAGE',
        referenceId: 'msg-dr-001',
        isRead: true,
        hoursAgo: 12,
      },
      {
        category: 'Medications',
        title: 'Daily Prenatal Vitamin & Iron Reminder',
        message: 'Reminder: Take Elemental Iron (100mg) and Calcium Carbonate (500mg) after your evening snack. Maintain hydration.',
        type: 'MEDICATION',
        referenceId: 'med-iron-001',
        isRead: false,
        hoursAgo: 6,
      },
      {
        category: 'Diet Plans',
        title: 'Nutritionist Diet Plan Updated for Trimester 2',
        message: 'Dr. Priya (Nutritionist) updated your high-protein, folate-rich meal guide with seasonal pulses, fresh greens, and walnut snack routine.',
        type: 'DIET',
        referenceId: 'diet-t2-plan',
        isRead: true,
        hoursAgo: 24,
      },
      {
        category: 'Medical Reports',
        title: 'Fetal Biometry Report Ready for Download',
        message: 'Your 20-week target scan report and verified radiologist Doppler analysis has been uploaded and encrypted to your health records.',
        type: 'REPORT',
        referenceId: 'report-fetal-bio',
        isRead: false,
        hoursAgo: 30,
      },
      {
        category: 'Pregnancy Updates',
        title: 'Welcome to Gestational Week 24 Milestone',
        message: 'Baby can now hear your voice and baby kicks are becoming coordinated. Explore relaxation and breathing exercises in the Maternal Journey tracker.',
        type: 'JOURNEY',
        referenceId: 'update-gw-24',
        isRead: true,
        hoursAgo: 48,
      },
    ],

    MATERNITY_LEAVE: [
      {
        category: 'Leave Applications',
        title: 'Maternity Leave Extension Request Submitted',
        message: 'Your statutory maternity leave request for 26 weeks has been logged with HR reference ML-2026-9812.',
        type: 'LEAVE',
        referenceId: 'leave-req-9812',
        isRead: false,
        hoursAgo: 2,
      },
      {
        category: 'Leave Approval',
        title: 'Formal Leave Schedule Approved by HR Director',
        message: 'Your 26-week paid maternity benefit under Section 5(3) of Maternity Benefit Act 2017 has been formally authorized by HR Operations.',
        type: 'APPROVAL',
        referenceId: 'leave-appr-001',
        isRead: true,
        hoursAgo: 8,
      },
      {
        category: 'HR Messages',
        title: 'HR People Partner Check-In Message',
        message: 'Hello from Talent Operations! We hope you and your newborn are resting well. Please let us know if you need any adjustments to your employee medical insurance.',
        type: 'HR',
        referenceId: 'hr-msg-001',
        isRead: false,
        hoursAgo: 16,
      },
      {
        category: 'Salary & Benefits',
        title: 'Full Monthly Maternity Benefit Disbursed',
        message: 'Your monthly paid maternity wage of ₹85,000 has been credited to your registered bank account with standard tax deduction statement.',
        type: 'FINANCE',
        referenceId: 'pay-maternity-nov',
        isRead: false,
        hoursAgo: 20,
      },
      {
        category: 'Leave Balance',
        title: 'Maternity Leave Balance: 14 Weeks Remaining',
        message: 'You have completed 12 weeks of statutory leave. 14 weeks remaining before your planned return date. Track your recovery milestones in the planner.',
        type: 'BALANCE',
        referenceId: 'bal-mat-14w',
        isRead: true,
        hoursAgo: 36,
      },
      {
        category: 'Return-to-Work',
        title: 'Return-to-Work Flexibility Discussion Scheduled',
        message: 'Your manager has scheduled a phased return discussion to review hybrid workdays and creche accommodations under Section 11A.',
        type: 'RETURN',
        referenceId: 'rtw-meeting-001',
        isRead: false,
        hoursAgo: 50,
      },
      {
        category: 'Company Updates',
        title: 'Company Quarterly All-Hands & Parental Policy Upgrades',
        message: 'Company parental benefits policy now includes ₹15,000 monthly creche allowance and optional 6-month reduced-hour transition.',
        type: 'COMPANY',
        referenceId: 'comp-policy-upg',
        isRead: true,
        hoursAgo: 72,
      },
    ],

    CAREER_BREAK: [
      {
        category: 'Job Opportunities',
        title: 'New Senior React & Node.js Returnship Matching Your Profile',
        message: 'InnoTech Solutions posted a 6-month returnship for full-stack engineers returning after a career break with flexible hybrid hours.',
        type: 'JOB',
        referenceId: 'job-return-001',
        isRead: false,
        hoursAgo: 1,
      },
      {
        category: 'Course Recommendations',
        title: 'Recommended: Cloud-Native Microservices with Spring Boot',
        message: 'Based on your target role as Technical Architect, this accredited 4-week refresher boosts your gap passport score by 15 points.',
        type: 'COURSE',
        referenceId: 'course-spring-001',
        isRead: false,
        hoursAgo: 5,
      },
      {
        category: 'Skill Development',
        title: 'AI Engineering Skill Badge Completed',
        message: 'Congratulations! You completed the Prompt Engineering & Agentic Workflow assessment. The badge is now verified on your Career Gap Passport.',
        type: 'SKILL',
        referenceId: 'badge-ai-eng',
        isRead: true,
        hoursAgo: 14,
      },
      {
        category: 'Resume Updates',
        title: 'Career Gap Passport Verification: Level 3 Silver',
        message: 'Your continuous learning and volunteer leadership entries have been verified. Recruiters can now view your complete returner timeline.',
        type: 'PASSPORT',
        referenceId: 'passport-l3-verified',
        isRead: false,
        hoursAgo: 18,
      },
      {
        category: 'Career Assessment',
        title: 'AI Career Coach Readiness Score: 88/100',
        message: 'Your mock interview analysis highlighted strong system design articulation. Recommended focus: practice concurrency and cache invalidation.',
        type: 'ASSESSMENT',
        referenceId: 'assess-ai-88',
        isRead: true,
        hoursAgo: 26,
      },
      {
        category: 'Interviews',
        title: 'Technical Round 1 Scheduled with TechCorp',
        message: 'Your video interview with Principal Architect at TechCorp is scheduled for Friday at 3:00 PM IST.',
        type: 'INTERVIEW',
        referenceId: 'interview-tc-001',
        isRead: false,
        hoursAgo: 32,
      },
      {
        category: 'Recruiter Messages',
        title: 'Message from Sarah Jenkins (Lead Talent Partner)',
        message: 'Hi Priya, we were deeply impressed by your open-source projects on your Gap Passport. We would love to discuss our Staff Engineer opening.',
        type: 'RECRUITER',
        referenceId: 'recruiter-msg-001',
        isRead: false,
        hoursAgo: 40,
      },
      {
        category: 'Returnships',
        title: 'Applications Open: Goldman Sachs Returnship Program',
        message: 'Applications are now open for the 2027 Career Restart cohort. Exclusive mentorship, refresher bootcamps, and direct conversion to full-time roles.',
        type: 'RETURNSHIP',
        referenceId: 'returnship-gs-2027',
        isRead: true,
        hoursAgo: 60,
      },
    ],

    PLACED_EMPLOYEE: [
      {
        category: 'Job Applications',
        title: 'Senior Solutions Architect Application Accepted',
        message: 'Your formal employment transition paperwork has been accepted and filed with Enterprise Partner Systems.',
        type: 'APPLICATION',
        referenceId: 'app-accepted-001',
        isRead: true,
        hoursAgo: 2,
      },
      {
        category: 'Interviews',
        title: 'Post-Placement Manager Feedback Logged',
        message: 'Your hiring manager completed the 30-day onboarding feedback review with top ratings in cross-functional collaboration.',
        type: 'INTERVIEW',
        referenceId: 'review-30d-mgr',
        isRead: false,
        hoursAgo: 6,
      },
      {
        category: 'Recruiter Messages',
        title: 'Alumni Ambassador Invitation from CareerBridge',
        message: 'You have been selected as a CareerBridge Alumni Spotlight Leader! Share your journey to inspire women preparing for career restarts.',
        type: 'RECRUITER',
        referenceId: 'alumni-invite-001',
        isRead: false,
        hoursAgo: 12,
      },
      {
        category: 'Referrals',
        title: 'Referral Bonus Disbursed: ₹25,000 Credited',
        message: 'Your referral Kavita Rao has completed 90 days at InnovateTech. Your referral bonus has been processed to your payroll.',
        type: 'REFERRAL',
        referenceId: 'ref-bonus-25k',
        isRead: false,
        hoursAgo: 20,
      },
      {
        category: 'Offer Letters',
        title: 'Confirmed Offer Letter Archival Copy',
        message: 'Your countersigned permanent offer letter and equity grant schedule is archived in your CareerBridge Placement vault.',
        type: 'OFFER',
        referenceId: 'offer-signed-vault',
        isRead: true,
        hoursAgo: 30,
      },
      {
        category: 'Onboarding',
        title: 'Enterprise Security & SOC2 Compliance Completed',
        message: 'All workplace IT security, SSO keys, and remote laptop configurations have been verified by DevOps Security.',
        type: 'ONBOARDING',
        referenceId: 'onboard-soc2-ok',
        isRead: true,
        hoursAgo: 42,
      },
      {
        category: 'Training',
        title: 'Executive Leadership & Mentorship Workshop',
        message: 'Enrolled in Leadership Transition Series: Managing Distributed Engineering Teams. Session starts next Tuesday.',
        type: 'TRAINING',
        referenceId: 'training-lead-001',
        isRead: false,
        hoursAgo: 54,
      },
      {
        category: 'Workplace Updates',
        title: 'Annual Performance & Appraisal Cycle Kickoff',
        message: 'HR has launched the Q4 self-appraisal portal. Complete your accomplishments summary by December 15th.',
        type: 'WORKPLACE',
        referenceId: 'workplace-q4-eval',
        isRead: true,
        hoursAgo: 70,
      },
    ],

    HOSPITAL: [
      {
        category: 'Patient Registrations',
        title: 'New Antenatal Patient Registration: UHID CB-HYD-4412',
        message: 'Patient Priya Sharma (28 weeks, G2P1) has registered and completed insurance verification for obstetrics care.',
        type: 'PATIENT',
        referenceId: 'patient-uhid-4412',
        isRead: false,
        hoursAgo: 1,
      },
      {
        category: 'Appointments',
        title: 'Urgent Ultrasound Consultation Scheduled',
        message: 'Dr. Sunita Rao has an anomaly ultrasound consultation scheduled for today at 2:00 PM in Room 304.',
        type: 'APPOINTMENT',
        referenceId: 'hosp-appt-2pm',
        isRead: false,
        hoursAgo: 3,
      },
      {
        category: 'Patient Messages',
        title: 'Patient Inquiry from Ananya Rao (UHID CB-MUM-1865)',
        message: 'Patient requested prescription refill for Gestational Iron supplements. Please review lab values and authorize.',
        type: 'MESSAGE',
        referenceId: 'pat-inquiry-1865',
        isRead: false,
        hoursAgo: 7,
      },
      {
        category: 'Prescriptions',
        title: 'Prescription Digital Signature Required',
        message: 'Prescription for Calcium + Vit D3 and Methylfolate awaiting doctor digital countersignature for UHID CB-BLR-9011.',
        type: 'PRESCRIPTION',
        referenceId: 'rx-sign-9011',
        isRead: true,
        hoursAgo: 14,
      },
      {
        category: 'Diet Plans',
        title: 'Clinical Diet Plan Submitted for Review',
        message: 'Clinical Nutritionist drafted a gestational diabetes diet chart (1800 kcal) for Patient Sunita Verma. Needs doctor signoff.',
        type: 'DIET',
        referenceId: 'diet-gdm-signoff',
        isRead: false,
        hoursAgo: 22,
      },
      {
        category: 'Medical Reports',
        title: 'Radiology Ultrasound Scan Uploaded: Fetal Doppler',
        message: 'Radiology Department uploaded high-resolution color Doppler ultrasound for UHID CB-HYD-4412. Amniotic fluid index: 14 cm (normal).',
        type: 'REPORT',
        referenceId: 'scan-doppler-4412',
        isRead: true,
        hoursAgo: 35,
      },
      {
        category: 'Follow-ups',
        title: 'Postnatal Follow-up Visit Due: Week 6 Mother & Baby',
        message: 'Automated follow-up triggered for Meera Patel (UHID CB-DEL-5510) for 6-week pelvic exam and infant BCG booster.',
        type: 'FOLLOWUP',
        referenceId: 'followup-w6-5510',
        isRead: false,
        hoursAgo: 48,
      },
    ],

    ADMIN: [
      {
        category: 'User Registrations',
        title: 'New High-Volume Returner Registrations (42 New Users)',
        message: '42 returners registered in the last 24 hours. Automatic profile parsing and verification completed for 38 candidates.',
        type: 'REGISTRATION',
        referenceId: 'reg-batch-42',
        isRead: false,
        hoursAgo: 1,
      },
      {
        category: 'Hospital Verification',
        title: 'Hospital Verification Pending: Manipal Maternity Hospital',
        message: 'Manipal Maternity Hospital submitted NABH accreditation certificate and facility license for administrative verification.',
        type: 'VERIFICATION',
        referenceId: 'verify-hosp-manipal',
        isRead: false,
        hoursAgo: 4,
      },
      {
        category: 'Employer Verification',
        title: 'Recruiter Verification Request: InnovateTech India',
        message: 'Recruiter Sarah Jenkins uploaded corporate GSTIN and LinkedIn verification documents. Awaiting admin review.',
        type: 'VERIFICATION',
        referenceId: 'verify-emp-innovate',
        isRead: false,
        hoursAgo: 9,
      },
      {
        category: 'Account Updates',
        title: 'User Role Transition: Returner Placed at TechCorp',
        message: 'Priya Sharma verified placed at TechCorp. Alumni permissions and referral dashboard features activated.',
        type: 'ACCOUNT',
        referenceId: 'acct-placed-priya',
        isRead: true,
        hoursAgo: 18,
      },
      {
        category: 'Support Tickets',
        title: 'Critical Support Ticket #TK-8821: Creche Subsidy Inquiry',
        message: 'A returner requested expedited resolution for Section 11A creche reimbursement documentation. Assigned to Operations.',
        type: 'TICKET',
        referenceId: 'ticket-tk-8821',
        isRead: false,
        hoursAgo: 24,
      },
      {
        category: 'Reported Issues',
        title: 'Community Moderation Flag: 1 Post Under Review',
        message: 'Community member reported an external promotion post in the Returner Mentorship forum. Flagged for review.',
        type: 'MODERATION',
        referenceId: 'flag-post-7712',
        isRead: true,
        hoursAgo: 38,
      },
      {
        category: 'System Alerts',
        title: 'Security & Backup Health Check: All Services Green',
        message: 'Automated database snapshot completed (3.2 GB). Redis token cache latency: 1.2ms. All microservices operational.',
        type: 'SYSTEM',
        referenceId: 'sys-backup-ok',
        isRead: true,
        hoursAgo: 52,
      },
    ],
  };

  // Helper to insert notifications for a target user and platform
  const insertPlatformNotifications = async (user, platform) => {
    if (!user) return;
    const notifs = platformNotifs[platform];
    if (!notifs) return;

    console.log(`Seeding ${notifs.length} notifications for user ${user.email} on platform ${platform}...`);

    for (const item of notifs) {
      // Check if notification with same title already exists for this user
      const existing = await prisma.$queryRawUnsafe(
        'SELECT id FROM notification WHERE userId = ? AND title = ? LIMIT 1',
        user.id,
        item.title
      );

      const createdAt = new Date(Date.now() - item.hoursAgo * 3600 * 1000);
      const id = crypto.randomUUID();

      if (!existing || existing.length === 0) {
        await prisma.$executeRawUnsafe(
          `INSERT INTO notification (id, userId, platform, category, title, message, type, referenceId, isRead, isDeleted, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
          id,
          user.id,
          platform,
          item.category,
          item.title,
          item.message,
          item.type,
          item.referenceId,
          item.isRead ? 1 : 0,
          createdAt
        );
      } else {
        // Update platform and category if existing
        await prisma.$executeRawUnsafe(
          `UPDATE notification SET platform = ?, category = ?, referenceId = ? WHERE userId = ? AND title = ?`,
          platform,
          item.category,
          item.referenceId,
          user.id,
          item.title
        );
      }
    }
  };

  // Seed for primary identified users
  if (adminUser) await insertPlatformNotifications(adminUser, 'ADMIN');
  if (hospitalUser) await insertPlatformNotifications(hospitalUser, 'HOSPITAL');
  if (pregnantUser) await insertPlatformNotifications(pregnantUser, 'PREGNANT');
  if (maternityUser) await insertPlatformNotifications(maternityUser, 'MATERNITY_LEAVE');
  if (placedUser) await insertPlatformNotifications(placedUser, 'PLACED_EMPLOYEE');
  if (careerBreakUser) await insertPlatformNotifications(careerBreakUser, 'CAREER_BREAK');

  // Also seed for all known demo users
  for (const u of demoUsers) {
    if (u.role === 'ADMIN') {
      await insertPlatformNotifications(u, 'ADMIN');
    } else if (u.role === 'HOSPITAL_ADMIN' || u.role === 'DOCTOR') {
      await insertPlatformNotifications(u, 'HOSPITAL');
    } else if (u.profile?.isPlaced) {
      await insertPlatformNotifications(u, 'PLACED_EMPLOYEE');
    } else if (u.profile?.lifeSituation === 'PREGNANT') {
      await insertPlatformNotifications(u, 'PREGNANT');
    } else if (u.profile?.lifeSituation === 'MATERNITY_LEAVE') {
      await insertPlatformNotifications(u, 'MATERNITY_LEAVE');
    } else {
      await insertPlatformNotifications(u, 'CAREER_BREAK');
    }
  }

  console.log('Seeding completed successfully!');
}

seed()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
