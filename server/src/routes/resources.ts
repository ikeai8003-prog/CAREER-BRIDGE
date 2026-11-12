import { Router, Request, Response } from 'express';
import prisma from '../prisma.js';

const router = Router();

// GET /api/resources - List support resources with filtering
router.get('/', async (req: Request, res: Response) => {
  try {
    const { category, location, q } = req.query;

    const where: any = {};
    if (category && category !== 'ALL') {
      where.category = String(category);
    }
    if (location && location !== 'ALL') {
      where.location = { contains: String(location) };
    }
    if (q) {
      const queryStr = String(q).toLowerCase();
      where.OR = [
        { title: { contains: queryStr } },
        { description: { contains: queryStr } },
        { providerName: { contains: queryStr } },
      ];
    }

    const resources = await prisma.supportResource.findMany({
      where,
      orderBy: { title: 'asc' },
    });

    res.json({ resources });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch resources' });
  }
});

// GET /api/resources/categories - Category counts
router.get('/categories', async (req: Request, res: Response) => {
  try {
    const counts = await prisma.supportResource.groupBy({
      by: ['category'],
      _count: { id: true },
    });

    res.json({ categories: counts });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch categories' });
  }
});

export default router;
