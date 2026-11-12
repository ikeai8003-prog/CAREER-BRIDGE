import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const createPostSchema = z.object({
  category: z.enum([
    'COMEBACK_STORY',
    'ADVICE_SEEKING',
    'TECH_RETURN',
    'INTERVIEW_TIPS',
    'PEER_SUPPORT',
  ]),
  title: z.string().min(3),
  content: z.string().min(10),
});

// GET /api/community/posts - List posts
router.get('/posts', async (req: Request, res: Response) => {
  try {
    const { category, q } = req.query;

    const where: any = { isModerated: false };
    if (category && category !== 'ALL') {
      where.category = String(category);
    }
    if (q) {
      const queryStr = String(q).toLowerCase();
      where.OR = [
        { title: { contains: queryStr } },
        { content: { contains: queryStr } },
      ];
    }

    const posts = await prisma.communityPost.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            profile: {
              select: {
                fullName: true,
                headline: true,
                targetRole: true,
                breakDuration: true,
              },
            },
          },
        },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            user: {
              select: {
                id: true,
                profile: { select: { fullName: true, headline: true } },
              },
            },
          },
        },
      },
    });

    res.json({ posts });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch community posts' });
  }
});

// POST /api/community/posts - Create post
router.post('/posts', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = createPostSchema.parse(req.body);

    const post = await prisma.communityPost.create({
      data: {
        userId: req.user!.id,
        category: validated.category,
        title: validated.title,
        content: validated.content,
      },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            profile: { select: { fullName: true, headline: true } },
          },
        },
      },
    });

    res.status(201).json({ message: 'Post published!', post });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Failed to create post' });
  }
});

// POST /api/community/posts/:id/like - Like post
router.post('/posts/:id/like', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const post = await prisma.communityPost.update({
      where: { id },
      data: {
        likesCount: { increment: 1 },
      },
    });

    res.json({ likesCount: post.likesCount });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to like post' });
  }
});

// POST /api/community/posts/:id/comments - Add comment
router.post('/posts/:id/comments', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Comment content cannot be empty' });
    }

    const comment = await prisma.postComment.create({
      data: {
        postId: id,
        userId: req.user!.id,
        content: content.trim(),
      },
      include: {
        user: {
          select: {
            id: true,
            profile: { select: { fullName: true, headline: true } },
          },
        },
      },
    });

    res.status(201).json({ message: 'Comment added', comment });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to add comment' });
  }
});

// POST /api/community/posts/:id/report - Report post
router.post('/posts/:id/report', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason || reason.trim().length === 0) {
      return res.status(400).json({ error: 'Report reason is required' });
    }

    await Promise.all([
      prisma.postReport.create({
        data: {
          postId: id,
          reporterId: req.user!.id,
          reason: reason.trim(),
        },
      }),
      prisma.communityPost.update({
        where: { id },
        data: {
          isReported: true,
          reportReason: reason.trim(),
        },
      }),
    ]);

    res.json({ message: 'Report submitted. Our moderation team will review this post shortly.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to report post' });
  }
});

export default router;
