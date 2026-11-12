import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { AIService } from '../services/aiService.js';

const router = Router();

const chatSchema = z.object({
  message: z.string().min(1),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant', 'system']),
        content: z.string(),
      })
    )
    .optional()
    .default([]),
});

// POST /api/ai/chat - Conversational AI Career Assistant
router.post('/chat', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { message, history } = chatSchema.parse(req.body);

    // Retrieve user profile & passport context
    const profile = await prisma.profile.findUnique({
      where: { userId: req.user!.id },
    });

    const passportEntries = await prisma.careerGapPassportEntry.findMany({
      where: { userId: req.user!.id },
      take: 6,
    });

    const aiResult = await AIService.chat(message, history, {
      profile,
      passportEntries,
      userRole: req.user!.role,
    });

    res.json({
      response: aiResult.response,
      provider: aiResult.provider,
      suggestions: aiResult.suggestions || [
        'How do I explain my career gap in an interview?',
        'Give me a 30-day comeback plan',
        'Help me polish my Career Gap Passport summary',
      ],
      disclaimer: 'AI recommendations are for guidance and preparation only. Verified employment outcomes depend on individual employer decisions.',
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'AI assistant encountered an issue' });
  }
});

// POST /api/ai/skill-gap - Structured skill gap analysis
router.post('/skill-gap', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { userId: req.user!.id },
    });

    const targetRole = req.body.targetRole || profile?.targetRole || 'Frontend Developer';
    const analysis = AIService.analyzeSkillGaps(profile, targetRole);

    res.json({ analysis });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Skill gap analysis failed' });
  }
});

// POST /api/ai/interview-prep - Targeted interview questions & answer scripts
router.post('/interview-prep', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { userId: req.user!.id },
    });

    const targetRole = profile?.targetRole || 'Professional';
    const breakDuration = profile?.breakDuration || 'career pause';
    const breakReason = profile?.breakReason || 'caregiving responsibilities';

    const prep = [
      {
        question: `How do you explain your ${breakDuration} break away from work?`,
        focus: 'Confidence, conciseness, and forward-looking momentum',
        recommendedAnswer: `I took an intentional ${breakDuration} pause to focus on ${breakReason}. During this period, I honed high-value transferable skills such as crisis prioritization, negotiation, and adaptability. Over the past several months, I completed dedicated refreshers in modern tooling and am fully positioned and energized to excel in this ${targetRole} role.`,
        proTips: [
          'Keep the explanation under 40 seconds.',
          'Never apologize for taking time for family or health.',
          'End by connecting back to why this specific role excites you today.',
        ],
      },
      {
        question: `Technology and workflows have evolved. How did you keep your skills up to date?`,
        focus: 'Initiative, growth mindset, and technical curiosity',
        recommendedAnswer: `I treated my return preparation like a strategic project. I completed coursework on Career Bridge, studied modern team workflows like Agile CI/CD and AI-assisted workflows, and created personal practice exercises. Core problem-solving doesn't expire—and my ability to learn quickly is sharper than ever.`,
        proTips: [
          'Cite specific courses or certifications from your Career Gap Passport.',
          'Mention hands-on exercises rather than just passive reading.',
        ],
      },
      {
        question: `How will you handle the balance between family responsibilities and workplace commitments?`,
        focus: 'Reliability, systems thinking, and clear logistics',
        recommendedAnswer: `I have established a robust support infrastructure with dedicated childcare and secondary contingency plans. My commitment during working hours is 100% focused, and I thrive in environments with clear milestones, accountability, and strong communication.`,
        proTips: [
          'Convey that your home logistics are settled and ready.',
          'Highlight your organizational discipline and respect for deadlines.',
        ],
      },
    ];

    res.json({ questions: prep });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Interview prep generation failed' });
  }
});

export default router;
