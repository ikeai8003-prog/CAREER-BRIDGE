import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const createTicketSchema = z.object({
  category: z.enum([
    'CHANGE_TO_MATERNITY',
    'CHANGE_TO_TRYING_JOB',
    'JOB_JOINED',
    'PROFILE_CORRECTION',
    'CHANGE_JOURNEY',
    'PREGNANT_TO_MATERNITY',
    'MATERNITY_TO_RETURN',
    'PERSONAL_INFO',
    'PROFESSIONAL_INFO',
    'EMPLOYMENT_DETAILS',
    'CONFIRM_PLACEMENT',
    'RESTRICTED_PROFILE_UPDATE',
    'OTHER',
  ]),
  currentValue: z.string().optional().nullable(),
  requestedValue: z.string().min(1, 'Requested change is required'),
  reason: z.string().min(5, 'Please provide a clear reason for your request'),
  attachmentUrl: z.string().optional().nullable(),
  attachmentName: z.string().optional().nullable(),
  employerName: z.string().optional().nullable(),
  jobTitle: z.string().optional().nullable(),
  joiningDate: z.string().optional().nullable(),
  employmentType: z.string().optional().nullable(),
  referenceDetails: z.string().optional().nullable(),
});

/**
 * Generate a clean, unique human-readable ticket number (e.g. TKT-2026-7842)
 */
function generateTicketNumber(): string {
  const year = new Date().getFullYear();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `TKT-${year}-${randomSuffix}`;
}

// POST /api/tickets - User raises a profile or journey change request
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    // 1. Recruiter Access Control: Recruiters cannot create support tickets
    if (req.user!.role === 'EMPLOYER' || (req.user!.role as string) === 'RECRUITER') {
      return res.status(403).json({ error: 'Access denied: Recruiters cannot access or raise support tickets.' });
    }

    const validated = createTicketSchema.parse(req.body);

    // 2. Fetch user profile to inspect their verified current journey
    const userProfile = await prisma.profile.findUnique({
      where: { userId: req.user!.id },
    });

    const currentSituation = userProfile?.lifeSituation || 'CAREER_BREAK_RETURN';
    let currentValue = validated.currentValue || currentSituation;

    // 3. Security: Validate that the requested category is valid for the user's current journey
    const isPregnant = currentSituation === 'PREGNANT';
    const isMaternity = currentSituation === 'MATERNITY_LEAVE';
    const isCareerBreak = ['CAREER_BREAK', 'CAREER_BREAK_RETURN', 'CAREGIVER_BREAK'].includes(currentSituation);
    const isMaternityReturn = currentSituation === 'MATERNITY_RETURN';

    if (isPregnant) {
      const allowedPregnantCategories = [
        'CHANGE_TO_MATERNITY',
        'CHANGE_TO_TRYING_JOB',
        'JOB_JOINED',
        'PREGNANT_TO_MATERNITY',
      ];
      if (!allowedPregnantCategories.includes(validated.category)) {
        return res.status(403).json({
          error:
            'Currently Pregnant users can only request: 1. Change to Maternity Leave, 2. Change to Trying for a Job, or 3. Change to Job Joined.',
        });
      }
    } else if (isMaternity) {
      if (['CHANGE_TO_MATERNITY', 'PREGNANT_TO_MATERNITY'].includes(validated.category)) {
        return res.status(403).json({
          error: 'You are currently on Maternity Leave. Change to Maternity Leave is not available.',
        });
      }
      const allowedMaternityCategories = [
        'CHANGE_TO_TRYING_JOB',
        'JOB_JOINED',
        'PROFILE_CORRECTION',
        'MATERNITY_TO_RETURN',
        'PERSONAL_INFO',
        'PROFESSIONAL_INFO',
        'EMPLOYMENT_DETAILS',
        'OTHER',
      ];
      if (!allowedMaternityCategories.includes(validated.category)) {
        return res.status(403).json({
          error:
            'Women on Maternity Leave can only request: 1. Change to Trying for a Job, 2. Change to Job Joined, or 3. Other Profile Correction.',
        });
      }
    } else if (isCareerBreak) {
      if (['CHANGE_TO_MATERNITY', 'PREGNANT_TO_MATERNITY', 'MATERNITY_TO_RETURN'].includes(validated.category)) {
        return res.status(403).json({
          error: 'Pregnancy or maternity options are not applicable for career break users.',
        });
      }
      const allowedCareerBreakCategories = [
        'CHANGE_TO_TRYING_JOB',
        'JOB_JOINED',
        'PROFILE_CORRECTION',
        'CHANGE_JOURNEY',
        'CONFIRM_PLACEMENT',
        'PERSONAL_INFO',
        'PROFESSIONAL_INFO',
        'EMPLOYMENT_DETAILS',
        'RESTRICTED_PROFILE_UPDATE',
        'OTHER',
      ];
      if (!allowedCareerBreakCategories.includes(validated.category)) {
        return res.status(403).json({
          error:
            'Women on Career Break can only request: 1. Change to Trying for a Job, 2. Change to Job Joined, or 3. Other Profile Correction.',
        });
      }
    } else if (isMaternityReturn) {
      if (['CHANGE_TO_MATERNITY', 'PREGNANT_TO_MATERNITY'].includes(validated.category)) {
        return res.status(403).json({
          error: 'Pregnancy or maternity options are not available for your current journey.',
        });
      }
      const allowedReturnCategories = [
        'CHANGE_TO_TRYING_JOB',
        'JOB_JOINED',
        'PROFILE_CORRECTION',
        'CONFIRM_PLACEMENT',
        'PERSONAL_INFO',
        'PROFESSIONAL_INFO',
        'EMPLOYMENT_DETAILS',
        'OTHER',
      ];
      if (!allowedReturnCategories.includes(validated.category)) {
        return res.status(403).json({
          error:
            'Returning professionals can only request: 1. Change to Trying for a Job, 2. Change to Job Joined, or 3. Other Profile Correction.',
        });
      }
    }

    // 4. Prevent duplicate pending requests for the same change
    const existingPending = await prisma.supportTicket.findFirst({
      where: {
        userId: req.user!.id,
        category: validated.category,
        status: 'PENDING',
      },
    });

    if (existingPending) {
      return res.status(400).json({
        error: `You already have an active pending request (${existingPending.ticketNumber}) for this category. Please wait for administrator review.`,
      });
    }

    // 5. Build requestedValue and supporting details for JOB_JOINED
    let finalRequestedValue = validated.requestedValue;
    if (validated.category === 'JOB_JOINED') {
      const parts: string[] = [];
      if (validated.jobTitle && validated.employerName) {
        parts.push(`${validated.jobTitle} at ${validated.employerName}`);
      } else {
        parts.push(validated.requestedValue);
      }
      if (validated.employmentType) {
        parts.push(`Type: ${validated.employmentType}`);
      }
      if (validated.joiningDate) {
        parts.push(`Joining Date: ${validated.joiningDate}`);
      }
      if (validated.referenceDetails) {
        parts.push(`Reference: ${validated.referenceDetails}`);
      }
      finalRequestedValue = parts.join(' | ');

      // Store in profile as unverified pending placement (Strict: isPlaced MUST be false until Admin verifies!)
      if (userProfile && (validated.employerName || validated.jobTitle)) {
        await prisma.profile.update({
          where: { userId: req.user!.id },
          data: {
            placementEmployer: validated.employerName || userProfile.placementEmployer,
            placementJobTitle: validated.jobTitle || userProfile.placementJobTitle,
            placementDate: validated.joiningDate ? new Date(validated.joiningDate) : userProfile.placementDate,
            placementStatus: 'PENDING',
            placementVerified: false,
            isPlaced: false,
          },
        });
      }
    }

    // 6. Generate unique ticket number
    let ticketNumber = generateTicketNumber();
    let exists = await prisma.supportTicket.findUnique({ where: { ticketNumber } });
    while (exists) {
      ticketNumber = generateTicketNumber();
      exists = await prisma.supportTicket.findUnique({ where: { ticketNumber } });
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        userId: req.user!.id,
        category: validated.category,
        currentValue: currentValue || null,
        requestedValue: finalRequestedValue,
        reason: validated.reason,
        attachmentUrl: validated.attachmentUrl || null,
        attachmentName: validated.attachmentName || (validated.referenceDetails ? `Ref: ${validated.referenceDetails}` : null),
        status: 'PENDING',
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                fullName: true,
                lifeSituation: true,
              },
            },
          },
        },
      },
    });

    res.status(201).json({
      message: 'Support request submitted successfully. An administrator will review your change.',
      ticket,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map((e) => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Failed to submit support ticket' });
  }
});

// GET /api/tickets/my-tickets - Fetch logged in user's support requests
router.get('/my-tickets', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user!.role === 'EMPLOYER' || (req.user!.role as string) === 'RECRUITER') {
      return res.status(403).json({ error: 'Access denied: Recruiters cannot access support tickets.' });
    }

    const tickets = await prisma.supportTicket.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ tickets });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch tickets' });
  }
});

// GET /api/tickets/:id - Fetch single ticket details
router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user!.role === 'EMPLOYER' || (req.user!.role as string) === 'RECRUITER') {
      return res.status(403).json({ error: 'Access denied: Recruiters cannot access support tickets.' });
    }

    const ticket = await prisma.supportTicket.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                fullName: true,
                lifeSituation: true,
                targetRole: true,
                placementEmployer: true,
                placementJobTitle: true,
                placementDate: true,
                placementStatus: true,
                isPlaced: true,
              },
            },
          },
        },
      },
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Support ticket not found' });
    }

    // Access control: User can only access their own ticket unless they are ADMIN
    if (ticket.userId !== req.user!.id && req.user!.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Access denied: You cannot view tickets belonging to another user.' });
    }

    res.json({ ticket });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch ticket' });
  }
});

export default router;
