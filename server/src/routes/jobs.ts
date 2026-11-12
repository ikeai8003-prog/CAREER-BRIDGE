import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// GET /api/jobs - Search and filter jobs (Returns strictly ACTIVE approved jobs)
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      q,
      workMode,
      isReturnship,
      employmentType,
      location,
      page = '1',
      limit = '10',
    } = req.query;

    const pageNum = parseInt(page as string, 10) || 1;
    const limitNum = parseInt(limit as string, 10) || 50;
    const skip = (pageNum - 1) * limitNum;

    const where: any = { status: 'ACTIVE' };

    if (q) {
      const queryStr = String(q).toLowerCase();
      where.OR = [
        { title: { contains: queryStr } },
        { companyName: { contains: queryStr } },
        { description: { contains: queryStr } },
        { requiredSkills: { contains: queryStr } },
      ];
    }

    if (workMode && workMode !== 'ALL') {
      where.workMode = String(workMode).toUpperCase();
    }

    if (employmentType && employmentType !== 'ALL') {
      where.employmentType = String(employmentType).toUpperCase();
    }

    if (isReturnship === 'true') {
      where.isReturnship = true;
    }

    if (location && location !== 'ALL') {
      where.location = { contains: String(location) };
    }

    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { applications: true } },
        },
      }),
      prisma.job.count({ where }),
    ]);

    res.json({
      jobs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch jobs' });
  }
});

// GET /api/jobs/:id - Get single job details
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        _count: { select: { applications: true } },
      },
    });

    if (!job) {
      return res.status(404).json({ error: 'Job listing not found' });
    }

    res.json({ job });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch job' });
  }
});

// POST /api/jobs/:id/apply - Apply for job with Career Gap Passport
router.post('/:id/apply', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { coverLetter, includePassport = true } = req.body;

    // Check if job exists
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Check if already applied
    const existing = await prisma.jobApplication.findUnique({
      where: {
        jobId_userId: {
          jobId: id,
          userId: req.user!.id,
        },
      },
    });

    if (existing) {
      return res.status(400).json({ error: 'You have already applied to this position.' });
    }

    const application = await prisma.jobApplication.create({
      data: {
        jobId: id,
        userId: req.user!.id,
        coverLetter: coverLetter || '',
        includePassport: Boolean(includePassport),
        status: 'APPLIED',
      },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'JOB_APPLY',
        details: `Applied for ${job.title} at ${job.companyName}`,
      },
    });

    res.status(201).json({
      message: 'Application submitted successfully! The employer can now review your Career Gap Passport.',
      application,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to apply' });
  }
});

// POST /api/jobs/:id/save - Toggle save job
router.post('/:id/save', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existing = await prisma.savedJob.findUnique({
      where: {
        userId_jobId: {
          userId: req.user!.id,
          jobId: id,
        },
      },
    });

    if (existing) {
      await prisma.savedJob.delete({
        where: { id: existing.id },
      });
      return res.json({ saved: false, message: 'Removed from saved jobs' });
    } else {
      await prisma.savedJob.create({
        data: {
          userId: req.user!.id,
          jobId: id,
        },
      });
      return res.json({ saved: true, message: 'Saved to your job watchlist' });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update saved job' });
  }
});

// GET /api/jobs/my/applications - List all my applications
router.get('/my/applications', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const applications = await prisma.jobApplication.findMany({
      where: { userId: req.user!.id },
      include: {
        job: true,
      },
      orderBy: { appliedAt: 'desc' },
    });

    res.json({ applications });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch your applications' });
  }
});

// GET /api/jobs/my/saved - List all saved jobs
router.get('/my/saved', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const saved = await prisma.savedJob.findMany({
      where: { userId: req.user!.id },
      include: {
        job: true,
      },
      orderBy: { savedAt: 'desc' },
    });

    res.json({ savedJobs: saved.map(s => s.job) });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch saved jobs' });
  }
});

export default router;
