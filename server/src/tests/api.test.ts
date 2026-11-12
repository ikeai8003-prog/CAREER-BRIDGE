import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../index.js';
import prisma from '../prisma.js';
import { config } from '../config.js';
import { resetStore } from '../routes/healthcare.js';

describe('Career Bridge API Integration Tests', () => {
  const stamp = Date.now();
  const returnerEmail = `api.returner.${stamp}@example.com`;
  const employerEmail = `api.employer.${stamp}@example.com`;
  let returnerId = '';
  let employerId = '';
  let authToken = '';
  let employerToken = '';
  let createdScanId = '';

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    const returner = await prisma.user.create({
      data: {
        email: returnerEmail,
        password: passwordHash,
        role: 'RETURNER',
        status: 'ACTIVE',
        profile: {
          create: {
            fullName: 'Asha Verma',
            lifeSituation: 'PREGNANT',
            targetRole: 'Frontend Developer',
            skills: 'React, TypeScript, CSS',
            breakDuration: '2 Years',
            breakReason: 'Maternity Care',
            readinessScore: 82,
          },
        },
        passportEntries: {
          create: {
            category: 'VOLUNTEERING',
            title: 'Open Source Accessibility Contributor',
            organization: 'Women Who Code',
            startDate: '2024-03',
            endDate: '2025-11',
            description: 'Audited React components for WCAG 2.1 AA compliance.',
            skillsDemonstrated: 'React, Aria, Automated Accessibility',
          },
        },
      },
    });
    returnerId = returner.id;

    const employer = await prisma.user.create({
      data: {
        email: employerEmail,
        password: passwordHash,
        role: 'EMPLOYER',
        status: 'ACTIVE',
        profile: {
          create: {
            fullName: 'Meera Recruiter',
            targetRole: 'Technical Recruiter',
          },
        },
        employerJobs: {
          create: {
            title: 'Returnship Software Engineer',
            companyName: 'TestTech Labs',
            description: 'Structured 16-week returnship with mentorship.',
            requiredSkills: 'TypeScript, React, SQL',
            location: 'Bengaluru / Remote',
            workMode: 'HYBRID',
            employmentType: 'RETURNSHIP',
            isReturnship: true,
            status: 'ACTIVE',
          },
        },
      },
    });
    employerId = employer.id;

    authToken = jwt.sign(
      { id: returner.id, email: returner.email, role: returner.role },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    employerToken = jwt.sign(
      { id: employer.id, email: employer.email, role: employer.role },
      config.jwtSecret,
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    await resetStore(returnerEmail);
    await resetStore(employerEmail);
    await prisma.user.deleteMany({
      where: {
        email: {
          startsWith: 'api.',
          endsWith: '@example.com',
        },
      },
    });
  });

  it('GET /api/health returns ok status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.appName).toBe('Career Bridge API');
    expect(res.body.database?.connected).toBe(true);
  });

  it('GET /api/auth/me returns current user profile with token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(returnerEmail);
  });

  it('GET /api/jobs returns active returnships and jobs', async () => {
    const res = await request(app).get('/api/jobs');
    expect(res.status).toBe(200);
    expect(res.body.jobs).toBeInstanceOf(Array);
    expect(res.body.jobs.length).toBeGreaterThan(0);
    expect(res.body.jobs[0].title).toBeDefined();
  });

  it('GET /api/jobs?isReturnship=true filters only returnships', async () => {
    const res = await request(app).get('/api/jobs?isReturnship=true');
    expect(res.status).toBe(200);
    expect(res.body.jobs.every((j: any) => j.isReturnship === true)).toBe(true);
  });

  it('GET /api/learning/courses returns learning modules catalog', async () => {
    const res = await request(app).get('/api/learning/courses');
    expect(res.status).toBe(200);
    expect(res.body.courses).toBeInstanceOf(Array);
    expect(res.body.courses.length).toBeGreaterThan(0);
  });

  it('GET /api/resources returns healthcare and family resources', async () => {
    const res = await request(app).get('/api/resources');
    expect(res.status).toBe(200);
    expect(res.body.resources).toBeInstanceOf(Array);
    expect(res.body.resources.length).toBeGreaterThan(0);
  });

  it('GET /api/passport returns Career Gap Passport entries', async () => {
    const res = await request(app)
      .get('/api/passport')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.entries).toBeInstanceOf(Array);
    expect(res.body.entries.length).toBeGreaterThan(0);
    expect(res.body.grouped).toBeDefined();
  });

  it('POST /api/passport/generate-summary synthesizes an executive summary', async () => {
    const res = await request(app)
      .post('/api/passport/generate-summary')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.summary).toBeDefined();
    expect(res.body.summary.length).toBeGreaterThan(50);
  });

  it('POST /api/ai/chat returns deterministic comeback coaching without API key', async () => {
    const res = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        message: 'How do I explain my career gap in an interview?',
        history: [],
      });
    expect(res.status).toBe(200);
    expect(res.body.response).toBeDefined();
    expect(res.body.suggestions).toBeInstanceOf(Array);
    expect(res.body.disclaimer).toBeDefined();
  });

  it('POST /api/ai/skill-gap evaluates skill readiness', async () => {
    const res = await request(app)
      .post('/api/ai/skill-gap')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ targetRole: 'Frontend Developer' });
    expect(res.status).toBe(200);
    expect(res.body.analysis).toBeDefined();
    expect(res.body.analysis.matchScore).toBeTypeOf('number');
  });

  it('POST /api/finance/calculate-return computes financial projection', async () => {
    const res = await request(app)
      .post('/api/finance/calculate-return')
      .send({
        annualSalary: 95000,
        monthlyChildcare: 1600,
        monthlyCommute: 250,
      });
    expect(res.status).toBe(200);
    expect(res.body.projection.monthlyGross).toBeGreaterThan(0);
    expect(res.body.projection.netTakeHomeAdvantage).toBeDefined();
  });

  it('GET /api/schemes returns verified government returnee programs', async () => {
    const res = await request(app).get('/api/schemes');
    expect(res.status).toBe(200);
    expect(res.body.schemes).toBeInstanceOf(Array);
    expect(res.body.total).toBeGreaterThanOrEqual(10);
    expect(res.body.schemes.some((s: any) => s.shortName.includes('WISE-KIRAN'))).toBe(true);
  });

  it('GET /api/schemes/categories returns category counts', async () => {
    const res = await request(app).get('/api/schemes/categories');
    expect(res.status).toBe(200);
    expect(res.body.categories).toBeDefined();
    expect(res.body.categories.RESKILLING).toBeGreaterThan(0);
  });

  it('POST /api/schemes/check-eligibility evaluates user profile matching', async () => {
    const res = await request(app)
      .post('/api/schemes/check-eligibility')
      .send({
        breakReason: 'Maternity & Childcare',
        breakDurationYears: 3,
        targetGoal: 'TECH_CAREER',
        hasChildrenUnder6: true,
        qualifications: 'B.Tech Computer Science',
      });
    expect(res.status).toBe(200);
    expect(res.body.matches).toBeInstanceOf(Array);
    expect(res.body.topRecommendation).toBeDefined();
    expect(res.body.topRecommendation.matchPercent).toBeGreaterThan(70);
  });

  // Maternal Healthcare, Hospital Details, Patient Data & Medication Reminders
  it('GET /api/healthcare/status returns clean initial patient clinical data in MySQL', async () => {
    const res = await request(app)
      .get('/api/healthcare/status')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.patient).toBeDefined();
    expect(res.body.patient.isEnrolled).toBe(false);
    expect(res.body.patient.dietPlan).toBeDefined();
    expect(res.body.patient.medicationSchedule).toBeInstanceOf(Array);
    expect(res.body.patient.clinicalVitals).toBeDefined();
  });

  it('GET /api/healthcare/hospitals returns accredited maternity hospitals', async () => {
    const res = await request(app).get('/api/healthcare/hospitals');
    expect(res.status).toBe(200);
    expect(res.body.hospitals).toBeInstanceOf(Array);
    expect(res.body.total).toBeGreaterThanOrEqual(4);
    expect(res.body.hospitals[0].leadDoctors.length).toBeGreaterThan(0);
    expect(res.body.hospitals[0].emergencyPhone).toBeDefined();
  });

  it('POST /api/healthcare/enroll registers patient as a pregnant woman in MySQL', async () => {
    const res = await request(app)
      .post('/api/healthcare/enroll')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        patientName: 'Asha Verma',
        gestationalWeeks: 24,
        expectedDueDate: '2026-11-18',
        bloodGroup: 'B +ve',
        emergencyContactName: 'Rahul Verma',
        emergencyContactPhone: '+91 98765 43210',
      });
    expect(res.status).toBe(200);
    expect(res.body.patient.isEnrolled).toBe(true);
    expect(res.body.patient.gestationalWeeks).toBe(24);
    expect(res.body.patient.trimester).toBe('Second Trimester');
  });

  it('POST /api/healthcare/register-hospital registers patient and generates UHID', async () => {
    const res = await request(app)
      .post('/api/healthcare/register-hospital')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ hospitalId: 'cloudnine-maternity-blr' });
    expect(res.status).toBe(200);
    expect(res.body.patient.hospitalRegistration.isRegistered).toBe(true);
    expect(res.body.patient.hospitalRegistration.hospitalUHID).toBeDefined();
    expect(res.body.patient.hospitalRegistration.hospitalUHID).toContain('CN-MUM-2026');
    expect(res.body.patient.hospitalRegistration.assignedDoctor).toBeDefined();
  });

  it('POST /api/healthcare/notifications/send dispatches medication reminder to patient', async () => {
    const res = await request(app)
      .post('/api/healthcare/notifications/send')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        type: 'MEDICATION',
        medicineId: 'med-calcium-noon',
        scheduledTime: '01:30 PM',
      });
    expect(res.status).toBe(200);
    expect(res.body.notification).toBeDefined();
    expect(res.body.notification.title).toContain('Asha Verma');
    expect(res.body.notification.type).toBe('MEDICATION');
  });

  it('POST /api/healthcare/mark-medication-taken marks medicine as taken and updates adherence score', async () => {
    const res = await request(app)
      .post('/api/healthcare/mark-medication-taken')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ medicineId: 'med-calcium-noon' });
    expect(res.status).toBe(200);
    expect(res.body.medication.isTakenToday).toBe(true);
    expect(res.body.adherenceScore).toBeGreaterThan(0);
  });

  it('Isolates maternal patient records and notifications strictly per individual email account', async () => {
    // 1. Secondary user checks healthcare status - should be un-enrolled initially
    const employerInitial = await request(app)
      .get('/api/healthcare/status')
      .set('Authorization', `Bearer ${employerToken}`);
    expect(employerInitial.status).toBe(200);
    expect(employerInitial.body.email).toBe(employerEmail);
    expect(employerInitial.body.patient.isEnrolled).toBe(false);
    expect(employerInitial.body.notifications).toEqual([]);

    // 2. Primary returner status remains enrolled
    const returnerStatus = await request(app)
      .get('/api/healthcare/status')
      .set('Authorization', `Bearer ${authToken}`);
    expect(returnerStatus.status).toBe(200);
    expect(returnerStatus.body.email).toBe(returnerEmail);
    expect(returnerStatus.body.patient.isEnrolled).toBe(true);
    expect(returnerStatus.body.patient.patientName).toBe('Asha Verma');
    expect(returnerStatus.body.notifications.length).toBeGreaterThan(0);

    // 3. Secondary user enrolls and registers at Apollo Cradle
    const empEnroll = await request(app)
      .post('/api/healthcare/enroll')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        patientName: 'Meera Recruiter',
        gestationalWeeks: 16,
        expectedDueDate: '2027-01-15',
        bloodGroup: 'O +ve',
      });
    expect(empEnroll.status).toBe(200);
    expect(empEnroll.body.patient.isEnrolled).toBe(true);

    const empHosp = await request(app)
      .post('/api/healthcare/register-hospital')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ hospitalId: 'apollo-cradle-koramangala' });
    expect(empHosp.status).toBe(200);
    expect(empHosp.body.patient.hospitalRegistration.hospitalUHID).toContain('APC-BLR-2026');

    const empNotifRes = await request(app)
      .post('/api/healthcare/notifications/send')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ type: 'MEDICATION', scheduledTime: '02:00 PM' });
    expect(empNotifRes.status).toBe(200);
    expect(empNotifRes.body.notification.title).toContain('Meera Recruiter');

    // 4. Verify primary returner's notifications DO NOT contain secondary user's alerts
    const returnerNotifs = await request(app)
      .get('/api/healthcare/notifications')
      .set('Authorization', `Bearer ${authToken}`);
    expect(returnerNotifs.status).toBe(200);
    expect(returnerNotifs.body.notifications.some((n: any) => n.title.includes('Meera Recruiter'))).toBe(false);

    // 5. Verify primary returner's hospital UHID was untouched
    const returnerCheck = await request(app)
      .get('/api/healthcare/status')
      .set('Authorization', `Bearer ${authToken}`);
    expect(returnerCheck.status).toBe(200);
    expect(returnerCheck.body.patient.hospitalRegistration.hospitalUHID).toContain('CN-MUM-2026');
  });

  // Antenatal Scanning & Diagnostic Reports System (MySQL Persisted)
  it('POST /api/healthcare/scan-reports logs a new diagnostic scan and generates notification', async () => {
    const res = await request(app)
      .post('/api/healthcare/scan-reports')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        scanType: 'ULTRASOUND_GROWTH',
        title: 'Week 28 Third-Trimester Fetal Wellbeing Ultrasound',
        gestationalWeek: 28,
        scanDate: 'Nov 15, 2026',
        hospitalName: 'Cloudnine Maternity Hospital',
        radiologistName: 'Dr. Ramesh Chandran, MD',
        indication: 'Routine third trimester growth surveillance',
        presentation: 'Cephalic',
        placentaLocation: 'Anterior Grade II',
        amnioticFluidAFI: '15.0 cm',
        biometrics: [
          { parameter: 'Fetal Heart Rate (FHR)', value: '140 bpm', normalRange: '120 - 160 bpm', status: 'OPTIMAL' },
          { parameter: 'Estimated Fetal Weight (EFW)', value: '1150 grams', percentile: '52nd percentile', status: 'OPTIMAL' },
        ],
        impression: 'Single live fetus in cephalic presentation with optimal interval growth.',
        scanStatus: 'CLEARED_NORMAL',
      });

    expect(res.status).toBe(200);
    expect(res.body.scanReport).toBeDefined();
    expect(res.body.scanReport.gestationalWeek).toBe(28);
    expect(res.body.notification).toBeDefined();
    expect(res.body.notification.title).toContain('New Diagnostic Scan Report Logged');
    createdScanId = res.body.scanReport.id;
  });

  it('GET /api/healthcare/scan-reports returns persisted scanning reports history', async () => {
    const res = await request(app)
      .get('/api/healthcare/scan-reports')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.scanReports).toBeInstanceOf(Array);
    expect(res.body.scanReports.length).toBeGreaterThanOrEqual(1);

    const week28 = res.body.scanReports.find((s: any) => s.id === createdScanId);
    expect(week28).toBeDefined();
    expect(week28.title).toContain('Week 28 Third-Trimester');
    expect(week28.biometrics.length).toBeGreaterThan(0);
    expect(week28.scanStatus).toBe('CLEARED_NORMAL');
  });

  it('GET /api/healthcare/scan-reports/:id returns single clinical scan report dossier', async () => {
    const res = await request(app)
      .get(`/api/healthcare/scan-reports/${createdScanId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.scanReport).toBeDefined();
    expect(res.body.scanReport.id).toBe(createdScanId);
    expect(res.body.scanReport.hospitalName).toBe('Cloudnine Maternity Hospital');
    expect(res.body.scanReport.radiologistName).toContain('Dr. Ramesh Chandran');
  });
});
