import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const updateProfileSchema = z.object({
  fullName: z.string().min(2).optional(),
  phone: z.string().optional().nullable(),
  headline: z.string().optional().nullable(),
  bio: z.string().optional().nullable(),
  lifeSituation: z.enum(['PREGNANT', 'MATERNITY_LEAVE', 'CAREER_BREAK_RETURN', 'MATERNITY_RETURN', 'CAREGIVER_BREAK']).optional().nullable(),
  pregnancyStage: z.string().optional().nullable(),
  expectedDeliveryDate: z.string().optional().nullable(),
  hospitalPreference: z.string().optional().nullable(),
  leaveStartDate: z.string().optional().nullable(),
  expectedReturnDate: z.string().optional().nullable(),
  childcarePreference: z.string().optional().nullable(),
  previousRole: z.string().optional().nullable(),
  previousCompany: z.string().optional().nullable(),
  previousCTC: z.string().optional().nullable(),
  previousIndustry: z.string().optional().nullable(),
  previousEmploymentDetails: z.string().optional().nullable(),
  yearsExperience: z.union([z.number(), z.string()]).transform(v => typeof v === 'string' ? parseInt(v, 10) : v).optional().nullable(),
  breakStartDate: z.string().optional().nullable(),
  breakDuration: z.string().optional().nullable(),
  breakReason: z.string().optional().nullable(),
  breakReasonOther: z.string().optional().nullable(),
  healthcareSupportPreferences: z.string().optional().nullable(),
  postpartumSupportPreferences: z.string().optional().nullable(),
  additionalSupportRequirements: z.string().optional().nullable(),
  skills: z.string().optional().nullable(),
  careerGoals: z.string().optional().nullable(),
  targetRole: z.string().optional().nullable(),
  preferredLocation: z.string().optional().nullable(),
  workPreference: z.string().optional().nullable(),
  availability: z.string().optional().nullable(),
  preferredLearning: z.string().optional().nullable(),
  profileVisibility: z.enum(['PUBLIC', 'EMPLOYERS_ONLY', 'PRIVATE']).optional(),
  consentAccepted: z.boolean().optional(),
  uan: z.string().optional().nullable(),
});

// Calculate readiness score (0 - 100)
function computeReadinessScore(profile: any, passportCount: number, completedCoursesCount: number): number {
  let score = 30; // base score

  if (profile.skills && profile.skills.length > 5) score += 15;
  if (profile.headline && profile.headline.length > 5) score += 10;
  if (profile.targetRole) score += 10;
  if (profile.breakReason) score += 5;
  if (profile.careerGoals) score += 10;
  
  // Passport entries boost score
  if (passportCount >= 1) score += 5;
  if (passportCount >= 3) score += 10;
  
  // Completed courses boost score
  if (completedCoursesCount >= 1) score += 5;

  return Math.min(100, score);
}

// GET /api/profile
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    // Ensure User row exists in SQLite before Profile creation to satisfy foreign key constraint
    let user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user && req.user!.email) {
      user = await prisma.user.findUnique({ where: { email: req.user!.email.toLowerCase() } });
    }
    if (!user) {
      user = await prisma.user.upsert({
        where: { id: req.user!.id },
        update: {},
        create: {
          id: req.user!.id,
          email: req.user!.email || `${req.user!.id}@careerbridge.org`,
          password: '[AUTH_MANAGED]',
          role: req.user!.role || 'RETURNER',
        },
      });
    }

    let profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });

    if (!profile) {
      profile = await prisma.profile.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          fullName: req.user!.role === 'ADMIN' ? 'Platform Administrator' : req.user!.role === 'EMPLOYER' ? 'Partner Recruiter' : 'Career Returner',
          readinessScore: 60,
        },
      });
    }

    const passportCount = await prisma.careerGapPassportEntry.count({
      where: { userId: req.user!.id },
    });

    const completedCoursesCount = await prisma.learningProgress.count({
      where: { userId: req.user!.id, status: 'COMPLETED' },
    });

    const readinessScore = computeReadinessScore(profile, passportCount, completedCoursesCount);

    if (profile.readinessScore !== readinessScore) {
      profile = await prisma.profile.update({
        where: { id: profile.id },
        data: { readinessScore },
      });
    }

    res.json({ profile, stats: { passportCount, completedCoursesCount } });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch profile' });
  }
});

// PUT /api/profile
router.put('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = updateProfileSchema.parse(req.body);

    // SECURITY ENFORCEMENT: Career journey status is restricted and can ONLY be updated by an Administrator.
    // Regular users must raise a Support Ticket to request journey changes.
    if (req.user!.role !== 'ADMIN') {
      delete (validated as any).lifeSituation;
    }

    const passportCount = await prisma.careerGapPassportEntry.count({
      where: { userId: req.user!.id },
    });

    const completedCoursesCount = await prisma.learningProgress.count({
      where: { userId: req.user!.id, status: 'COMPLETED' },
    });

    const readinessScore = computeReadinessScore(validated, passportCount, completedCoursesCount);

    // Filter out fields not present on the Prisma Profile model (e.g. uan, hospitalPreference)
    const { uan, hospitalPreference, ...allowedProfileFields } = validated;
    const profilePayload: any = { ...allowedProfileFields };
    if (hospitalPreference && !profilePayload.preferredHospitalName) {
      profilePayload.preferredHospitalName = hospitalPreference;
    }

    const updated = await prisma.profile.upsert({
      where: { userId: req.user!.id },
      update: {
        ...profilePayload,
        readinessScore,
      },
      create: {
        userId: req.user!.id,
        fullName: validated.fullName || 'Career Returner',
        ...profilePayload,
        readinessScore,
      },
    });

    res.json({ message: 'Profile updated successfully', profile: updated });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Failed to update profile' });
  }
});

// POST /api/profile/placement-request
// When a Returning Professional secures employment, they submit placement details for Admin review and verification
router.post('/placement-request', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { employer, jobTitle, placementDate, notes } = req.body;

    if (!employer || !jobTitle) {
      return res.status(400).json({ error: 'Company/Employer name and Job Title are required.' });
    }

    const dateVal = placementDate ? new Date(placementDate) : new Date();

    // 1. Update user profile with placement details marked as PENDING (not yet verified)
    const profile = await prisma.profile.update({
      where: { userId: req.user!.id },
      data: {
        placementEmployer: employer,
        placementJobTitle: jobTitle,
        placementDate: dateVal,
        placementStatus: 'PENDING',
        placementVerified: false,
        isPlaced: false, // Verification by Admin is strictly required
      },
    });

    // 2. Automatically generate an actionable Support Ticket for Admin review
    const ticketCount = await prisma.supportTicket.count();
    const ticketNumber = `TKT-${new Date().getFullYear()}-${String(ticketCount + 1).padStart(4, '0')}`;

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        userId: req.user!.id,
        category: 'CONFIRM_PLACEMENT',
        currentValue: 'Active Returning Professional',
        requestedValue: `${jobTitle} at ${employer}`,
        reason: `Alumni Placement Verification: Candidate reported securing employment at ${employer} as ${jobTitle}.${notes ? ' Additional Notes: ' + notes : ''}`,
        status: 'PENDING',
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'SUBMIT_PLACEMENT_CONFIRMATION',
        details: `Reported placement at ${employer} as ${jobTitle} for Admin verification. Ticket: ${ticketNumber}`,
      },
    });

    res.json({
      message: 'Placement details submitted successfully! Your submission will be reviewed and verified by an Administrator.',
      profile,
      ticket,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to submit placement confirmation request' });
  }
});

export default router;
