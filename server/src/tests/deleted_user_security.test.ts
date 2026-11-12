import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../index.js';
import prisma from '../prisma.js';
import { config } from '../config.js';

describe('Deleted User Security & Complete Authentication Lifecycle Tests', () => {
  let adminToken = '';
  let testUserToken = '';
  const testEmail = `test.delete.${Date.now()}@example.com`;
  const testPassword = 'TestPassword123!';
  let testUserId = '';

  beforeAll(async () => {
    // 1. Authenticate Admin
    const adminRes = await request(app)
      .post('/api/auth/demo-login')
      .send({ role: 'ADMIN' });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    // 2. Create a test Returner user with Profile
    const hashedPassword = await bcrypt.hash(testPassword, 10);
    const createdUser = await prisma.user.create({
      data: {
        email: testEmail.toLowerCase(),
        password: hashedPassword,
        role: 'RETURNER',
        status: 'ACTIVE',
        profile: {
          create: {
            fullName: 'Test Returner Candidate',
            lifeSituation: 'CAREER_BREAK_RETURN',
            targetRole: 'Quality Assurance Lead',
            readinessScore: 75,
          },
        },
      },
      include: { profile: true },
    });

    testUserId = createdUser.id;

    // Generate JWT for the test user
    testUserToken = jwt.sign(
      { id: testUserId, email: testEmail, role: 'RETURNER', status: 'ACTIVE' },
      config.jwtSecret,
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    // Clean up test records
    try {
      await prisma.profile.deleteMany({ where: { userId: testUserId } });
      await prisma.user.deleteMany({ where: { id: testUserId } });
    } catch {
      // ignore
    }
  });

  it('1. Active user can log in normally and access /api/auth/me', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: testPassword,
        role: 'RETURNER',
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeDefined();
    expect(loginRes.body.user.email).toBe(testEmail);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.id).toBe(testUserId);
  });

  it('2. Admin can update account status to SUSPENDED -> user is immediately blocked with 403', async () => {
    // Admin suspends test user
    const suspendRes = await request(app)
      .put(`/api/admin/users/${testUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED' });

    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.user.status).toBe('SUSPENDED');

    // Attempt login with suspended account credentials -> Denied 403
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: testPassword,
        role: 'RETURNER',
      });

    expect(loginRes.status).toBe(403);
    expect(loginRes.body.error).toMatch(/suspended/i);

    // Attempt protected API access with suspended token -> Denied 403
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${testUserToken}`);

    expect(meRes.status).toBe(403);
    expect(meRes.body.error).toMatch(/suspended/i);
  });

  it('3. Admin reactivates account -> user can log in again', async () => {
    const reactivateRes = await request(app)
      .put(`/api/admin/users/${testUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });

    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.user.status).toBe('ACTIVE');

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: testPassword,
        role: 'RETURNER',
      });

    expect(loginRes.status).toBe(200);
  });

  it('4. If application profile is deleted, login is denied and /api/auth/me returns 401', async () => {
    // Delete profile record only (leaving User intact)
    await prisma.profile.deleteMany({ where: { userId: testUserId } });

    // Attempt login -> Denied because returner profile is missing
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: testPassword,
        role: 'RETURNER',
      });

    expect(loginRes.status).toBe(401);
    expect(loginRes.body.error).toMatch(/profile/i);

    // Attempt to access /api/auth/me -> Denied 401
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${testUserToken}`);

    expect(meRes.status).toBe(401);
    expect(meRes.body.error).toMatch(/profile/i);
  });

  it('5. Deleted user cannot log in and auto-recreation does NOT occur', async () => {
    // Delete test user completely from application database
    await prisma.user.deleteMany({ where: { id: testUserId } });

    // Attempt login with previous credentials -> Denied 401
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: testPassword,
        role: 'RETURNER',
      });

    expect(loginRes.status).toBe(401);

    // Attempt protected API access with old token -> Denied 401
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${testUserToken}`);

    expect(meRes.status).toBe(401);

    // Verify user was NOT auto-recreated in database
    const userInDb = await prisma.user.findUnique({
      where: { id: testUserId },
    });
    expect(userInDb).toBeNull();
  });

  it('6. Admin workflow: DELETE /api/admin/users/:id permanently deletes account & logs action', async () => {
    // Create a temporary user for testing admin deletion
    const tempEmail = `temp.admin.delete.${Date.now()}@example.com`;
    const tempPasswordHash = await bcrypt.hash('TempPass123!', 10);
    const tempUser = await prisma.user.create({
      data: {
        email: tempEmail,
        password: tempPasswordHash,
        role: 'RETURNER',
        status: 'ACTIVE',
        profile: {
          create: {
            fullName: 'Temp Deletee',
            lifeSituation: 'CAREER_BREAK_RETURN',
          },
        },
      },
    });

    // Admin executes permanent deletion
    const deleteRes = await request(app)
      .delete(`/api/admin/users/${tempUser.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.message).toMatch(/permanently deleted/i);

    // Verify user is gone from application database
    const verifyUser = await prisma.user.findUnique({ where: { id: tempUser.id } });
    expect(verifyUser).toBeNull();

    // Verify audit log entry exists
    const auditLog = await prisma.auditLog.findFirst({
      where: {
        action: 'USER_ACCOUNT_PERMANENTLY_DELETED',
        details: { contains: tempEmail },
      },
    });
    expect(auditLog).toBeDefined();
  });

  it('7. Admin cannot delete their own active administrator account', async () => {
    const adminMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);

    const adminId = adminMe.body.user.id;

    const selfDeleteRes = await request(app)
      .delete(`/api/admin/users/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(selfDeleteRes.status).toBe(400);
    expect(selfDeleteRes.body.error).toMatch(/cannot delete your own/i);
  });
});

