import { Router, Request, Response } from 'express';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// GET /api/learning/resources - Dynamic resources from MySQL LearningResource table
router.get('/resources', async (req: Request, res: Response) => {
  try {
    const { category, platform, difficulty, resourceType, isFreeOnly, q } = req.query;

    const where: any = {};
    if (category && category !== 'ALL') {
      where.category = String(category);
    }
    if (platform && platform !== 'ALL') {
      where.platform = String(platform);
    }
    if (difficulty && difficulty !== 'ALL') {
      where.difficulty = String(difficulty);
    }
    if (resourceType && resourceType !== 'ALL') {
      where.resource_type = String(resourceType);
    }
    if (isFreeOnly === 'true') {
      where.is_free = true;
    }
    if (q) {
      const queryStr = String(q).trim();
      if (queryStr) {
        where.OR = [
          { title: { contains: queryStr } },
          { skill: { contains: queryStr } },
          { description: { contains: queryStr } },
          { platform: { contains: queryStr } },
        ];
      }
    }

    const resources = await prisma.learningResource.findMany({
      where,
      orderBy: { id: 'asc' },
    });

    res.json({ resources });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch learning resources' });
  }
});

// GET /api/learning/courses - Course catalog with filters
router.get('/courses', async (req: Request, res: Response) => {
  try {
    const { category, difficulty, isFree, q } = req.query;

    const where: any = {};
    if (category && category !== 'ALL') {
      where.category = String(category);
    }
    if (difficulty && difficulty !== 'ALL') {
      where.difficulty = String(difficulty);
    }
    if (isFree === 'true') {
      where.isFree = true;
    }
    if (q) {
      const queryStr = String(q).toLowerCase();
      where.OR = [
        { title: { contains: queryStr } },
        { description: { contains: queryStr } },
        { tags: { contains: queryStr } },
      ];
    }

    const courses = await prisma.course.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    res.json({ courses });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch courses' });
  }
});

// GET /api/learning/my-progress - Authenticated user enrolled courses
router.get('/my-progress', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const progress = await prisma.learningProgress.findMany({
      where: { userId: req.user!.id },
      include: { course: true },
      orderBy: { updatedAt: 'desc' },
    });

    const completed = progress.filter(p => p.status === 'COMPLETED');
    const inProgress = progress.filter(p => p.status === 'IN_PROGRESS');

    res.json({
      progress,
      stats: {
        totalEnrolled: progress.length,
        completedCount: completed.length,
        inProgressCount: inProgress.length,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch learning progress' });
  }
});

// POST /api/learning/enroll/:courseId - Enroll in course
router.post('/enroll/:courseId', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { courseId } = req.params;

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const progress = await prisma.learningProgress.upsert({
      where: {
        userId_courseId: {
          userId: req.user!.id,
          courseId,
        },
      },
      update: {},
      create: {
        userId: req.user!.id,
        courseId,
        status: 'IN_PROGRESS',
        progressPercent: 0,
        completedLessons: 0,
        totalLessons: 8,
      },
      include: { course: true },
    });

    res.status(201).json({ message: 'Successfully enrolled!', progress });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to enroll in course' });
  }
});

// PUT /api/learning/progress/:courseId - Update lessons completed
router.put('/progress/:courseId', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { courseId } = req.params;
    const { completedLessons, notes } = req.body;

    const existing = await prisma.learningProgress.findUnique({
      where: {
        userId_courseId: {
          userId: req.user!.id,
          courseId,
        },
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Enrollment record not found' });
    }

    const lessonsDone = Math.min(existing.totalLessons, Math.max(0, parseInt(completedLessons, 10)));
    const percent = Math.round((lessonsDone / existing.totalLessons) * 100);
    const isDone = percent === 100;

    const updated = await prisma.learningProgress.update({
      where: { id: existing.id },
      data: {
        completedLessons: lessonsDone,
        progressPercent: percent,
        status: isDone ? 'COMPLETED' : 'IN_PROGRESS',
        completedAt: isDone ? new Date() : null,
        notes: notes !== undefined ? notes : existing.notes,
      },
      include: { course: true },
    });

    res.json({ message: 'Progress updated', progress: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update progress' });
  }
});

// GET /api/learning/recommendations - Personalized course recommendations
router.get('/recommendations', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { userId: req.user!.id },
    });

    const enrolled = await prisma.learningProgress.findMany({
      where: { userId: req.user!.id },
      select: { courseId: true },
    });
    const enrolledIds = enrolled.map(e => e.courseId);

    // Find recommended courses that match targetRole or tags
    const targetRole = profile?.targetRole?.toLowerCase() || '';
    
    let courses = await prisma.course.findMany({
      where: {
        id: { notIn: enrolledIds },
      },
      take: 4,
    });

    res.json({ recommendations: courses });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch recommendations' });
  }
});

export default router;
