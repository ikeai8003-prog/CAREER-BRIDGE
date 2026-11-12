import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { FinancePage } from './pages/FinancePage';
import api from './services/api';

describe('FinancePage Resilience & toLocaleString Safety Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Loads successfully for a user with NO financial records (empty state)', async () => {
    vi.spyOn(api, 'getBudget').mockResolvedValue({ budget: null } as any);
    vi.spyOn(api, 'getSavingsGoals').mockResolvedValue({ goals: [] } as any);
    vi.spyOn(api, 'calculateReturnProjection').mockResolvedValue({
      projection: {
        monthlyGross: 7083,
        monthlyNet: 5525,
        monthlyNetSalary: 5525,
        netTakeHome: 3675,
        netTakeHomeAdvantage: 3675,
        annualNetGain: 44100,
        annualNetAdvantage: 44100,
        childcarePercentageOfNet: 29,
      },
    } as any);

    render(<FinancePage />);

    await waitFor(() => {
      expect(screen.getByText(/Return-to-Work Financial Empowerment/i)).toBeInTheDocument();
      expect(screen.getByText(/No Monthly Budget Configured Yet/i)).toBeInTheDocument();
      expect(screen.getByText(/No Savings Goals Configured Yet/i)).toBeInTheDocument();
    });
  });

  it('2. Loads successfully for a user with full budget records', async () => {
    vi.spyOn(api, 'getBudget').mockResolvedValue({
      budget: {
        id: 'budget-1',
        userId: 'usr-1',
        monthYear: '2026-11',
        expectedReturnSalary: 8000,
        otherIncome: 500,
        childcareExpense: 1800,
        housingExpense: 2200,
        transportExpense: 300,
        healthcareExpense: 400,
        otherExpenses: 600,
        targetSavings: 2500,
        notes: 'Target budget',
      },
    } as any);
    vi.spyOn(api, 'getSavingsGoals').mockResolvedValue({ goals: [] } as any);

    render(<FinancePage />);

    await waitFor(() => {
      expect(screen.getByText(/Monthly Returnee Budget Planner/i)).toBeInTheDocument();
      expect(screen.getByText(/Net Monthly Balance:/i)).toBeInTheDocument();
    });
  });

  it('3. Loads successfully for a user with savings goals and active expenses', async () => {
    vi.spyOn(api, 'getBudget').mockResolvedValue({
      budget: {
        id: 'budget-2',
        userId: 'usr-2',
        monthYear: '2026-11',
        expectedReturnSalary: 9000,
        otherIncome: 0,
        childcareExpense: 2000,
        housingExpense: 2500,
        transportExpense: 400,
        healthcareExpense: 500,
        otherExpenses: 800,
        targetSavings: 2800,
      },
    } as any);
    vi.spyOn(api, 'getSavingsGoals').mockResolvedValue({
      goals: [
        {
          id: 'goal-1',
          userId: 'usr-2',
          title: '3-Month Emergency Daycare Buffer',
          targetAmount: 6000,
          currentAmount: 3000,
          createdAt: new Date().toISOString(),
        },
      ],
    } as any);

    render(<FinancePage />);

    await waitFor(() => {
      expect(screen.getByText(/3-Month Emergency Daycare Buffer/i)).toBeInTheDocument();
      expect(screen.getByText(/50% Funded/i)).toBeInTheDocument();
    });
  });

  it('4. Handles missing optional financial fields without crashing', async () => {
    vi.spyOn(api, 'getBudget').mockResolvedValue({
      budget: {
        id: 'budget-3',
        userId: 'usr-3',
        monthYear: '',
        expectedReturnSalary: 6000,
        otherIncome: null,
        childcareExpense: null,
        housingExpense: undefined,
        transportExpense: 0,
        healthcareExpense: null,
        otherExpenses: null,
        targetSavings: null,
        notes: null,
      },
    } as any);
    vi.spyOn(api, 'getSavingsGoals').mockResolvedValue({
      goals: [
        {
          id: 'goal-2',
          userId: 'usr-3',
          title: 'Upskilling Certification Fund',
          targetAmount: null as any,
          currentAmount: null as any,
          targetDate: null,
          createdAt: new Date().toISOString(),
        },
      ],
    } as any);

    render(<FinancePage />);

    await waitFor(() => {
      expect(screen.getByText(/Upskilling Certification Fund/i)).toBeInTheDocument();
    });
  });

  it('5. Handles API responses containing undefined or null projection values safely', async () => {
    vi.spyOn(api, 'getBudget').mockResolvedValue({ budget: null } as any);
    vi.spyOn(api, 'getSavingsGoals').mockResolvedValue({ goals: [] } as any);
    // Simulating the exact scenario where monthlyNetSalary and other fields were undefined!
    vi.spyOn(api, 'calculateReturnProjection').mockResolvedValue({
      projection: {
        monthlyGross: undefined,
        monthlyNetSalary: undefined,
        netTakeHomeAdvantage: null,
        annualNetAdvantage: undefined,
        childcarePercentageOfNet: null,
      },
    } as any);

    render(<FinancePage />);

    await waitFor(() => {
      // Must NOT throw TypeError: Cannot read properties of undefined (reading 'toLocaleString')
      expect(screen.getByText(/Return-to-Work Salary & Childcare Calculator/i)).toBeInTheDocument();
      expect(screen.getByText(/Gross Monthly Return/i)).toBeInTheDocument();
    });
  });

  it('6. Handles API failure gracefully without crashing the page', async () => {
    vi.spyOn(api, 'getBudget').mockRejectedValue(new Error('Network connectivity drop'));
    vi.spyOn(api, 'getSavingsGoals').mockRejectedValue(new Error('500 Internal Server Error'));
    vi.spyOn(api, 'calculateReturnProjection').mockResolvedValue({
      projection: {
        monthlyGross: 7083,
        monthlyNet: 5525,
      },
    } as any);

    render(<FinancePage />);

    await waitFor(() => {
      expect(screen.getByText(/Return-to-Work Financial Empowerment/i)).toBeInTheDocument();
      expect(screen.getByText(/Return-to-Work Salary & Childcare Calculator/i)).toBeInTheDocument();
    });
  });
});

