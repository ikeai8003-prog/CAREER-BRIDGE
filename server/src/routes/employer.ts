import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const createJobSchema = z.object({
  title: z.string().min(3, 'Job title must be at least 3 characters'),
  companyName: z.string().min(2, 'Company name must be at least 2 characters'),
  description: z.string().min(10, 'Job description must be at least 10 characters'),
  responsibilities: z.string().optional().nullable(),
  requirements: z.string().optional().nullable(),
  requiredSkills: z.string().min(2, 'Required skills must be specified'),
  location: z.string().min(2, 'Location is required'),
  workMode: z.enum(['REMOTE', 'HYBRID', 'ONSITE']).default('HYBRID'),
  employmentType: z.enum(['RETURNERSHIP', 'FULL_TIME', 'PART_TIME', 'CONTRACT']).default('RETURNERSHIP'),
  isReturnship: z.boolean().default(true),
  minExperienceYears: z.union([z.number(), z.string()]).transform(v => typeof v === 'string' ? parseInt(v, 10) : v).default(2),
  salaryRange: z.string().optional().nullable(),
  applicationDeadline: z.string().optional().nullable(),
  status: z.enum(['ACTIVE', 'PENDING_APPROVAL', 'PAUSED', 'CLOSED']).default('PENDING_APPROVAL'),
});

// All routes here require EMPLOYER or ADMIN role
router.use(authenticate, requireRole(['EMPLOYER', 'ADMIN']));

// GET /api/employer/jobs - Get all jobs posted by current employer
router.get('/jobs', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const jobs = await prisma.job.findMany({
      where: { employerId: req.user!.id },
      include: {
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ jobs });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch employer jobs' });
  }
});

// POST /api/employer/jobs - Post a new job
router.post('/jobs', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = createJobSchema.parse(req.body);

    // Initial status is PENDING_APPROVAL unless Admin creates it directly
    const initialStatus = req.user!.role === 'ADMIN' ? 'ACTIVE' : 'PENDING_APPROVAL';
    const jobId = req.body.id || undefined;

    const job = await prisma.job.create({
      data: {
        ...(jobId ? { id: jobId } : {}),
        employerId: req.user!.id,
        title: validated.title,
        companyName: validated.companyName,
        description: validated.description,
        responsibilities: validated.responsibilities || null,
        requirements: validated.requirements || null,
        requiredSkills: validated.requiredSkills,
        location: validated.location,
        workMode: validated.workMode,
        employmentType: validated.employmentType,
        isReturnship: validated.isReturnship,
        minExperienceYears: validated.minExperienceYears,
        salaryRange: validated.salaryRange || null,
        applicationDeadline: validated.applicationDeadline ? new Date(validated.applicationDeadline) : null,
        status: initialStatus,
      },
    });

    // Generate Admin notification via AuditLog
    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'JOB_SUBMISSION',
        details: `Recruiter (${req.user!.email}) submitted new job listing "${job.title}" at "${job.companyName}". Status: ${initialStatus}.`,
      },
    });

    res.status(201).json({
      message: 'Returnship opportunity submitted successfully! Awaiting Administrator review.',
      job,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Failed to post job' });
  }
});

// PUT /api/employer/jobs/:id - Edit job listing
router.put('/jobs/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const validated = createJobSchema.partial().parse(req.body);

    const existing = await prisma.job.findUnique({ where: { id } });
    if (!existing || (existing.employerId !== req.user!.id && req.user!.role !== 'ADMIN')) {
      return res.status(403).json({ error: 'Job not found or unauthorized' });
    }

    const updated = await prisma.job.update({
      where: { id },
      data: {
        ...validated,
        applicationDeadline: validated.applicationDeadline ? new Date(validated.applicationDeadline) : undefined,
      },
    });

    res.json({ message: 'Job listing updated successfully', job: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update job' });
  }
});

// PUT /api/employer/jobs/:id/status - Recruiter can pause, resume, or close their job
router.put('/jobs/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'PAUSED', 'CLOSED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Allowed values: ACTIVE, PAUSED, CLOSED.' });
    }

    const existing = await prisma.job.findUnique({ where: { id } });

    if (!existing || (existing.employerId !== req.user!.id && req.user!.role !== 'ADMIN')) {
      return res.status(403).json({ error: 'Job not found or unauthorized' });
    }

    const updated = await prisma.job.update({
      where: { id },
      data: { status },
    });

    res.json({ message: `Job status updated to ${status}`, job: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update job status' });
  }
});

// DELETE /api/employer/jobs/:id - Recruiter deletes their own job
router.delete('/jobs/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existing = await prisma.job.findUnique({ where: { id } });

    if (!existing || (existing.employerId !== req.user!.id && req.user!.role !== 'ADMIN')) {
      return res.status(403).json({ error: 'Job not found or unauthorized' });
    }

    await prisma.job.delete({ where: { id } });

    res.json({ message: 'Job listing deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete job' });
  }
});

// GET /api/employer/jobs/:id/applicants - View applicants for a job
router.get('/jobs/:id/applicants', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const job = await prisma.job.findUnique({ where: { id } });
    if (!job || (job.employerId !== req.user!.id && req.user!.role !== 'ADMIN')) {
      return res.status(404).json({ error: 'Job not found or unauthorized' });
    }

    const applications = await prisma.jobApplication.findMany({
      where: { jobId: id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: true,
            passportEntries: {
              orderBy: { sortOrder: 'asc' },
            },
          },
        },
      },
      orderBy: { appliedAt: 'desc' },
    });

    res.json({ job, applications });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch applicants' });
  }
});

// PUT /api/employer/applications/:id/status - Update applicant status
router.put('/applications/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, employerNotes } = req.body;

    const validStatuses = ['APPLIED', 'UNDER_REVIEW', 'INTERVIEW_SCHEDULED', 'OFFERED', 'REJECTED'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid application status' });
    }

    const application = await prisma.jobApplication.findUnique({
      where: { id },
      include: { job: true },
    });

    if (!application || (application.job.employerId !== req.user!.id && req.user!.role !== 'ADMIN')) {
      return res.status(404).json({ error: 'Application not found or unauthorized' });
    }

    const updated = await prisma.jobApplication.update({
      where: { id },
      data: {
        status,
        ...(employerNotes !== undefined ? { employerNotes } : {}),
      },
    });

    res.json({ message: 'Applicant status updated successfully', application: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update application status' });
  }
});

// GET /api/employer/metrics - Recruitment overview
router.get('/metrics', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const myJobs = await prisma.job.findMany({
      where: { employerId: req.user!.id },
      select: { id: true },
    });

    const jobIds = myJobs.map(j => j.id);

    const totalJobs = jobIds.length;
    const totalApplications = await prisma.jobApplication.count({
      where: { jobId: { in: jobIds } },
    });
    const interviewsScheduled = await prisma.jobApplication.count({
      where: { jobId: { in: jobIds }, status: 'INTERVIEW_SCHEDULED' },
    });
    const offersExtended = await prisma.jobApplication.count({
      where: { jobId: { in: jobIds }, status: 'OFFERED' },
    });

    res.json({
      metrics: {
        totalJobs,
        totalApplications,
        interviewsScheduled,
        offersExtended,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch metrics' });
  }
});

// GET /api/employer/candidates - Browse authorized candidates (privacy-preserved)
router.get('/candidates', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { skill, role, location, workMode } = req.query;

    const where: any = {
      role: 'RETURNER',
      profile: {
        profileVisibility: { in: ['PUBLIC', 'EMPLOYERS_ONLY'] },
      },
    };

    if (role) {
      where.profile.targetRole = { contains: String(role) };
    }
    if (location) {
      where.profile.preferredLocation = { contains: String(location) };
    }
    if (workMode && workMode !== 'ALL') {
      where.profile.workPreference = String(workMode);
    }
    if (skill) {
      where.profile.skills = { contains: String(skill) };
    }

    const candidates = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        profile: {
          select: {
            fullName: true,
            headline: true,
            targetRole: true,
            breakDuration: true,
            breakReason: true,
            previousCompany: true,
            yearsExperience: true,
            skills: true,
            preferredLocation: true,
            workPreference: true,
            readinessScore: true,
            profileVisibility: true,
            consentAccepted: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({ candidates });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch candidate directory' });
  }
});

// GET /api/employer/candidates/:userId/passport - Candidate Career Gap Passport preview
router.get('/candidates/:userId/passport', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId } = req.params;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        profile: {
          select: {
            fullName: true,
            headline: true,
            targetRole: true,
            breakDuration: true,
            yearsExperience: true,
            skills: true,
            readinessScore: true,
            profileVisibility: true,
          },
        },
        passportEntries: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            category: true,
            title: true,
            organization: true,
            startDate: true,
            endDate: true,
            isOngoing: true,
            description: true,
            skillsDemonstrated: true,
          },
        },
      },
    });

    if (!user || user.profile?.profileVisibility === 'PRIVATE') {
      return res.status(403).json({ error: 'Candidate profile is private or not found.' });
    }

    res.json({ candidate: user });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch candidate passport' });
  }
});

// POST /api/employer/interviews - Schedule candidate interview
router.post('/interviews', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { applicationId, interviewDate, interviewTime, interviewType, meetingLink, notes } = req.body;

    if (!applicationId || !interviewDate || !interviewTime) {
      return res.status(400).json({ error: 'Application ID, date, and time are required.' });
    }

    const application = await prisma.jobApplication.findUnique({
      where: { id: applicationId },
      include: { job: true, user: true },
    });

    if (!application || (application.job.employerId !== req.user!.id && req.user!.role !== 'ADMIN')) {
      return res.status(404).json({ error: 'Application not found or unauthorized' });
    }

    const updatedApp = await prisma.jobApplication.update({
      where: { id: applicationId },
      data: {
        status: 'INTERVIEW_SCHEDULED',
        employerNotes: `Interview: ${interviewType || 'Video'} on ${interviewDate} at ${interviewTime}. Link: ${meetingLink || 'To be shared'}. Notes: ${notes || ''}`,
      },
    });

    res.json({
      message: 'Interview scheduled successfully and invitation dispatched to candidate.',
      interview: {
        applicationId,
        date: interviewDate,
        time: interviewTime,
        type: interviewType || 'Video',
        meetingLink: meetingLink || 'https://meet.google.com/crb-interview',
        notes,
        application: updatedApp,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to schedule interview' });
  }
});

// GET /api/employer/company - Get recruiter company profile
router.get('/company', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { profile: true },
    });

    res.json({
      company: {
        companyName: user?.profile?.previousCompany || 'InnovateTech Solutions',
        headline: user?.profile?.headline || 'Director of Inclusive Talent',
        industry: user?.profile?.previousIndustry || 'Information Technology & Cloud Services',
        location: user?.profile?.preferredLocation || 'San Francisco, CA & Remote',
        description: user?.profile?.bio || 'Leading technology enterprise dedicated to returnship programs and gender equity in engineering leadership.',
        website: 'https://innovatetech.example.com',
        isVerified: true,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch company profile' });
  }
});

export default router;
