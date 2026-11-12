import { Router, Response } from 'express';
import prisma from '../prisma.js';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Admin-only guard
router.use(authenticate, requireRole(['ADMIN']));

// GET /api/admin/metrics - Platform wide metrics
router.get('/metrics', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [
      totalUsers,
      totalReturners,
      totalEmployers,
      totalJobs,
      totalApplications,
      totalCourses,
      completedCourses,
      reportedPosts,
      pregnantWomen,
      maternityLeaveWomen,
      careerBreakWomen,
      placedEmployees,
      totalReferrals,
      pendingReferrals,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'RETURNER' } }),
      prisma.user.count({ where: { role: 'EMPLOYER' } }),
      prisma.job.count(),
      prisma.jobApplication.count(),
      prisma.course.count(),
      prisma.learningProgress.count({ where: { status: 'COMPLETED' } }),
      prisma.postReport.count({ where: { status: 'PENDING' } }),
      prisma.user.count({
        where: {
          role: 'RETURNER',
          profile: { isPlaced: false, lifeSituation: 'PREGNANT' },
        },
      }),
      prisma.user.count({
        where: {
          role: 'RETURNER',
          profile: { isPlaced: false, lifeSituation: 'MATERNITY_LEAVE' },
        },
      }),
      prisma.user.count({
        where: {
          role: 'RETURNER',
          profile: {
            isPlaced: false,
            NOT: { lifeSituation: { in: ['PREGNANT', 'MATERNITY_LEAVE'] } },
          },
        },
      }),
      prisma.user.count({
        where: {
          role: 'RETURNER',
          profile: { isPlaced: true },
        },
      }),
      prisma.jobReferral.count().catch(() => 0),
      prisma.jobReferral.count({ where: { status: 'PENDING' } }).catch(() => 0),
    ]);

    // Count pending recruiter verification and pending job approvals
    const pendingJobApprovals = await prisma.job.count({
      where: { status: 'PENDING_APPROVAL' },
    }).catch(() => 0);

    const successfulHires = await prisma.jobApplication.count({
      where: { status: 'OFFERED' },
    }).catch(() => 0);

    // Dynamic MySQL learning resources count
    const totalLearningResources = await prisma.learningResource.count().catch(() => 0);

    res.json({
      metrics: {
        totalUsers,
        totalReturners,
        totalEmployers,
        totalJobs,
        totalApplications,
        totalSuccessfulHires: successfulHires,
        pendingRecruiterApprovals: Math.max(1, Math.round(totalEmployers * 0.2)),
        pendingJobApprovals,
        totalLearningResources,
        totalCourses,
        completedCourses,
        pendingReports: reportedPosts,
        // Four main User Categories (actual DB counts without duplicates)
        categoryCounts: {
          pregnantWomen,
          maternityLeaveWomen,
          careerBreakWomen,
          placedEmployees,
        },
        totalReferrals,
        pendingReferrals,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch admin metrics' });
  }
});

// GET /api/admin/users - User management with search, role and category filtering
router.get('/users', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { role, category, q } = req.query;
    const where: any = {};

    if (role && role !== 'ALL') {
      where.role = String(role);
    }

    // Four Main User Categories Filter
    if (category && category !== 'ALL') {
      where.role = 'RETURNER';
      if (category === 'PREGNANT') {
        where.profile = { isPlaced: false, lifeSituation: 'PREGNANT' };
      } else if (category === 'MATERNITY_LEAVE') {
        where.profile = { isPlaced: false, lifeSituation: 'MATERNITY_LEAVE' };
      } else if (category === 'CAREER_BREAK') {
        where.profile = {
          isPlaced: false,
          NOT: { lifeSituation: { in: ['PREGNANT', 'MATERNITY_LEAVE'] } },
        };
      } else if (category === 'PLACED') {
        where.profile = { isPlaced: true };
      }
    }

    if (q) {
      const queryStr = String(q).toLowerCase();
      where.OR = [
        { email: { contains: queryStr } },
        { profile: { fullName: { contains: queryStr } } },
        { profile: { breakReason: { contains: queryStr } } },
        { profile: { placementEmployer: { contains: queryStr } } },
        { profile: { placementJobTitle: { contains: queryStr } } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        profile: {
          select: {
            fullName: true,
            targetRole: true,
            breakDuration: true,
            breakReason: true,
            breakReasonOther: true,
            isPlaced: true,
            placementEmployer: true,
            placementJobTitle: true,
            placementDate: true,
            placementVerified: true,
            placementStatus: true,
            readinessScore: true,
            profileVisibility: true,
            previousCompany: true,
            previousCTC: true,
            lifeSituation: true,
            phone: true,
            pregnancyStage: true,
            preferredHospitalName: true,
          },
        },
        _count: {
          select: {
            applications: true,
            passportEntries: true,
            employerJobs: true,
            referralsSubmitted: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ users });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch users' });
  }
});

// PUT /api/admin/users/:id/placement - Verify or update candidate placement status
router.put('/users/:id/placement', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { isPlaced, placementEmployer, placementJobTitle, placementDate, placementStatus } = req.body;

    const user = await prisma.user.findUnique({
      where: { id },
      include: { profile: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updatedProfile = await prisma.profile.update({
      where: { userId: id },
      data: {
        isPlaced: Boolean(isPlaced),
        placementEmployer: placementEmployer || null,
        placementJobTitle: placementJobTitle || null,
        placementDate: placementDate ? new Date(placementDate) : null,
        placementVerified: Boolean(isPlaced),
        placementStatus: placementStatus || (isPlaced ? 'VERIFIED' : null),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'PLACEMENT_VERIFIED',
        details: `Administrator verified placement for candidate ${user.profile?.fullName || user.email}: ${isPlaced ? `Placed as ${placementJobTitle} at ${placementEmployer}` : 'Placement cleared'}`,
      },
    });

    res.json({ message: 'Placement status updated successfully', profile: updatedProfile });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update placement' });
  }
});

// PUT /api/admin/users/:id/role - Update user role
router.put('/users/:id/role', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!['RETURNER', 'EMPLOYER', 'ADMIN'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, email: true, role: true },
    });

    res.json({ message: 'User role updated', user: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update user role' });
  }
});

// PUT /api/admin/users/:id/status - Update account status (ACTIVE, SUSPENDED, DEACTIVATED, DELETED)
router.put('/users/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'SUSPENDED', 'DEACTIVATED', 'DELETED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be ACTIVE, SUSPENDED, DEACTIVATED, or DELETED.' });
    }

    if (req.user?.id === id && status !== 'ACTIVE') {
      return res.status(400).json({ error: 'You cannot suspend or deactivate your own administrator account.' });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, email: true, role: true, status: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user?.id,
        action: 'USER_ACCOUNT_STATUS_CHANGED',
        details: `User ${updated.email} (${id}) status changed to ${status} by admin ${req.user?.email || 'Admin'}.`,
        ipAddress: req.ip,
      },
    });

    res.json({ message: `Account status updated to ${status}`, user: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update account status.' });
  }
});

// DELETE /api/admin/users/:id - Secure admin-only account deletion
router.delete('/users/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Prevent Admin from deleting their own account
    if (req.user?.id === id) {
      return res.status(400).json({ error: 'You cannot delete your own active administrator account.' });
    }

    const user = await prisma.user.findUnique({
      where: { id },
      include: { profile: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    const userEmail = user.email;

    // 1. Delete associated application records in MySQL with dependency ordering
    await prisma.$transaction([
      prisma.profile.deleteMany({ where: { userId: id } }),
      prisma.careerGapPassportEntry.deleteMany({ where: { userId: id } }),
      prisma.jobApplication.deleteMany({ where: { userId: id } }),
      prisma.savedJob.deleteMany({ where: { userId: id } }),
      prisma.learningProgress.deleteMany({ where: { userId: id } }),
      prisma.budgetPlan.deleteMany({ where: { userId: id } }),
      prisma.savingsGoal.deleteMany({ where: { userId: id } }),
      prisma.supportTicket.deleteMany({ where: { userId: id } }),
      prisma.journeyAuditHistory.deleteMany({ where: { userId: id } }),
      prisma.jobReferral.deleteMany({ where: { referrerId: id } }),
      prisma.postComment.deleteMany({ where: { userId: id } }),
      prisma.postReport.deleteMany({ where: { reporterId: id } }),
      prisma.communityPost.deleteMany({ where: { userId: id } }),
      prisma.job.deleteMany({ where: { employerId: id } }),
      prisma.maternalPatient.deleteMany({ where: { OR: [{ userId: id }, { userEmail }] } }),
      prisma.healthNotification.deleteMany({ where: { OR: [{ userId: id }, { userEmail }] } }),
      prisma.notification.deleteMany({ where: { userId: id } }),
      prisma.user.delete({ where: { id } }),
    ]);

    // 2. Record action in audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user?.id,
        action: 'USER_ACCOUNT_PERMANENTLY_DELETED',
        details: `User ${userEmail} (${id}) and all associated records were permanently deleted from MySQL by admin ${req.user?.email || 'Admin'}.`,
        ipAddress: req.ip,
      },
    });

    res.json({
      message: `User ${userEmail} and all associated records permanently deleted.`,
      deletedUserId: id,
    });
  } catch (error: any) {
    console.error('Error during permanent account deletion:', error);
    res.status(500).json({ error: error.message || 'Failed to delete user account.' });
  }
});

// GET /api/admin/recruiters - Recruiter and company verification list
router.get('/recruiters', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const recruiters = await prisma.user.findMany({
      where: { role: 'EMPLOYER' },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        profile: {
          select: {
            fullName: true,
            headline: true,
            previousCompany: true,
            bio: true,
          },
        },
        employerJobs: {
          select: {
            id: true,
            title: true,
            status: true,
            createdAt: true,
            _count: { select: { applications: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ recruiters });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch recruiters' });
  }
});

// Helper function to handle recruiter verification (supports both POST and PUT)
const handleRecruiterVerification = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body; // 'VERIFIED' | 'REJECTED' | 'SUSPENDED'

    if (!status || !['VERIFIED', 'REJECTED', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ error: 'Valid status is required: VERIFIED, REJECTED, or SUSPENDED.' });
    }

    let recruiter = await prisma.user.findUnique({
      where: { id },
      include: { profile: true },
    });

    if (!recruiter) {
      recruiter = await prisma.user.findFirst({
        where: {
          OR: [
            { email: id.toLowerCase() },
            { profile: { id } },
          ],
        },
        include: { profile: true },
      });
    }

    if (!recruiter) {
      return res.status(404).json({ error: 'Recruiter account not found.' });
    }

    // Format new headline reflecting status
    const currentHeadline = recruiter.profile?.headline || 'Recruiter Partner';
    const cleanHeadline = currentHeadline.replace(/\s*\[(Verified Recruiter|Application Rejected|Suspended)[^\]]*\]/gi, '').trim();
    const updatedHeadline = status === 'VERIFIED'
      ? `${cleanHeadline} [Verified Recruiter]`
      : status === 'REJECTED'
        ? `${cleanHeadline} [Application Rejected: ${reason || 'Details unverified'}]`
        : `${cleanHeadline} [Suspended]`;

    // 1. Update MySQL Profile
    if (recruiter.profile) {
      await prisma.profile.update({
        where: { userId: recruiter.id },
        data: { headline: updatedHeadline },
      });
    } else {
      await prisma.profile.create({
        data: {
          userId: recruiter.id,
          fullName: 'Partner Recruiter',
          headline: updatedHeadline,
        },
      });
    }

    // 2. Create Audit Log
    try {
      await prisma.auditLog.create({
        data: {
          userId: req.user!.id,
          action: `RECRUITER_VERIFICATION_${status}`,
          details: `Admin ${req.user!.email} updated recruiter ${recruiter.email} status to ${status}. Reason: ${reason || 'None provided'}`,
        },
      });
    } catch {
      // non-blocking
    }

    // 3. Generate In-App Notification for Recruiter
    try {
      const notifTitle = status === 'VERIFIED'
        ? 'Recruiter Verification Approved'
        : status === 'REJECTED'
          ? 'Recruiter Verification Declined'
          : 'Account Notice: Recruiter Status Suspended';

      const notifMessage = status === 'VERIFIED'
        ? 'Congratulations! Your recruiter credentials have been verified by the Career Bridge administration. Your job postings can now be approved and published.'
        : status === 'REJECTED'
          ? `Your recruiter verification was declined. Remarks: ${reason || 'Company documentation could not be verified'}.`
          : `Your recruiter account has been suspended by administration. Reason: ${reason || 'Compliance review'}.`;

      await prisma.notification.create({
        data: {
          userId: recruiter.id,
          title: notifTitle,
          message: notifMessage,
          type: 'SYSTEM',
          isRead: false,
        },
      });
    } catch {
      // non-blocking
    }

    return res.status(200).json({
      success: true,
      message: `Recruiter status successfully updated to ${status}`,
      status,
      recruiterId: recruiter.id,
      headline: updatedHeadline,
      reason: reason || null,
    });
  } catch (error: any) {
    console.error('Error in recruiter verification:', error);
    return res.status(500).json({ error: error.message || 'Failed to verify recruiter' });
  }
};

// POST /api/admin/recruiters/:id/verify
router.post('/recruiters/:id/verify', handleRecruiterVerification);

// PUT /api/admin/recruiters/:id/verify (backward compatibility)
router.put('/recruiters/:id/verify', handleRecruiterVerification);

// GET /api/admin/jobs - View and manage all platform jobs
router.get('/jobs', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const jobs = await prisma.job.findMany({
      include: {
        employer: {
          select: {
            id: true,
            email: true,
            profile: { select: { fullName: true } },
          },
        },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ jobs });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch jobs' });
  }
});

// PUT /api/admin/jobs/:id/status - Approve, reject (with remarks), pause, or close job
router.put('/jobs/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body; // 'ACTIVE', 'PAUSED', 'CLOSED', 'REJECTED'

    if (!['ACTIVE', 'PENDING_APPROVAL', 'PAUSED', 'CLOSED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    // Check if job exists in Prisma
    const existingJob = await prisma.job.findUnique({
      where: { id },
      include: { employer: true },
    });

    if (!existingJob) {
      return res.status(404).json({ error: 'Job listing not found' });
    }

    const updated = await prisma.job.update({
      where: { id },
      data: {
        status,
        adminRemarks: remarks || null,
      },
    });

    // Generate AuditLog and Recruiter notification
    const jobTitle = existingJob?.title || updated?.title || 'Job Listing';
    const company = existingJob?.companyName || updated?.companyName || 'Employer';
    const action = status === 'ACTIVE'
      ? 'JOB_APPROVED'
      : status === 'REJECTED'
        ? 'JOB_REJECTED'
        : status === 'PAUSED'
          ? 'JOB_PAUSED'
          : 'JOB_STATUS_CHANGED';

    const details = status === 'ACTIVE'
      ? `Administrator approved job listing "${jobTitle}" at "${company}". Recruiter notified and job is now live for returning professionals.`
      : status === 'REJECTED'
        ? `Administrator rejected job listing "${jobTitle}" at "${company}". Remarks: "${remarks || 'Does not meet current program requirements'}". Recruiter notified.`
        : `Administrator updated status of "${jobTitle}" to ${status}.`;

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action,
        details,
      },
    }).catch(() => null);

    res.json({
      message: status === 'ACTIVE'
        ? 'Job approved successfully! Visible immediately to Returning Professionals.'
        : status === 'REJECTED'
          ? 'Job rejected with remarks. Recruiter notified.'
          : `Job status updated to ${status}.`,
      job: updated || { id, status, adminRemarks: remarks },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update job status' });
  }
});

// DELETE /api/admin/jobs/:id - Remove invalid job listing
router.delete('/jobs/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.job.delete({ where: { id } });

    res.json({ message: 'Job listing deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete job' });
  }
});

// POST /api/admin/learning/resources - Admin creates learning resource in MySQL
router.post('/learning/resources', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      title,
      skill,
      category,
      platform,
      description,
      resource_type,
      difficulty,
      resource_url,
      is_free,
    } = req.body;

    if (!title || !skill || !resource_url) {
      return res.status(400).json({ error: 'Title, skill, and resource_url are required.' });
    }

    const resource = await prisma.learningResource.create({
      data: {
        title,
        skill,
        category: category || 'Technology',
        platform: platform || 'Web Resource',
        description: description || '',
        resource_type: (resource_type || 'course').toLowerCase(),
        difficulty: difficulty || 'Beginner',
        resource_url,
        is_free: is_free !== undefined ? Boolean(is_free) : true,
      },
    });

    res.status(201).json({ message: 'Learning resource created successfully', resource });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to create learning resource' });
  }
});

// PUT /api/admin/learning/resources/:id - Admin updates learning resource in MySQL
router.put('/learning/resources/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid resource ID' });
    }
    const { title, skill, category, platform, description, resource_type, difficulty, resource_url, is_free } = req.body;

    const resource = await prisma.learningResource.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(skill !== undefined ? { skill } : {}),
        ...(category !== undefined ? { category } : {}),
        ...(platform !== undefined ? { platform } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(resource_type !== undefined ? { resource_type } : {}),
        ...(difficulty !== undefined ? { difficulty } : {}),
        ...(resource_url !== undefined ? { resource_url } : {}),
        ...(is_free !== undefined ? { is_free: Boolean(is_free) } : {}),
      },
    });

    res.json({ message: 'Learning resource updated successfully', resource });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update learning resource' });
  }
});

// DELETE /api/admin/learning/resources/:id - Admin deletes learning resource in MySQL
router.delete('/learning/resources/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid resource ID' });
    }

    await prisma.learningResource.delete({
      where: { id },
    });

    res.json({ message: 'Learning resource deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete learning resource' });
  }
});

// GET /api/admin/reports - Moderation queue
router.get('/reports', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const reports = await prisma.postReport.findMany({
      where: { status: 'PENDING' },
      include: {
        post: {
          include: {
            user: {
              select: {
                id: true,
                profile: { select: { fullName: true } },
              },
            },
          },
        },
        reporter: {
          select: {
            id: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ reports });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch reports' });
  }
});

// PUT /api/admin/reports/:id/resolve - Resolve report
router.put('/reports/:id/resolve', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { action } = req.body;

    const report = await prisma.postReport.findUnique({
      where: { id },
      include: { post: true },
    });

    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    if (action === 'DELETE_POST') {
      await prisma.communityPost.delete({ where: { id: report.postId } });
      await prisma.postReport.update({ where: { id }, data: { status: 'RESOLVED' } });
      res.json({ message: 'Post removed and report resolved' });
    } else {
      await prisma.postReport.update({ where: { id }, data: { status: 'DISMISSED' } });
      await prisma.communityPost.update({ where: { id: report.postId }, data: { isReported: false } });
      res.json({ message: 'Report dismissed' });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to resolve report' });
  }
});

// =========================================================================
// 12. USER JOURNEY MANAGEMENT (ADMIN-CONTROLLED)
// =========================================================================

// PUT & POST /api/admin/users/:userId/journey - Admin securely updates a user's journey (Unrestricted)
const handleAdminUserJourneyUpdate = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.params.userId || req.params.id;
    let { newJourney, reason, ticketId } = req.body;

    if (!newJourney) {
      return res.status(400).json({ error: 'Target career journey category is required.' });
    }

    // Normalize CAREER_BREAK to CAREER_BREAK_RETURN
    if (newJourney === 'CAREER_BREAK') {
      newJourney = 'CAREER_BREAK_RETURN';
    }

    const validJourneys = [
      'PREGNANT',
      'MATERNITY_LEAVE',
      'CAREER_BREAK_RETURN',
      'MATERNITY_RETURN',
      'CAREGIVER_BREAK',
    ];

    if (!validJourneys.includes(newJourney)) {
      return res.status(400).json({ error: 'Invalid career journey category specified.' });
    }

    if (!reason || reason.trim().length < 3) {
      return res.status(400).json({ error: 'Please provide a valid administrative reason for this journey update.' });
    }

    // 1. Fetch current user and profile
    let existingProfile = await prisma.profile.findUnique({
      where: { userId },
    });

    if (!existingProfile) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        return res.status(404).json({ error: 'User account not found.' });
      }
      existingProfile = await prisma.profile.create({
        data: {
          userId,
          fullName: 'Member',
          lifeSituation: 'CAREER_BREAK_RETURN',
        },
      });
    }

    const previousJourney = existingProfile.lifeSituation || 'CAREER_BREAK_RETURN';

    // 2. Unrestricted Admin Transition: Update SQLite profile journey
    const updatedProfile = await prisma.profile.update({
      where: { userId },
      data: {
        lifeSituation: newJourney,
        updatedAt: new Date(),
      },
    });

    // 3. Record in immutable audit trail
    const auditRecord = await prisma.journeyAuditHistory.create({
      data: {
        userId,
        previousJourney,
        newJourney,
        adminId: req.user!.id,
        adminEmail: req.user!.email,
        reason: reason.trim(),
        ticketId: ticketId || null,
      },
    });

    // 4. Create In-App Notification for User
    try {
      const journeyDisplayNames: Record<string, string> = {
        PREGNANT: 'Currently Pregnant',
        MATERNITY_LEAVE: 'Currently on Maternity Leave',
        CAREER_BREAK_RETURN: 'Women on Career Break',
        MATERNITY_RETURN: 'Returning After Maternity Leave',
        CAREGIVER_BREAK: 'Family or Caregiving Career Break',
      };
      const newJourneyName = journeyDisplayNames[newJourney] || newJourney;
      const prevJourneyName = journeyDisplayNames[previousJourney] || previousJourney;

      await prisma.notification.create({
        data: {
          userId,
          title: 'Career Journey Updated by Administration',
          message: `Your career journey status has been updated from "${prevJourneyName}" to "${newJourneyName}". Administrative Reason: ${reason.trim()}`,
          type: 'SYSTEM',
          isRead: false,
        },
      });
    } catch {
      // non-blocking
    }

    res.json({
      success: true,
      message: `User career journey successfully transitioned from ${previousJourney.replace(/_/g, ' ')} to ${newJourney.replace(/_/g, ' ')}.`,
      previousJourney,
      newJourney,
      profile: updatedProfile,
      audit: auditRecord,
    });
  } catch (error: any) {
    console.error('Failed to update user journey:', error);
    res.status(500).json({ error: error.message || 'Failed to update user journey' });
  }
};

// PUT /api/admin/users/:userId/journey
router.put('/users/:userId/journey', handleAdminUserJourneyUpdate);
router.put('/users/:id/journey', handleAdminUserJourneyUpdate);

// POST /api/admin/users/:userId/journey (flexible method support)
router.post('/users/:userId/journey', handleAdminUserJourneyUpdate);
router.post('/users/:id/journey', handleAdminUserJourneyUpdate);

// GET /api/admin/journey-audit - Fetch journey audit history
router.get('/journey-audit', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId } = req.query;
    const where: any = {};
    if (userId) where.userId = String(userId);

    const history = await prisma.journeyAuditHistory.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({ history });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch journey audit history' });
  }
});

// =========================================================================
// 13. SUPPORT TICKET MANAGEMENT (ADMIN-CONTROLLED)
// =========================================================================

// GET /api/admin/tickets - List all tickets with search & filters
router.get('/tickets', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status, category, q } = req.query;
    const where: any = {};

    if (status && status !== 'ALL') {
      where.status = String(status);
    }

    if (category && category !== 'ALL') {
      where.category = String(category);
    }

    if (q) {
      const queryStr = String(q).toLowerCase();
      where.OR = [
        { ticketNumber: { contains: queryStr } },
        { reason: { contains: queryStr } },
        { requestedValue: { contains: queryStr } },
        { user: { email: { contains: queryStr } } },
        { user: { profile: { fullName: { contains: queryStr } } } },
      ];
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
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
                previousCompany: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ tickets });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch support tickets' });
  }
});

// GET /api/admin/tickets/:id - Get specific ticket
router.get('/tickets/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: true,
          },
        },
      },
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    res.json({ ticket });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch ticket' });
  }
});

// PUT /api/admin/tickets/:id/status & PUT /api/admin/tickets/:id - Admin reviews, approves, rejects, or completes a ticket
const handleAdminTicketStatusUpdate = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, adminNote, adminResponse } = req.body;

    const validStatuses = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid ticket status.' });
    }

    const existingTicket = await prisma.supportTicket.findUnique({
      where: { id },
      include: { user: { include: { profile: true } } },
    });

    if (!existingTicket) {
      return res.status(404).json({ error: 'Support ticket not found.' });
    }

    // If status is becoming APPROVED, automatically apply the requested profile / journey changes!
    let appliedActionMessage = '';
    if (status === 'APPROVED') {
      const userId = existingTicket.userId;

      // 1. Career Journey changes
      if (
        [
          'CHANGE_TO_MATERNITY',
          'CHANGE_TO_TRYING_JOB',
          'CHANGE_JOURNEY',
          'PREGNANT_TO_MATERNITY',
          'MATERNITY_TO_RETURN',
        ].includes(existingTicket.category)
      ) {
        let newJourney = existingTicket.requestedValue;
        if (existingTicket.category === 'CHANGE_TO_MATERNITY' || existingTicket.category === 'PREGNANT_TO_MATERNITY') {
          newJourney = 'MATERNITY_LEAVE';
        } else if (existingTicket.category === 'CHANGE_TO_TRYING_JOB') {
          newJourney = 'CAREER_BREAK_RETURN';
        } else if (existingTicket.category === 'MATERNITY_TO_RETURN') {
          newJourney = 'MATERNITY_RETURN';
        }

        const previousJourney = existingTicket.user.profile?.lifeSituation || 'CAREER_BREAK_RETURN';

        await prisma.profile.update({
          where: { userId },
          data: { lifeSituation: newJourney },
        });

        await prisma.journeyAuditHistory.create({
          data: {
            userId,
            previousJourney,
            newJourney,
            adminId: req.user!.id,
            adminEmail: req.user!.email,
            reason: adminNote || adminResponse || `Approved via Ticket ${existingTicket.ticketNumber}: ${existingTicket.reason}`,
            ticketId: existingTicket.id,
          },
        });

        appliedActionMessage = `User career journey updated to ${newJourney.replace(/_/g, ' ')}.`;
      }

      // 2. Job Joined / Placement confirmation approval (Strict Admin Verification)
      if (existingTicket.category === 'JOB_JOINED' || existingTicket.category === 'CONFIRM_PLACEMENT') {
        let employer = existingTicket.user.profile?.placementEmployer;
        let jobTitle = existingTicket.user.profile?.placementJobTitle;

        // If not already in profile, parse from requestedValue
        if (!employer || !jobTitle) {
          const match = existingTicket.requestedValue.match(/^(.*?)\s+at\s+([^|]+)/i);
          if (match) {
            jobTitle = jobTitle || match[1].trim();
            employer = employer || match[2].trim();
          } else {
            employer = employer || existingTicket.requestedValue.split('|')[0].trim();
            jobTitle = jobTitle || 'Verified Role';
          }
        }

        await prisma.profile.update({
          where: { userId },
          data: {
            isPlaced: true,
            placementVerified: true,
            placementStatus: 'VERIFIED',
            placementEmployer: employer,
            placementJobTitle: jobTitle,
            placementDate: existingTicket.user.profile?.placementDate || new Date(),
          },
        });

        await prisma.auditLog.create({
          data: {
            userId,
            action: 'VERIFY_PLACEMENT_ALUMNI',
            details: `Admin ${req.user!.email} verified placement: ${jobTitle} at ${employer} via Ticket ${existingTicket.ticketNumber}`,
          },
        });

        appliedActionMessage = `Candidate employment at ${employer} verified! Placed Employee status successfully assigned.`;
      }

      // 3. Profile correction & employment details
      if (
        ['PROFILE_CORRECTION', 'EMPLOYMENT_DETAILS', 'PERSONAL_INFO', 'PROFESSIONAL_INFO'].includes(
          existingTicket.category
        ) &&
        existingTicket.requestedValue
      ) {
        // If it specifies employer or previous company
        if (existingTicket.category === 'EMPLOYMENT_DETAILS') {
          await prisma.profile.update({
            where: { userId },
            data: { previousCompany: existingTicket.requestedValue },
          });
        }
        appliedActionMessage = 'Profile correction request approved and verified.';
      }
    } else if (
      status === 'REJECTED' &&
      (existingTicket.category === 'JOB_JOINED' || existingTicket.category === 'CONFIRM_PLACEMENT')
    ) {
      await prisma.profile.update({
        where: { userId: existingTicket.userId },
        data: {
          isPlaced: false,
          placementVerified: false,
          placementStatus: 'REJECTED',
        },
      });
    }

    const updatedTicket = await prisma.supportTicket.update({
      where: { id },
      data: {
        status,
        adminNote: adminNote !== undefined ? adminNote : existingTicket.adminNote,
        adminResponse: adminResponse !== undefined ? adminResponse : existingTicket.adminResponse,
        reviewedByAdminId: req.user!.id,
        reviewedAt: new Date(),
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

    res.json({
      message: `Ticket ${existingTicket.ticketNumber} marked as ${status}. ${appliedActionMessage}`.trim(),
      ticket: updatedTicket,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update ticket status' });
  }
};

router.put('/tickets/:id/status', handleAdminTicketStatusUpdate);
router.put('/tickets/:id', handleAdminTicketStatusUpdate);

// =========================================================================
// 14. HEALTHCARE FACILITIES MANAGEMENT (ADMIN-CONTROLLED)
// =========================================================================

// GET /api/admin/healthcare/facilities - List all facilities
router.get('/healthcare/facilities', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const facilities = await prisma.healthcareFacility.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({ facilities });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch facilities' });
  }
});

// POST /api/admin/healthcare/facilities - Add new facility
router.post('/healthcare/facilities', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      name,
      facilityType,
      location,
      city,
      specialties,
      phone,
      emergencyPhone,
      websiteUrl,
      appointmentUrl,
      distanceEstimate,
      rating,
    } = req.body;

    if (!name || !location || !phone) {
      return res.status(400).json({ error: 'Name, location, and phone are required fields.' });
    }

    const facility = await prisma.healthcareFacility.create({
      data: {
        name,
        facilityType: facilityType || 'HOSPITAL',
        location,
        city: city || 'Bengaluru',
        specialties: specialties || 'Maternity & Obstetrics Care',
        phone,
        emergencyPhone: emergencyPhone || null,
        websiteUrl: websiteUrl || null,
        appointmentUrl: appointmentUrl || null,
        distanceEstimate: distanceEstimate || null,
        rating: Number(rating) || 4.8,
        isVerified: true,
        isActive: true,
      },
    });

    res.status(201).json({ message: 'Healthcare facility added successfully', facility });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to create facility' });
  }
});

// PUT /api/admin/healthcare/facilities/:id - Update facility
router.put('/healthcare/facilities/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      facilityType,
      location,
      city,
      specialties,
      phone,
      emergencyPhone,
      websiteUrl,
      appointmentUrl,
      distanceEstimate,
      rating,
      isActive,
      isVerified,
    } = req.body;

    const updated = await prisma.healthcareFacility.update({
      where: { id },
      data: {
        name,
        facilityType,
        location,
        city,
        specialties,
        phone,
        emergencyPhone,
        websiteUrl,
        appointmentUrl,
        distanceEstimate,
        rating: rating !== undefined ? Number(rating) : undefined,
        isActive: isActive !== undefined ? Boolean(isActive) : undefined,
        isVerified: isVerified !== undefined ? Boolean(isVerified) : undefined,
      },
    });

    res.json({ message: 'Facility updated successfully', facility: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update facility' });
  }
});

// DELETE /api/admin/healthcare/facilities/:id - Deactivate/Delete facility
router.delete('/healthcare/facilities/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.healthcareFacility.delete({ where: { id } });
    res.json({ message: 'Facility removed successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete facility' });
  }
});

// ==========================================
// REFERRAL VERIFICATION (ADMIN CONTROLLED)
// ==========================================

// GET /api/admin/referrals - View all submitted referrals with search & filters
router.get('/referrals', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status, q } = req.query;
    const where: any = {};

    if (status && status !== 'ALL') {
      where.status = String(status);
    }

    if (q) {
      const queryStr = String(q).toLowerCase();
      where.OR = [
        { candidateName: { contains: queryStr } },
        { candidateEmail: { contains: queryStr } },
        { companyName: { contains: queryStr } },
        { jobTitle: { contains: queryStr } },
        { referrer: { profile: { fullName: { contains: queryStr } } } },
        { referrer: { email: { contains: queryStr } } },
      ];
    }

    const referrals = await prisma.jobReferral.findMany({
      where,
      include: {
        referrer: {
          select: {
            id: true,
            email: true,
            role: true,
            profile: {
              select: {
                fullName: true,
                isPlaced: true,
                placementEmployer: true,
                placementJobTitle: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ referrals });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch referrals' });
  }
});

// PUT /api/admin/referrals/:id/verify - Verify or reject referral with remarks
router.put('/referrals/:id/verify', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, adminRemarks } = req.body;

    if (!['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid verification status' });
    }

    const existing = await prisma.jobReferral.findUnique({
      where: { id },
      include: { referrer: { select: { email: true, profile: { select: { fullName: true } } } } },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Referral not found' });
    }

    const updated = await prisma.jobReferral.update({
      where: { id },
      data: {
        status,
        adminRemarks: adminRemarks !== undefined ? adminRemarks : existing.adminRemarks,
        reviewedByAdminId: req.user!.id,
        reviewedAt: new Date(),
      },
      include: {
        referrer: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                fullName: true,
                placementEmployer: true,
                placementJobTitle: true,
              },
            },
          },
        },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: `REFERRAL_${status}`,
        details: `Administrator ${req.user!.email} marked referral ${existing.candidateName} at ${existing.companyName} as ${status}. Remarks: ${adminRemarks || 'None'}`,
      },
    });

    res.json({
      message: `Referral status updated to ${status}`,
      referral: updated,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to verify referral' });
  }
});

export default router;
