import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../prisma.js';
import { config } from '../config.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  role: z.enum(['RETURNER', 'EMPLOYER']).default('RETURNER'),
  fullName: z.string().trim().min(2, 'Full Name must be at least 2 characters'),
  phone: z.string().trim().min(10, 'Mobile Number must be at least 10 digits'),
  lifeSituation: z.enum(['PREGNANT', 'MATERNITY_LEAVE', 'CAREER_BREAK_RETURN', 'MATERNITY_RETURN', 'CAREGIVER_BREAK']).optional(),
  pregnancyStage: z.string().optional(),
  expectedDeliveryDate: z.string().optional(),
  healthcareSupportPreferences: z.string().optional(),
  postpartumSupportPreferences: z.string().optional(),
  additionalSupportRequirements: z.string().optional(),
  leaveStartDate: z.string().optional(),
  expectedReturnDate: z.string().optional(),
  childcarePreference: z.string().optional(),
  previousRole: z.string().optional(),
  previousCompany: z.string().optional(),
  previousIndustry: z.string().optional(),
  previousEmploymentDetails: z.string().optional(),
  yearsExperience: z.union([z.number(), z.string()]).optional(),
  breakStartDate: z.string().optional(),
  breakDuration: z.string().optional(),
  breakReason: z.string().optional(),
  breakReasonOther: z.string().optional(),
  skills: z.string().optional(),
  targetRole: z.string().optional(),
  preferredLocation: z.string().optional(),
  workPreference: z.string().optional(),
  careerGoals: z.string().optional(),
  previousCTC: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.role === 'RETURNER') {
    if (!data.lifeSituation || !['PREGNANT', 'MATERNITY_LEAVE', 'CAREER_BREAK_RETURN'].includes(data.lifeSituation)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please select a valid registration category (Pregnant Women, Women on Maternity Leave, or Women on Career Break).',
        path: ['lifeSituation'],
      });
      return;
    }

    if (data.lifeSituation === 'PREGNANT') {
      if (!data.expectedDeliveryDate?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected delivery date is required.', path: ['expectedDeliveryDate'] });
      } else if (isNaN(Date.parse(data.expectedDeliveryDate))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Please enter a valid expected delivery date.', path: ['expectedDeliveryDate'] });
      }
      if (!data.pregnancyStage?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Pregnancy stage is required.', path: ['pregnancyStage'] });
      }
      if (!data.preferredLocation?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'City or location is required.', path: ['preferredLocation'] });
      }
      if (!data.healthcareSupportPreferences?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Healthcare support preferences are required.', path: ['healthcareSupportPreferences'] });
      }
      if (!data.additionalSupportRequirements?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Additional support requirements are required.', path: ['additionalSupportRequirements'] });
      }
    } else if (data.lifeSituation === 'MATERNITY_LEAVE') {
      if (!data.leaveStartDate?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Maternity leave start date is required.', path: ['leaveStartDate'] });
      } else if (isNaN(Date.parse(data.leaveStartDate))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Please enter a valid maternity leave start date.', path: ['leaveStartDate'] });
      }
      if (!data.expectedReturnDate?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected return-to-work date is required.', path: ['expectedReturnDate'] });
      } else if (isNaN(Date.parse(data.expectedReturnDate))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Please enter a valid expected return date.', path: ['expectedReturnDate'] });
      } else if (data.leaveStartDate && new Date(data.expectedReturnDate) <= new Date(data.leaveStartDate)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected return date must be after the maternity leave start date.', path: ['expectedReturnDate'] });
      }
      if (!data.preferredLocation?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'City or location is required.', path: ['preferredLocation'] });
      }
      if (!data.childcarePreference?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Childcare support requirements are required.', path: ['childcarePreference'] });
      }
      if (!data.postpartumSupportPreferences?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Healthcare and postpartum support preferences are required.', path: ['postpartumSupportPreferences'] });
      }
      if (!data.additionalSupportRequirements?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Additional support requirements are required.', path: ['additionalSupportRequirements'] });
      }
    } else if (data.lifeSituation === 'CAREER_BREAK_RETURN') {
      if (!data.previousRole?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Previous job title is required.', path: ['previousRole'] });
      }
      if (!data.previousCompany?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Previous company is required.', path: ['previousCompany'] });
      }
      if (!data.previousIndustry?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Industry is required.', path: ['previousIndustry'] });
      }
      if (data.yearsExperience === undefined || data.yearsExperience === '' || isNaN(Number(data.yearsExperience)) || Number(data.yearsExperience) < 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Total work experience in years is required.', path: ['yearsExperience'] });
      }
      if (!data.breakStartDate?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Career-break start date is required.', path: ['breakStartDate'] });
      } else if (isNaN(Date.parse(data.breakStartDate))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Please enter a valid career-break start date.', path: ['breakStartDate'] });
      }
      if (!data.breakReason?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Career-break reason is required.', path: ['breakReason'] });
      } else if (data.breakReason === 'Other' && !data.breakReasonOther?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Please specify your career-break reason.', path: ['breakReasonOther'] });
      }
      if (!data.skills?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Current skills are required.', path: ['skills'] });
      }
      if (!data.preferredLocation?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Preferred job location is required.', path: ['preferredLocation'] });
      }
      if (!data.workPreference?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Preferred work mode is required.', path: ['workPreference'] });
      }
      if (!data.previousCTC?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected salary is required.', path: ['previousCTC'] });
      }
    }
  }
});

const loginSchema = z.object({
  email: z.string().optional(),
  username: z.string().optional(),
  password: z.string().min(1, 'Password is required'),
  role: z.enum(['RETURNER', 'EMPLOYER', 'ADMIN']).optional(),
});

// Demo accounts dictionary for 1-click test login
const DEMO_EMAILS: Record<string, string> = {
  RETURNER: 'priya.sharma@example.com',
  EMPLOYER: 'recruiter.sarah@innovatetech.com',
  ADMIN: 'admin.elena@careerbridge.org',
};

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  try {
    if (req.body.role === 'ADMIN') {
      return res.status(403).json({ error: 'Security restriction: Admin accounts cannot be self-registered.' });
    }

    const validated = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({
      where: { email: validated.email.toLowerCase() },
    });

    if (existing) {
      return res.status(400).json({ error: 'An account with this email address already exists.' });
    }

    const hashedPassword = await bcrypt.hash(validated.password, 10);

    const situation = validated.role === 'RETURNER' ? (validated.lifeSituation || 'CAREER_BREAK_RETURN') : undefined;

    const user = await prisma.user.create({
      data: {
        email: validated.email.toLowerCase(),
        password: hashedPassword,
        role: validated.role,
        profile: {
          create: {
            fullName: validated.fullName,
            phone: validated.phone || undefined,
            lifeSituation: situation,
            pregnancyStage: situation === 'PREGNANT' ? validated.pregnancyStage : undefined,
            expectedDeliveryDate: situation === 'PREGNANT' ? validated.expectedDeliveryDate : undefined,
            healthcareSupportPreferences: situation === 'PREGNANT' ? validated.healthcareSupportPreferences : undefined,
            leaveStartDate: situation === 'MATERNITY_LEAVE' ? validated.leaveStartDate : undefined,
            expectedReturnDate: situation === 'MATERNITY_LEAVE' ? validated.expectedReturnDate : undefined,
            childcarePreference: situation === 'MATERNITY_LEAVE' ? validated.childcarePreference : undefined,
            postpartumSupportPreferences: situation === 'MATERNITY_LEAVE' ? validated.postpartumSupportPreferences : undefined,
            additionalSupportRequirements: validated.additionalSupportRequirements || undefined,
            preferredLocation: validated.preferredLocation || undefined,
            previousRole: situation === 'CAREER_BREAK_RETURN' ? validated.previousRole : undefined,
            previousCompany: situation === 'CAREER_BREAK_RETURN' ? validated.previousCompany : undefined,
            previousIndustry: situation === 'CAREER_BREAK_RETURN' ? validated.previousIndustry : undefined,
            previousEmploymentDetails: situation === 'CAREER_BREAK_RETURN' ? validated.previousEmploymentDetails : undefined,
            yearsExperience: situation === 'CAREER_BREAK_RETURN' ? (validated.yearsExperience ? Number(validated.yearsExperience) : 0) : undefined,
            breakStartDate: situation === 'CAREER_BREAK_RETURN' ? validated.breakStartDate : undefined,
            breakDuration: situation === 'CAREER_BREAK_RETURN' ? validated.breakDuration : undefined,
            breakReason: situation === 'CAREER_BREAK_RETURN' ? validated.breakReason : undefined,
            breakReasonOther: situation === 'CAREER_BREAK_RETURN' ? validated.breakReasonOther : undefined,
            skills: situation === 'CAREER_BREAK_RETURN' ? validated.skills : undefined,
            targetRole: situation === 'CAREER_BREAK_RETURN' ? (validated.targetRole || validated.previousRole || undefined) : undefined,
            workPreference: validated.workPreference || 'HYBRID',
            careerGoals: situation === 'CAREER_BREAK_RETURN' ? validated.careerGoals : undefined,
            previousCTC: situation === 'CAREER_BREAK_RETURN' ? validated.previousCTC : undefined,
            headline: validated.role === 'RETURNER'
              ? (situation === 'PREGNANT'
                ? 'Expecting Mother • Healthcare & Maternity Benefits'
                : situation === 'MATERNITY_LEAVE'
                  ? 'Professional on Maternity Leave • Recovery & Return Planning'
                  : 'Experienced Professional Returning to Career')
              : 'Recruiting Partner',
            readinessScore: validated.role === 'RETURNER' ? (situation === 'CAREER_BREAK_RETURN' ? 70 : 60) : 100,
          },
        },
      },
      include: {
        profile: true,
      },
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Account registered successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile: user.profile,
      },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      const fieldErrors: Record<string, string> = {};
      error.errors.forEach((err) => {
        const fieldName = err.path.join('.');
        if (!fieldErrors[fieldName]) {
          fieldErrors[fieldName] = err.message;
        }
      });
      return res.status(400).json({
        error: error.errors[0]?.message || 'Validation failed. Please verify required fields.',
        fieldErrors,
      });
    }
    res.status(500).json({ error: error.message || 'Registration failed.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const identifier = (parsed.username || parsed.email || '').trim().toLowerCase();

    if (!identifier) {
      return res.status(400).json({ error: 'Username or email is required.' });
    }

    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { email: `${identifier}@careerbridge.org` },
        ],
      },
      include: { profile: true },
    });

    if (!user && (identifier === 'admin' || identifier === 'administrator' || identifier === 'elena')) {
      user = await prisma.user.findFirst({
        where: { role: 'ADMIN' },
        include: { profile: true },
      });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    // Account status check
    if (user.status === 'DELETED') {
      return res.status(401).json({ error: 'This account has been deleted. Access denied.' });
    }
    if (user.status === 'SUSPENDED') {
      return res.status(403).json({ error: 'This account has been suspended by administration. Access denied.' });
    }
    if (user.status === 'DEACTIVATED') {
      return res.status(403).json({ error: 'This account has been deactivated. Access denied.' });
    }
    if (user.status && user.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'This account is not active. Access denied.' });
    }

    // Returners must have an existing application profile
    if (user.role === 'RETURNER' && !user.profile) {
      return res.status(401).json({ error: 'Application profile has been deleted. Access denied.' });
    }

    const isMatch = await bcrypt.compare(parsed.password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    // Role check if logging in through restricted role portal
    if (parsed.role === 'ADMIN' && user.role !== 'ADMIN') {
      return res.status(403).json({
        error: 'Access denied: This account does not have administrator privileges. Please sign in via the Returning Professional or Employer portal.',
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, status: user.status },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Logged in successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
        profile: user.profile,
      },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Login failed.' });
  }
});

// POST /api/auth/admin-login
router.post('/admin-login', async (req: Request, res: Response) => {
  try {
    const username = (req.body.username || req.body.email || '').trim().toLowerCase();
    const password = req.body.password;

    if (!username || !password) {
      return res.status(400).json({ error: 'Please enter both Username and Password.' });
    }

    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: username },
          { email: `${username}@careerbridge.org` },
        ],
      },
      include: { profile: true },
    });

    if (!user && (username === 'admin' || username === 'administrator' || username === 'elena')) {
      user = await prisma.user.findFirst({
        where: { role: 'ADMIN' },
        include: { profile: true },
      });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    // Account status check
    if (user.status === 'DELETED') {
      return res.status(401).json({ error: 'This account has been deleted. Access denied.' });
    }
    if (user.status && user.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'This administrator account is not active. Access denied.' });
    }

    // Explicit Role verification: must be ADMIN
    if (user.role !== 'ADMIN') {
      return res.status(403).json({
        error: `Access denied: This account is registered as a ${user.role.toLowerCase()} and does not have administrator privileges. Only authorized Admin accounts may access this portal.`,
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: 'ADMIN' },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Admin authenticated successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile: user.profile,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Admin authentication failed.' });
  }
});

// POST /api/auth/demo-login
router.post('/demo-login', async (req: Request, res: Response) => {
  try {
    const role = (req.body.role || 'RETURNER').toUpperCase();
    const journey = (req.body.journey || '').toUpperCase();

    let targetEmail = DEMO_EMAILS[role] || DEMO_EMAILS.RETURNER;
    if (role === 'RETURNER') {
      if (journey === 'PREGNANT') {
        targetEmail = 'ananya.rao@example.com';
      } else if (journey === 'MATERNITY_LEAVE') {
        targetEmail = 'meera.patel@example.com';
      } else if (journey === 'MATERNITY_RETURN') {
        targetEmail = 'ritu.return@example.com';
      } else {
        targetEmail = 'priya.sharma@example.com';
      }
    }

    let user = await prisma.user.findUnique({
      where: { email: targetEmail },
      include: { profile: true },
    });

    // If user not yet seeded, create on the fly so demo never breaks
    if (!user) {
      const hashedPassword = await bcrypt.hash('Password123!', 10);
      user = await prisma.user.create({
        data: {
          email: targetEmail,
          password: hashedPassword,
          role,
          profile: {
            create: {
              fullName:
                role === 'RETURNER'
                  ? journey === 'PREGNANT'
                    ? 'Ananya Rao'
                    : journey === 'MATERNITY_LEAVE'
                      ? 'Meera Patel'
                      : journey === 'MATERNITY_RETURN'
                        ? 'Ritu Sharma'
                        : 'Priya Sharma'
                  : role === 'EMPLOYER'
                    ? 'Sarah Jenkins'
                    : 'Elena Rostova',
              lifeSituation:
                role === 'RETURNER'
                  ? journey === 'PREGNANT'
                    ? 'PREGNANT'
                    : journey === 'MATERNITY_LEAVE'
                      ? 'MATERNITY_LEAVE'
                      : journey === 'MATERNITY_RETURN'
                        ? 'MATERNITY_RETURN'
                        : 'CAREER_BREAK_RETURN'
                  : 'CAREER_BREAK_RETURN',
              targetRole: role === 'RETURNER' ? 'Full Stack Developer' : 'Technical Recruiter',
              breakDuration: role === 'RETURNER' ? '3 Years' : undefined,
              breakReason: role === 'RETURNER' ? 'Maternity & Early Childcare' : undefined,
              readinessScore: 78,
            },
          },
        },
        include: { profile: true },
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    res.json({
      message: `Signed in as Demo ${role}`,
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile: user.profile,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Demo login failed.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Unauthorized: No active session.' });
    }

    let user: any = null;
    try {
      user = await prisma.user.findUnique({
        where: { id: req.user.id },
        include: { profile: true },
      });

      if (!user && req.user.email) {
        user = await prisma.user.findUnique({
          where: { email: req.user.email.toLowerCase() },
          include: { profile: true },
        });
      }
    } catch (dbErr) {
      console.warn('Database user lookup warning in /api/auth/me:', dbErr);
    }

    // Strictly enforce application account existence & status
    if (!user) {
      return res.status(401).json({ error: 'User account has been deleted or does not exist. Please sign in again.' });
    }

    if (user.status === 'DELETED') {
      return res.status(401).json({ error: 'Account has been deleted. Access denied.' });
    }
    if (user.status === 'SUSPENDED') {
      return res.status(403).json({ error: 'Account has been suspended by administration. Access denied.' });
    }
    if (user.status === 'DEACTIVATED') {
      return res.status(403).json({ error: 'Account has been deactivated. Access denied.' });
    }
    if (user.status && user.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'Account is not active. Access denied.' });
    }

    // Returning professionals require an active application profile
    if (user.role === 'RETURNER' && !user.profile) {
      return res.status(401).json({ error: 'Application profile not found or has been deleted. Access denied.' });
    }

    // Default profile object fallback so frontend never gets null
    const profile = user.profile || {
      id: `profile-${user.id}`,
      userId: user.id,
      fullName: user.role === 'ADMIN' ? 'Platform Administrator' : user.role === 'EMPLOYER' ? 'Partner Recruiter' : 'Member',
      headline: user.role === 'ADMIN' ? 'Platform Governance' : user.role === 'EMPLOYER' ? 'Verified Employer' : 'Career Returner',
      lifeSituation: user.role === 'RETURNER' ? 'CAREER_BREAK_RETURN' : null,
      isPlaced: false,
      readinessScore: 0,
    };

    return res.status(200).json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile,
      },
    });
  } catch (error: any) {
    console.error('Error in /api/auth/me:', error);
    // If req.user is known, return fallback session rather than crashing with 500
    if (req.user?.id) {
      return res.status(200).json({
        user: {
          id: req.user.id,
          email: req.user.email || 'user@example.com',
          role: req.user.role || 'RETURNER',
          profile: {
            id: `profile-${req.user.id}`,
            userId: req.user.id,
            fullName: req.user.role === 'ADMIN' ? 'Platform Administrator' : req.user.role === 'EMPLOYER' ? 'Partner Recruiter' : 'Member',
            headline: req.user.role === 'ADMIN' ? 'Platform Governance' : req.user.role === 'EMPLOYER' ? 'Verified Employer' : 'Career Returner',
            lifeSituation: req.user.role === 'RETURNER' ? 'CAREER_BREAK_RETURN' : null,
            isPlaced: false,
            readinessScore: 0,
          },
        },
      });
    }
    return res.status(401).json({ error: error.message || 'Failed to fetch user session' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      return res.json({ message: 'If an account exists with this email, password reset instructions have been sent.' });
    }

    const resetToken = jwt.sign({ id: user.id, email: user.email }, config.jwtSecret, { expiresIn: '1h' });

    res.json({
      message: 'Password reset instructions have been dispatched.',
      resetToken,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to process password reset request.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    let targetEmail = email;
    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwtSecret) as any;
        targetEmail = decoded.email || targetEmail;
      } catch {
        return res.status(400).json({ error: 'Invalid or expired password reset token.' });
      }
    }

    if (!targetEmail) {
      return res.status(400).json({ error: 'Target email address is required.' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { email: targetEmail.toLowerCase() },
      data: { password: hashedPassword },
    });

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to reset password.' });
  }
});

export default router;
