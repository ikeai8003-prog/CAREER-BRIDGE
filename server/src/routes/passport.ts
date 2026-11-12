import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const passportEntrySchema = z.object({
  category: z.enum([
    'PREVIOUS_EXPERIENCE',
    'TRANSFERABLE_SKILL',
    'BREAK_LEARNING',
    'CERTIFICATION',
    'PRACTICE_PROJECT',
    'VOLUNTEERING',
    'CAREER_GOAL',
  ]),
  title: z.string().min(2),
  organization: z.string().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  isOngoing: z.boolean().default(false),
  description: z.string().min(5),
  skillsDemonstrated: z.string().optional().nullable(),
  evidenceUrl: z.string().optional().nullable(),
  sortOrder: z.number().optional().default(0),
});

// GET /api/passport - Get all passport entries for authenticated user
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const entries = await prisma.careerGapPassportEntry.findMany({
      where: { userId: req.user!.id },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });

    const profile = await prisma.profile.findUnique({
      where: { userId: req.user!.id },
    });

    // Grouping by category for easy UI display
    const grouped = {
      PREVIOUS_EXPERIENCE: entries.filter(e => e.category === 'PREVIOUS_EXPERIENCE'),
      TRANSFERABLE_SKILL: entries.filter(e => e.category === 'TRANSFERABLE_SKILL'),
      BREAK_LEARNING: entries.filter(e => e.category === 'BREAK_LEARNING'),
      CERTIFICATION: entries.filter(e => e.category === 'CERTIFICATION'),
      PRACTICE_PROJECT: entries.filter(e => e.category === 'PRACTICE_PROJECT'),
      VOLUNTEERING: entries.filter(e => e.category === 'VOLUNTEERING'),
      CAREER_GOAL: entries.filter(e => e.category === 'CAREER_GOAL'),
    };

    res.json({ entries, grouped, profile });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch passport entries' });
  }
});

// POST /api/passport - Add new entry
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = passportEntrySchema.parse(req.body);

    const entry = await prisma.careerGapPassportEntry.create({
      data: {
        userId: req.user!.id,
        ...validated,
      },
    });

    res.status(201).json({ message: 'Passport entry created', entry });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Failed to create passport entry' });
  }
});

// PUT /api/passport/:id - Update entry
router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const validated = passportEntrySchema.parse(req.body);

    // Verify ownership
    const existing = await prisma.careerGapPassportEntry.findUnique({
      where: { id },
    });

    if (!existing || existing.userId !== req.user!.id) {
      return res.status(404).json({ error: 'Entry not found or unauthorized' });
    }

    const updated = await prisma.careerGapPassportEntry.update({
      where: { id },
      data: validated,
    });

    res.json({ message: 'Passport entry updated', entry: updated });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Failed to update passport entry' });
  }
});

// DELETE /api/passport/:id - Delete entry
router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existing = await prisma.careerGapPassportEntry.findUnique({
      where: { id },
    });

    if (!existing || existing.userId !== req.user!.id) {
      return res.status(404).json({ error: 'Entry not found or unauthorized' });
    }

    await prisma.careerGapPassportEntry.delete({
      where: { id },
    });

    res.json({ message: 'Entry removed from passport successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete passport entry' });
  }
});

// POST /api/passport/generate-summary - Synthesize professional summary from passport
router.post('/generate-summary', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { userId: req.user!.id },
    });

    const entries = await prisma.careerGapPassportEntry.findMany({
      where: { userId: req.user!.id },
    });

    const skills = profile?.skills || 'Technical leadership, Agile workflow, Stakeholder collaboration';
    const targetRole = profile?.targetRole || profile?.previousRole || 'Technology Specialist';
    const breakDuration = profile?.breakDuration || 'career transition';
    const breakReason = profile?.breakReason || 'caregiving responsibilities';

    const breakLearnings = entries
      .filter(e => e.category === 'BREAK_LEARNING' || e.category === 'CERTIFICATION')
      .map(e => e.title)
      .join(', ');

    const volunteering = entries
      .filter(e => e.category === 'VOLUNTEERING')
      .map(e => e.title)
      .join(', ');

    let summary = `Dedicated and adaptable ${targetRole} with ${profile?.yearsExperience || '5+'} years of foundational professional experience. `;
    summary += `Following an intentional ${breakDuration} break devoted to ${breakReason}, successfully completed focused upskilling `;
    if (breakLearnings) {
      summary += `in ${breakLearnings}. `;
    } else {
      summary += `in modern industry practices and tools (${skills}). `;
    }
    if (volunteering) {
      summary += `Demonstrated continued leadership and community impact through ${volunteering}. `;
    }
    summary += `Now fully prepared and motivated to bring deep emotional intelligence, sharp problem-solving skills, and refreshed technical capabilities to a dynamic returnship or full-time opportunity.`;

    res.json({ summary });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to generate summary' });
  }
});

export default router;
