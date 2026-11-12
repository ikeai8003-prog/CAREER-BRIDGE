import '../config.js';
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import prisma from '../prisma.js';
import ticketsRouter from '../routes/tickets.js';
import adminRouter from '../routes/admin.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/tickets', ticketsRouter);
app.use('/api/admin', adminRouter);

const JWT_SECRET = process.env.JWT_SECRET || 'careerbridge-super-secret-jwt-key-2026';

describe('Dynamic Support Tickets & Journey Verification Workflow', () => {
  let pregnantToken: string;
  let pregnantUserId: string;

  let maternityToken: string;
  let maternityUserId: string;

  let careerBreakToken: string;
  let careerBreakUserId: string;

  let maternityReturnToken: string;
  let maternityReturnUserId: string;

  let recruiterToken: string;
  let adminToken: string;

  beforeAll(async () => {
    // 1. Pregnant user
    const pregnantUser = await prisma.user.upsert({
      where: { email: 'pregnant.ticket.test@careerbridge.org' },
      update: { role: 'RETURNER' },
      create: {
        email: 'pregnant.ticket.test@careerbridge.org',
        password: 'Password123!',
        role: 'RETURNER',
        profile: {
          create: {
            fullName: 'Ananya Sharma (Pregnant)',
            lifeSituation: 'PREGNANT',
            isPlaced: false,
          },
        },
      },
      include: { profile: true },
    });
    pregnantUserId = pregnantUser.id;
    await prisma.profile.update({
      where: { userId: pregnantUserId },
      data: { lifeSituation: 'PREGNANT', isPlaced: false },
    });
    pregnantToken = jwt.sign({ id: pregnantUser.id, email: pregnantUser.email, role: 'RETURNER' }, JWT_SECRET);

    // 2. Maternity leave user
    const maternityUser = await prisma.user.upsert({
      where: { email: 'maternity.ticket.test@careerbridge.org' },
      update: { role: 'RETURNER' },
      create: {
        email: 'maternity.ticket.test@careerbridge.org',
        password: 'Password123!',
        role: 'RETURNER',
        profile: {
          create: {
            fullName: 'Divya Rao (Maternity Leave)',
            lifeSituation: 'MATERNITY_LEAVE',
            isPlaced: false,
          },
        },
      },
      include: { profile: true },
    });
    maternityUserId = maternityUser.id;
    await prisma.profile.update({
      where: { userId: maternityUserId },
      data: { lifeSituation: 'MATERNITY_LEAVE', isPlaced: false },
    });
    maternityToken = jwt.sign({ id: maternityUser.id, email: maternityUser.email, role: 'RETURNER' }, JWT_SECRET);

    // 3. Career break user
    const careerBreakUser = await prisma.user.upsert({
      where: { email: 'careerbreak.ticket.test@careerbridge.org' },
      update: { role: 'RETURNER' },
      create: {
        email: 'careerbreak.ticket.test@careerbridge.org',
        password: 'Password123!',
        role: 'RETURNER',
        profile: {
          create: {
            fullName: 'Pooja Verma (Career Break)',
            lifeSituation: 'CAREER_BREAK_RETURN',
            isPlaced: false,
          },
        },
      },
      include: { profile: true },
    });
    careerBreakUserId = careerBreakUser.id;
    await prisma.profile.update({
      where: { userId: careerBreakUserId },
      data: { lifeSituation: 'CAREER_BREAK_RETURN', isPlaced: false },
    });
    careerBreakToken = jwt.sign({ id: careerBreakUser.id, email: careerBreakUser.email, role: 'RETURNER' }, JWT_SECRET);

    // 4. Returning After Maternity Leave user
    const maternityReturnUser = await prisma.user.upsert({
      where: { email: 'maternityreturn.ticket.test@careerbridge.org' },
      update: { role: 'RETURNER' },
      create: {
        email: 'maternityreturn.ticket.test@careerbridge.org',
        password: 'Password123!',
        role: 'RETURNER',
        profile: {
          create: {
            fullName: 'Ritu Sen (Maternity Return)',
            lifeSituation: 'MATERNITY_RETURN',
            isPlaced: false,
          },
        },
      },
      include: { profile: true },
    });
    maternityReturnUserId = maternityReturnUser.id;
    await prisma.profile.update({
      where: { userId: maternityReturnUserId },
      data: { lifeSituation: 'MATERNITY_RETURN', isPlaced: false },
    });
    maternityReturnToken = jwt.sign({ id: maternityReturnUser.id, email: maternityReturnUser.email, role: 'RETURNER' }, JWT_SECRET);

    // 5. Recruiter user
    const recruiterUser = await prisma.user.upsert({
      where: { email: 'recruiter.ticket.test@company.com' },
      update: { role: 'EMPLOYER' },
      create: {
        email: 'recruiter.ticket.test@company.com',
        password: 'Password123!',
        role: 'EMPLOYER',
        profile: {
          create: {
            fullName: 'Recruiter User',
            isPlaced: false,
          },
        },
      },
    });
    recruiterToken = jwt.sign({ id: recruiterUser.id, email: recruiterUser.email, role: 'EMPLOYER' }, JWT_SECRET);

    // 5. Admin user
    const adminUser = await prisma.user.upsert({
      where: { email: 'admin.ticket.test@careerbridge.org' },
      update: { role: 'ADMIN' },
      create: {
        email: 'admin.ticket.test@careerbridge.org',
        password: 'Password123!',
        role: 'ADMIN',
        profile: {
          create: {
            fullName: 'Admin Reviewer',
            isPlaced: false,
          },
        },
      },
    });
    adminToken = jwt.sign({ id: adminUser.id, email: adminUser.email, role: 'ADMIN' }, JWT_SECRET);

    // Clean up any pre-existing tickets for these test users
    await prisma.supportTicket.deleteMany({
      where: {
        userId: { in: [pregnantUserId, maternityUserId, careerBreakUserId, maternityReturnUserId] },
      },
    });
  });

  describe('1. Security & Recruiter Access Control', () => {
    it('blocks recruiter from creating support tickets with 403', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({
          category: 'CHANGE_TO_MATERNITY',
          requestedValue: 'Maternity Leave',
          reason: 'Testing recruiter attempt to create support ticket',
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Recruiters cannot access or raise support tickets/i);
    });

    it('blocks recruiter from viewing support tickets with 403', async () => {
      const res = await request(app)
        .get('/api/tickets/my-tickets')
        .set('Authorization', `Bearer ${recruiterToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Recruiters cannot access/i);
    });
  });

  describe('2. Pregnant Women Platform Request Rules', () => {
    it('allows Pregnant user to request Change to Maternity Leave', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${pregnantToken}`)
        .send({
          category: 'CHANGE_TO_MATERNITY',
          requestedValue: 'Currently on Maternity Leave',
          reason: 'Child was born yesterday; requesting transition to maternity leave dashboard.',
          attachmentName: 'Birth Certificate Ref #9921',
        });

      expect(res.status).toBe(201);
      expect(res.body.ticket).toBeDefined();
      expect(res.body.ticket.category).toBe('CHANGE_TO_MATERNITY');
      expect(res.body.ticket.status).toBe('PENDING');
    });

    it('prevents duplicate pending requests for the same category', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${pregnantToken}`)
        .send({
          category: 'CHANGE_TO_MATERNITY',
          requestedValue: 'Currently on Maternity Leave',
          reason: 'Duplicate attempt to request maternity transition.',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/already have an active pending request/i);
    });

    it('blocks Pregnant user from submitting unapproved categories (e.g. PROFILE_CORRECTION) with 403', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${pregnantToken}`)
        .send({
          category: 'PROFILE_CORRECTION',
          requestedValue: 'Change Previous Company',
          reason: 'Testing unpermitted category for pregnant user.',
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Currently Pregnant users can only request/i);
    });
  });

  describe('3. Women on Maternity Leave Platform Request Rules', () => {
    it('blocks Maternity Leave user from requesting Change to Maternity Leave', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${maternityToken}`)
        .send({
          category: 'CHANGE_TO_MATERNITY',
          requestedValue: 'Maternity Leave',
          reason: 'Attempting invalid transition when already on maternity leave.',
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/You are currently on Maternity Leave/i);
    });

    it('allows Maternity Leave user to request Change to Trying for a Job', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${maternityToken}`)
        .send({
          category: 'CHANGE_TO_TRYING_JOB',
          requestedValue: 'Trying for a Job (Return to Work)',
          reason: 'Maternity leave completed; ready to explore returnships and interview opportunities.',
        });

      expect(res.status).toBe(201);
      expect(res.body.ticket.category).toBe('CHANGE_TO_TRYING_JOB');
      expect(res.body.ticket.status).toBe('PENDING');
    });
  });

  describe('4. Women on Career Break Platform Request Rules & Job Joined Handling', () => {
    it('blocks Career Break user from requesting pregnancy or maternity options', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${careerBreakToken}`)
        .send({
          category: 'CHANGE_TO_MATERNITY',
          requestedValue: 'Currently on Maternity Leave',
          reason: 'Invalid category for career break user.',
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Pregnancy or maternity options are not applicable/i);
    });

    it('allows Career Break user to submit Job Joined request with employment details', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${careerBreakToken}`)
        .send({
          category: 'JOB_JOINED',
          requestedValue: 'Lead Full Stack Engineer at Microsoft',
          employerName: 'Microsoft Corporation',
          jobTitle: 'Lead Full Stack Engineer',
          joiningDate: '2026-12-01',
          referenceDetails: 'MSFT-OFFER-2026-88',
          reason: 'Secured full-time employment through Career Bridge returnship program.',
        });

      expect(res.status).toBe(201);
      expect(res.body.ticket.category).toBe('JOB_JOINED');
      expect(res.body.ticket.status).toBe('PENDING');

      // STRICT VERIFICATION CHECK: User MUST NOT be marked placed automatically!
      const profile = await prisma.profile.findUnique({ where: { userId: careerBreakUserId } });
      expect(profile?.isPlaced).toBe(false);
      expect(profile?.placementVerified).toBe(false);
      expect(profile?.placementStatus).toBe('PENDING');
      expect(profile?.placementEmployer).toBe('Microsoft Corporation');
      expect(profile?.placementJobTitle).toBe('Lead Full Stack Engineer');
    });
  });

  describe('5. Returning After Maternity Leave Platform Request Rules', () => {
    it('blocks Maternity Return user from requesting Change to Maternity Leave', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${maternityReturnToken}`)
        .send({
          category: 'CHANGE_TO_MATERNITY',
          requestedValue: 'Currently on Maternity Leave',
          reason: 'Invalid category for returning after maternity leave.',
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Pregnancy or maternity options are not available/i);
    });

    it('allows Maternity Return user to request Change to Trying for a Job', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${maternityReturnToken}`)
        .send({
          category: 'CHANGE_TO_TRYING_JOB',
          requestedValue: 'Trying for a Job',
          reason: 'Post-maternity break completed, resuming job search.',
        });

      expect(res.status).toBe(201);
      expect(res.body.ticket.category).toBe('CHANGE_TO_TRYING_JOB');
      expect(res.body.ticket.status).toBe('PENDING');
    });

    it('allows Maternity Return user to submit Job Joined with employmentType (Returnship to Permanent)', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${maternityReturnToken}`)
        .send({
          category: 'JOB_JOINED',
          requestedValue: 'Data Analyst at Google',
          employerName: 'Google India',
          jobTitle: 'Data Analyst',
          employmentType: 'Returnship to Permanent',
          joiningDate: '2026-11-15',
          referenceDetails: 'GOOG-RETURN-2026',
          reason: 'Joined via Career Bridge returnship initiative.',
        });

      expect(res.status).toBe(201);
      expect(res.body.ticket.category).toBe('JOB_JOINED');
      expect(res.body.ticket.status).toBe('PENDING');

      // Verify user is NOT automatically marked placed!
      const profile = await prisma.profile.findUnique({ where: { userId: maternityReturnUserId } });
      expect(profile?.isPlaced).toBe(false);
      expect(profile?.placementVerified).toBe(false);
      expect(profile?.placementStatus).toBe('PENDING');
      expect(profile?.placementEmployer).toBe('Google India');
      expect(profile?.placementJobTitle).toBe('Data Analyst');
    });

    it('allows Maternity Return user to submit Other Profile Correction', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${maternityReturnToken}`)
        .send({
          category: 'PROFILE_CORRECTION',
          requestedValue: 'Correction to previous designation and years of experience',
          reason: 'Updated resume experience details.',
        });

      expect(res.status).toBe(201);
      expect(res.body.ticket.category).toBe('PROFILE_CORRECTION');
      expect(res.body.ticket.status).toBe('PENDING');
    });
  });

  describe('6. Admin Ticket Review, Approval & Placement Verification', () => {
    let maternityTicketId: string;
    let jobJoinedTicketId: string;

    beforeAll(async () => {
      // Find the pending tickets
      const pendingTickets = await prisma.supportTicket.findMany({
        where: {
          userId: { in: [pregnantUserId, careerBreakUserId] },
          status: 'PENDING',
        },
      });

      const matTkt = pendingTickets.find((t) => t.category === 'CHANGE_TO_MATERNITY');
      if (matTkt) maternityTicketId = matTkt.id;

      const jobTkt = pendingTickets.find((t) => t.category === 'JOB_JOINED');
      if (jobTkt) jobJoinedTicketId = jobTkt.id;
    });

    it('Admin can view tickets in Support Ticket Management', async () => {
      const res = await request(app)
        .get('/api/admin/tickets')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.tickets).toBeDefined();
      expect(res.body.tickets.length).toBeGreaterThanOrEqual(2);
    });

    it('Admin approves Change to Maternity Leave -> user journey is updated to MATERNITY_LEAVE with audit trail', async () => {
      expect(maternityTicketId).toBeDefined();

      const res = await request(app)
        .put(`/api/admin/tickets/${maternityTicketId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'APPROVED',
          adminNote: 'Hospital delivery proof verified.',
          adminResponse: 'Congratulations! Your account has been transitioned to Maternity Leave.',
        });

      expect(res.status).toBe(200);
      expect(res.body.ticket.status).toBe('APPROVED');

      // Verify profile update
      const updatedProfile = await prisma.profile.findUnique({ where: { userId: pregnantUserId } });
      expect(updatedProfile?.lifeSituation).toBe('MATERNITY_LEAVE');

      // Verify audit history created
      const audit = await prisma.journeyAuditHistory.findFirst({
        where: { userId: pregnantUserId, newJourney: 'MATERNITY_LEAVE' },
      });
      expect(audit).toBeDefined();
      expect(audit?.previousJourney).toBe('PREGNANT');
    });

    it('Admin verifies and approves Job Joined -> user is updated to Placed status with verified employment', async () => {
      expect(jobJoinedTicketId).toBeDefined();

      const res = await request(app)
        .put(`/api/admin/tickets/${jobJoinedTicketId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'APPROVED',
          adminNote: 'Offer letter from Microsoft Corporation verified with recruiter HR.',
          adminResponse: 'Congratulations Pooja! Your placement at Microsoft Corporation has been verified.',
        });

      expect(res.status).toBe(200);
      expect(res.body.ticket.status).toBe('APPROVED');

      // Verify candidate profile has officially become Placed Alumni
      const verifiedProfile = await prisma.profile.findUnique({ where: { userId: careerBreakUserId } });
      expect(verifiedProfile?.isPlaced).toBe(true);
      expect(verifiedProfile?.placementVerified).toBe(true);
      expect(verifiedProfile?.placementStatus).toBe('VERIFIED');
      expect(verifiedProfile?.placementEmployer).toBe('Microsoft Corporation');
      expect(verifiedProfile?.placementJobTitle).toBe('Lead Full Stack Engineer');
    });

    it('Admin rejects a ticket with remarks', async () => {
      // Create a test ticket for rejection
      const ticketToReject = await prisma.supportTicket.create({
        data: {
          ticketNumber: `TKT-REJECT-TEST-${Date.now()}`,
          userId: maternityUserId,
          category: 'PROFILE_CORRECTION',
          currentValue: 'Current',
          requestedValue: 'Incorrect title update',
          reason: 'Test reason',
          status: 'PENDING',
        },
      });

      const res = await request(app)
        .put(`/api/admin/tickets/${ticketToReject.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'REJECTED',
          adminNote: 'Unable to verify supporting credentials.',
          adminResponse: 'Your correction request was declined due to missing employer documentation.',
        });

      expect(res.status).toBe(200);
      expect(res.body.ticket.status).toBe('REJECTED');
      expect(res.body.ticket.adminResponse).toMatch(/declined due to missing/i);
    });
  });
});
