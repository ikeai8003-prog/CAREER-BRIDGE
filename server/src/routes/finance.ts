import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const budgetSchema = z.object({
  monthYear: z.string().default('2026-10'),
  expectedReturnSalary: z.number().min(0),
  otherIncome: z.number().min(0).default(0),
  childcareExpense: z.number().min(0),
  housingExpense: z.number().min(0),
  transportExpense: z.number().min(0),
  healthcareExpense: z.number().min(0),
  otherExpenses: z.number().min(0),
  targetSavings: z.number().min(0),
  notes: z.string().optional().nullable(),
});

const savingsGoalSchema = z.object({
  title: z.string().min(2),
  targetAmount: z.number().positive(),
  currentAmount: z.number().min(0).default(0),
  targetDate: z.string().optional().nullable(),
});

// GET /api/finance/budget - Get current user budget
router.get('/budget', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    let budget = await prisma.budgetPlan.findFirst({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: 'desc' },
    });

    if (!budget) {
      // Create sensible default budget for returner demo
      budget = await prisma.budgetPlan.create({
        data: {
          userId: req.user!.id,
          monthYear: '2026-10',
          expectedReturnSalary: 6800,
          otherIncome: 0,
          childcareExpense: 1450,
          housingExpense: 1900,
          transportExpense: 250,
          healthcareExpense: 320,
          otherExpenses: 680,
          targetSavings: 2200,
        },
      });
    }

    const totalIncome = budget.expectedReturnSalary + budget.otherIncome;
    const totalExpenses =
      budget.childcareExpense +
      budget.housingExpense +
      budget.transportExpense +
      budget.healthcareExpense +
      budget.otherExpenses;
    const netSavings = totalIncome - totalExpenses;

    res.json({
      budget,
      summary: {
        totalIncome,
        totalExpenses,
        netSavings,
        savingsRate: totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch budget' });
  }
});

// POST /api/finance/budget - Save budget plan
router.post('/budget', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = budgetSchema.parse(req.body);

    const budget = await prisma.budgetPlan.upsert({
      where: {
        userId_monthYear: {
          userId: req.user!.id,
          monthYear: validated.monthYear,
        },
      },
      update: validated,
      create: {
        userId: req.user!.id,
        ...validated,
      },
    });

    const totalIncome = budget.expectedReturnSalary + budget.otherIncome;
    const totalExpenses =
      budget.childcareExpense +
      budget.housingExpense +
      budget.transportExpense +
      budget.healthcareExpense +
      budget.otherExpenses;
    const netSavings = totalIncome - totalExpenses;

    res.json({
      message: 'Budget plan saved successfully',
      budget,
      summary: {
        totalIncome,
        totalExpenses,
        netSavings,
        savingsRate: totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0,
      },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Failed to update budget' });
  }
});

// GET /api/finance/savings - Get savings goals
router.get('/savings', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const goals = await prisma.savingsGoal.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ goals });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch savings goals' });
  }
});

// POST /api/finance/savings - Add goal
router.post('/savings', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = savingsGoalSchema.parse(req.body);

    const goal = await prisma.savingsGoal.create({
      data: {
        userId: req.user!.id,
        title: validated.title,
        targetAmount: validated.targetAmount,
        currentAmount: validated.currentAmount,
        targetDate: validated.targetDate ? new Date(validated.targetDate) : null,
      },
    });

    res.status(201).json({ message: 'Savings goal created', goal });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: error.message || 'Failed to create goal' });
  }
});

// PUT /api/finance/savings/:id - Update goal amount
router.put('/savings/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { currentAmount } = req.body;

    const existing = await prisma.savingsGoal.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user!.id) {
      return res.status(404).json({ error: 'Goal not found or unauthorized' });
    }

    const updated = await prisma.savingsGoal.update({
      where: { id },
      data: { currentAmount: parseFloat(currentAmount) },
    });

    res.json({ message: 'Goal updated', goal: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update savings goal' });
  }
});

// DELETE /api/finance/savings/:id - Delete goal
router.delete('/savings/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existing = await prisma.savingsGoal.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user!.id) {
      return res.status(404).json({ error: 'Goal not found or unauthorized' });
    }

    await prisma.savingsGoal.delete({ where: { id } });

    res.json({ message: 'Savings goal deleted' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete savings goal' });
  }
});

// POST /api/finance/calculate-return - Return-to-work financial projection
router.post('/calculate-return', (req, res) => {
  try {
    const { annualSalary = 85000, monthlyChildcare = 1500, monthlyCommute = 200, taxRate = 0.22 } = req.body;

    const monthlyGross = annualSalary / 12;
    const monthlyTax = monthlyGross * taxRate;
    const monthlyNetSalary = monthlyGross - monthlyTax;
    const additionalWorkExpenses = Number(monthlyChildcare) + Number(monthlyCommute);
    const netTakeHomeAdvantage = monthlyNetSalary - additionalWorkExpenses;
    const annualNetAdvantage = netTakeHomeAdvantage * 12;

    res.json({
      projection: {
        annualSalary: Number(annualSalary),
        monthlyGross: Math.round(monthlyGross),
        monthlyTax: Math.round(monthlyTax),
        monthlyNet: Math.round(monthlyNetSalary),
        monthlyNetSalary: Math.round(monthlyNetSalary),
        returnCosts: Math.round(additionalWorkExpenses),
        additionalWorkExpenses: Math.round(additionalWorkExpenses),
        netTakeHome: Math.round(netTakeHomeAdvantage),
        netTakeHomeAdvantage: Math.round(netTakeHomeAdvantage),
        annualNetGain: Math.round(annualNetAdvantage),
        annualNetAdvantage: Math.round(annualNetAdvantage),
        childcarePercentageOfNet: monthlyNetSalary > 0 ? Math.round((Number(monthlyChildcare) / monthlyNetSalary) * 100) : 0,
        recommendedBreakEvenMonths: 3,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Calculation error' });
  }
});

export default router;
