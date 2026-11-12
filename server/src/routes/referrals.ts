import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Schema for referral submission
const referralSubmissionSchema = z.object({
  candidateName: z.string().min(2, 'Candidate name is required'),
  candidateEmail: z.string().email('Valid candidate email is required'),
  candidatePhone: z.string().optional().nullable(),
  companyName: z.string().min(2, 'Company name is required'),
  jobTitle: z.string().min(2, 'Job title is required'),
  jobLocation: z.string().optional().nullable(),
  jobDescription: z.string().min(10, 'Please provide job description or opportunity details'),
  referralLink: z.string().url().optional().or(z.literal('')).nullable(),
  additionalNotes: z.string().optional().nullable(),
});

// POST /api/referrals - Submit a new candidate referral (by Placed Employee or Returner)
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const validatedData = referralSubmissionSchema.parse(req.body);

    const referral = await prisma.jobReferral.create({
      data: {
        referrerId: userId,
        candidateName: validatedData.candidateName.trim(),
        candidateEmail: validatedData.candidateEmail.trim().toLowerCase(),
        candidatePhone: validatedData.candidatePhone?.trim() || null,
        companyName: validatedData.companyName.trim(),
        jobTitle: validatedData.jobTitle.trim(),
        jobLocation: validatedData.jobLocation?.trim() || 'Flexible / Hybrid',
        jobDescription: validatedData.jobDescription.trim(),
        referralLink: validatedData.referralLink?.trim() || null,
        additionalNotes: validatedData.additionalNotes?.trim() || null,
        status: 'PENDING',
      },
    });

    // Create Audit Log for Platform Administrators
    const referringUser = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: { select: { fullName: true } } },
    });

    await prisma.auditLog.create({
      data: {
        userId,
        action: 'REFERRAL_SUBMITTED',
        details: `Placed employee ${referringUser?.profile?.fullName || referringUser?.email} submitted candidate referral for ${validatedData.candidateName} at ${validatedData.companyName} (${validatedData.jobTitle})`,
      },
    });

    res.status(201).json({
      message: 'Referral submitted successfully. Your referral has been forwarded to the Career Bridge Administrator for verification.',
      referral,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    res.status(500).json({ error: error.message || 'Failed to submit referral' });
  }
});

// GET /api/referrals/my-referrals - View referrals submitted by current user
router.get('/my-referrals', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const referrals = await prisma.jobReferral.findMany({
      where: { referrerId: userId },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ referrals });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch referrals' });
  }
});

export default router;

