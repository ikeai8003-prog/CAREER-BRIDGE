import '../config.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import prisma from '../prisma.js';
import jobsRouter from '../routes/jobs.js';
import employerRouter from '../routes/employer.js';
import adminRouter from '../routes/admin.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/jobs', jobsRouter);
app.use('/api/employer', employerRouter);
app.use('/api/admin', adminRouter);

const JWT_SECRET = process.env.JWT_SECRET || 'careerbridge-super-secret-jwt-key-2026';

describe('Job Moderation & Visibility Workflow', () => {
  let recruiterToken: string;
  let adminToken: string;
  let returnerToken: string;
  let testJobId: string;

  beforeAll(async () => {
    // Upsert test users
    const recruiter = await prisma.user.upsert({
      where: { email: 'recruiter.vitest@innovatetech.com' },
      update: { role: 'EMPLOYER' },
      create: {
        email: 'recruiter.vitest@innovatetech.com',
        password: 'Password123!',
        role: 'EMPLOYER',
        profile: {
          create: {
            fullName: 'Ritu Sen (Recruiter)',
            isPlaced: false,
          },
        },
      },
    });

    const admin = await prisma.user.upsert({
      where: { email: 'admin.vitest@careerbridge.org' },
      update: { role: 'ADMIN' },
      create: {
        email: 'admin.vitest@careerbridge.org',
        password: 'Password123!',
        role: 'ADMIN',
        profile: {
          create: {
            fullName: 'Admin Vitest',
            isPlaced: false,
          },
        },
      },
    });

    const returner = await prisma.user.upsert({
      where: { email: 'returner.vitest@careerbridge.org' },
      update: { role: 'RETURNER' },
      create: {
        email: 'returner.vitest@careerbridge.org',
        password: 'Password123!',
        role: 'RETURNER',
        profile: {
          create: {
            fullName: 'Tara Sharma',
            isPlaced: false,
            lifeSituation: 'CAREER_BREAK',
          },
        },
      },
    });

    recruiterToken = jwt.sign({ id: recruiter.id, email: recruiter.email, role: recruiter.role }, JWT_SECRET);
    adminToken = jwt.sign({ id: admin.id, email: admin.email, role: admin.role }, JWT_SECRET);
    returnerToken = jwt.sign({ id: returner.id, email: returner.email, role: returner.role }, JWT_SECRET);
  });

  afterAll(async () => {
    if (testJobId) {
      await prisma.jobApplication.deleteMany({ where: { jobId: testJobId } });
      await prisma.job.delete({ where: { id: testJobId } }).catch(() => null);
    }
  });

  it('1. Recruiter creates a job -> status is PENDING_APPROVAL', async () => {
    const res = await request(app)
      .post('/api/employer/jobs')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        title: 'Full Stack Returnship 2026',
        companyName: 'InnovateTech Solutions',
        description: 'Structured 16-week return-to-work program with cohort mentorship.',
        requiredSkills: 'React, Node.js, TypeScript',
        location: 'Hyderabad / Hybrid',
        workMode: 'HYBRID',
        employmentType: 'RETURNERSHIP',
        isReturnship: true,
        minExperienceYears: 2,
        salaryRange: '₹12,00,000 - ₹18,00,000 PA',
      });

    expect(res.status).toBe(201);
    expect(res.body.job).toBeDefined();
    expect(res.body.job.status).toBe('PENDING_APPROVAL');
    testJobId = res.body.job.id;
  });

  it('2. Admin sees the pending job in Admin Job Management', async () => {
    const res = await request(app)
      .get('/api/admin/jobs')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.jobs)).toBe(true);
    const found = res.body.jobs.find((j: any) => j.id === testJobId);
    expect(found).toBeDefined();
    expect(found.status).toBe('PENDING_APPROVAL');
    expect(found.title).toBe('Full Stack Returnship 2026');
  });

  it('3. Returning Professional CANNOT see the pending job (strictly hidden)', async () => {
    const res = await request(app)
      .get('/api/jobs')
      .set('Authorization', `Bearer ${returnerToken}`);

    expect(res.status).toBe(200);
    const found = res.body.jobs.find((j: any) => j.id === testJobId);
    expect(found).toBeUndefined();
  });

  it('4. Admin approves the job -> status becomes ACTIVE', async () => {
    const res = await request(app)
      .put(`/api/admin/jobs/${testJobId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });

    expect(res.status).toBe(200);
    expect(res.body.job.status).toBe('ACTIVE');
  });

  it('5. Returning Professional CAN NOW see the active approved job in Explore/Recommended', async () => {
    const res = await request(app)
      .get('/api/jobs')
      .set('Authorization', `Bearer ${returnerToken}`);

    expect(res.status).toBe(200);
    const found = res.body.jobs.find((j: any) => j.id === testJobId);
    expect(found).toBeDefined();
    expect(found.status).toBe('ACTIVE');
    expect(found.companyName).toBe('InnovateTech Solutions');
    expect(found.salaryRange).toBe('₹12,00,000 - ₹18,00,000 PA');
  });

  it('6. Returning Professional applies to the active job', async () => {
    const res = await request(app)
      .post(`/api/jobs/${testJobId}/apply`)
      .set('Authorization', `Bearer ${returnerToken}`)
      .send({
        coverLetter: 'Excited to apply for this returnship cohort with my Career Gap Passport.',
        includePassport: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.application).toBeDefined();
    expect(res.body.application.jobId).toBe(testJobId);
    expect(res.body.application.status).toBe('APPLIED');
  });

  it('7. Admin rejects a job with remarks -> status is REJECTED and remarks saved', async () => {
    const res = await request(app)
      .put(`/api/admin/jobs/${testJobId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'REJECTED',
        remarks: 'Please clarify daily mentorship schedule and remote options.',
      });

    expect(res.status).toBe(200);
    expect(res.body.job.status).toBe('REJECTED');
    expect(res.body.job.adminRemarks).toBe('Please clarify daily mentorship schedule and remote options.');
  });

  it('8. Rejected job is strictly hidden from Returning Professionals', async () => {
    const res = await request(app)
      .get('/api/jobs')
      .set('Authorization', `Bearer ${returnerToken}`);

    expect(res.status).toBe(200);
    const found = res.body.jobs.find((j: any) => j.id === testJobId);
    expect(found).toBeUndefined();
  });
});

