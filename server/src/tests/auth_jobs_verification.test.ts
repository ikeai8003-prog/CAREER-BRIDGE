import '../config.js';
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import prisma from '../prisma.js';
import authRouter from '../routes/auth.js';
import jobsRouter from '../routes/jobs.js';
import ticketsRouter from '../routes/tickets.js';
import adminRouter from '../routes/admin.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/admin', adminRouter);

const JWT_SECRET = process.env.JWT_SECRET || 'careerbridge-super-secret-jwt-key-2026';

describe('Authentication, Jobs & Recruiter Verification API Test Suite', () => {
  let adminToken: string;
  let adminUserId: string;

  let employerToken: string;
  let employerUserId: string;

  let returnerToken: string;
  let returnerUserId: string;

  beforeAll(async () => {
    // 1. Admin Account
    const admin = await prisma.user.upsert({
      where: { email: 'admin.verify.test@careerbridge.org' },
      update: { role: 'ADMIN' },
      create: {
        email: 'admin.verify.test@careerbridge.org',
        password: 'Password123!',
        role: 'ADMIN',
        profile: {
          create: {
            fullName: 'Elena Admin',
            headline: 'Platform Administrator',
          },
        },
      },
      include: { profile: true },
    });
    adminUserId = admin.id;
    adminToken = jwt.sign({ id: admin.id, email: admin.email, role: 'ADMIN' }, JWT_SECRET);

    // 2. Employer / Recruiter Account
    const employer = await prisma.user.upsert({
      where: { email: 'recruiter.verify.test@innovatetech.com' },
      update: { role: 'EMPLOYER' },
      create: {
        email: 'recruiter.verify.test@innovatetech.com',
        password: 'Password123!',
        role: 'EMPLOYER',
        profile: {
          create: {
            fullName: 'Sarah Recruiter',
            headline: 'Talent Acquisition Partner',
            previousCompany: 'InnovateTech Inc',
          },
        },
      },
      include: { profile: true },
    });
    employerUserId = employer.id;
    employerToken = jwt.sign({ id: employer.id, email: employer.email, role: 'EMPLOYER' }, JWT_SECRET);

    // 3. Returner Account
    const returner = await prisma.user.upsert({
      where: { email: 'returner.verify.test@careerbridge.org' },
      update: { role: 'RETURNER' },
      create: {
        email: 'returner.verify.test@careerbridge.org',
        password: 'Password123!',
        role: 'RETURNER',
        profile: {
          create: {
            fullName: 'Priya Returner',
            lifeSituation: 'CAREER_BREAK_RETURN',
            headline: 'Full Stack Engineer Returning to Tech',
          },
        },
      },
      include: { profile: true },
    });
    returnerUserId = returner.id;
    returnerToken = jwt.sign({ id: returner.id, email: returner.email, role: 'RETURNER' }, JWT_SECRET);
  });

  describe('1. Authentication API: GET /api/auth/me', () => {
    it('returns 401 (not 500) when request has no token', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toMatch(/token/i);
    });

    it('returns 401 (not 500) when token is invalid or corrupted', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token-xyz-123');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 200 with correct profile for authenticated Admin', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
      expect(res.body.user.id).toBe(adminUserId);
      expect(res.body.user.role).toBe('ADMIN');
      expect(res.body.user.profile).toBeDefined();
    });

    it('returns 200 with correct profile for authenticated Recruiter/Employer', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${employerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
      expect(res.body.user.id).toBe(employerUserId);
      expect(res.body.user.role).toBe('EMPLOYER');
      expect(res.body.user.profile.headline).toContain('Talent Acquisition Partner');
    });

    it('returns 200 with lifeSituation for authenticated Returner', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${returnerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
      expect(res.body.user.id).toBe(returnerUserId);
      expect(res.body.user.role).toBe('RETURNER');
      expect(res.body.user.profile.lifeSituation).toBe('CAREER_BREAK_RETURN');
    });
  });

  describe('2. Jobs API: GET /api/jobs', () => {
    it('returns active jobs with valid JSON response and pagination', async () => {
      const res = await request(app).get('/api/jobs');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('jobs');
      expect(Array.isArray(res.body.jobs)).toBe(true);
      expect(res.body).toHaveProperty('pagination');
      // Strictly ACTIVE only
      for (const job of res.body.jobs) {
        expect(job.status).toBe('ACTIVE');
      }
    });

    it('filters returnships correctly', async () => {
      const res = await request(app).get('/api/jobs?isReturnship=true');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.jobs)).toBe(true);
      for (const job of res.body.jobs) {
        expect(job.isReturnship).toBe(true);
      }
    });
  });

  describe('3. Tickets API: GET /api/tickets/my-tickets', () => {
    it('blocks Recruiters/Employers from viewing support tickets with 403', async () => {
      const res = await request(app)
        .get('/api/tickets/my-tickets')
        .set('Authorization', `Bearer ${employerToken}`);
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Recruiters cannot access/i);
    });

    it('allows authenticated Returner to view their tickets', async () => {
      const res = await request(app)
        .get('/api/tickets/my-tickets')
        .set('Authorization', `Bearer ${returnerToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('tickets');
      expect(Array.isArray(res.body.tickets)).toBe(true);
    });
  });

  describe('4. Recruiter Verification API: /api/admin/recruiters/:id/verify', () => {
    it('blocks non-admin users from verifying recruiters with 403', async () => {
      const res = await request(app)
        .post(`/api/admin/recruiters/${employerUserId}/verify`)
        .set('Authorization', `Bearer ${returnerToken}`)
        .send({ status: 'VERIFIED' });
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Access denied/i);
    });

    it('allows Admin to verify a recruiter via POST', async () => {
      const res = await request(app)
        .post(`/api/admin/recruiters/${employerUserId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'VERIFIED' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('VERIFIED');
      expect(res.body.headline).toContain('[Verified Recruiter]');

      // Check database update
      const updatedProfile = await prisma.profile.findUnique({
        where: { userId: employerUserId },
      });
      expect(updatedProfile?.headline).toContain('[Verified Recruiter]');
    });

    it('allows Admin to reject a recruiter with reason via PUT (backward compatibility)', async () => {
      const res = await request(app)
        .put(`/api/admin/recruiters/${employerUserId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'REJECTED', reason: 'Unverifiable corporate email address' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('REJECTED');
      expect(res.body.headline).toContain('Application Rejected');

      // Check database update
      const updatedProfile = await prisma.profile.findUnique({
        where: { userId: employerUserId },
      });
      expect(updatedProfile?.headline).toContain('Application Rejected');
    });
  });

  describe('5. Unrestricted Admin Career Journey Management: /api/admin/users/:userId/journey', () => {
    it('blocks regular users (Returners) from updating journeys with 403', async () => {
      const res = await request(app)
        .put(`/api/admin/users/${returnerUserId}/journey`)
        .set('Authorization', `Bearer ${returnerToken}`)
        .send({ newJourney: 'PREGNANT', reason: 'Attempting self-change' });
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Access denied/i);
    });

    it('blocks recruiters from updating journeys with 403', async () => {
      const res = await request(app)
        .put(`/api/admin/users/${returnerUserId}/journey`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({ newJourney: 'MATERNITY_LEAVE', reason: 'Recruiter attempting journey change' });
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Access denied/i);
    });

    it('Admin can transition user from Career Break to Pregnant without restriction', async () => {
      const res = await request(app)
        .put(`/api/admin/users/${returnerUserId}/journey`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newJourney: 'PREGNANT',
          reason: 'Candidate requested update to pregnancy healthcare support track.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.previousJourney).toBe('CAREER_BREAK_RETURN');
      expect(res.body.newJourney).toBe('PREGNANT');

      // Verify database update
      const profile = await prisma.profile.findUnique({ where: { userId: returnerUserId } });
      expect(profile?.lifeSituation).toBe('PREGNANT');

      // Verify audit history record
      const audit = await prisma.journeyAuditHistory.findFirst({
        where: { userId: returnerUserId, newJourney: 'PREGNANT' },
        orderBy: { createdAt: 'desc' },
      });
      expect(audit).toBeDefined();
      expect(audit?.previousJourney).toBe('CAREER_BREAK_RETURN');
      expect(audit?.adminId).toBe(adminUserId);
      expect(audit?.reason).toContain('pregnancy healthcare support track');
    });

    it('Admin can transition user from Pregnant to Maternity Leave without restriction', async () => {
      const res = await request(app)
        .put(`/api/admin/users/${returnerUserId}/journey`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newJourney: 'MATERNITY_LEAVE',
          reason: 'Childbirth confirmed per hospital documentation.',
        });

      expect(res.status).toBe(200);
      expect(res.body.newJourney).toBe('MATERNITY_LEAVE');

      const profile = await prisma.profile.findUnique({ where: { userId: returnerUserId } });
      expect(profile?.lifeSituation).toBe('MATERNITY_LEAVE');
    });

    it('Admin can transition user from Maternity Leave to Returning After Maternity Leave without restriction', async () => {
      const res = await request(app)
        .put(`/api/admin/users/${returnerUserId}/journey`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newJourney: 'MATERNITY_RETURN',
          reason: 'Maternity leave concluded; candidate restarting job applications.',
        });

      expect(res.status).toBe(200);
      expect(res.body.newJourney).toBe('MATERNITY_RETURN');

      const profile = await prisma.profile.findUnique({ where: { userId: returnerUserId } });
      expect(profile?.lifeSituation).toBe('MATERNITY_RETURN');
    });

    it('Admin can transition user from Returning After Maternity Leave to Career Break without restriction', async () => {
      const res = await request(app)
        .post(`/api/admin/users/${returnerUserId}/journey`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newJourney: 'CAREER_BREAK_RETURN',
          reason: 'Member requested general career gap passport review.',
        });

      expect(res.status).toBe(200);
      expect(res.body.newJourney).toBe('CAREER_BREAK_RETURN');

      const profile = await prisma.profile.findUnique({ where: { userId: returnerUserId } });
      expect(profile?.lifeSituation).toBe('CAREER_BREAK_RETURN');
    });

    it('requires a valid administrative reason (minimum 3 characters)', async () => {
      const res = await request(app)
        .put(`/api/admin/users/${returnerUserId}/journey`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ newJourney: 'PREGNANT', reason: '  ' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/reason/i);
    });

    it('rejects unsupported journey category', async () => {
      const res = await request(app)
        .put(`/api/admin/users/${returnerUserId}/journey`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ newJourney: 'NON_EXISTENT_JOURNEY', reason: 'Testing invalid journey' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Invalid career journey/i);
    });
  });
});

