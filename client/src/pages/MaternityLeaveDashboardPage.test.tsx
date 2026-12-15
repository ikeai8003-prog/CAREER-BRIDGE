import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MaternityLeaveDashboardPage } from './MaternityLeaveDashboardPage';
import { PregnancyDashboardPage } from './PregnancyDashboardPage';
import { AuthProvider } from '../context/AuthContext';
import api from '../services/api';

describe('Maternity Leave Dashboard Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const renderWithAuth = (ui: React.ReactElement, mockUser: any) => {
    localStorage.setItem('careerbridge_token', 'mock-test-jwt');
    vi.spyOn(api, 'getMe').mockResolvedValue({ user: mockUser });
    vi.spyOn(api, 'getProfile').mockResolvedValue({ profile: mockUser.profile });
    vi.spyOn(api, 'getSchemes').mockResolvedValue({
      schemes: [
        { id: 'scheme-1', name: 'PMMVY Maternity Benefit', category: 'MATERNITY_BENEFITS' },
        { id: 'scheme-2', name: 'Maternity Benefit Act 2017 & Creche Mandate', category: 'LEGAL_RIGHTS' },
      ],
      categories: ['MATERNITY_BENEFITS', 'LEGAL_RIGHTS'],
      total: 2,
    });

    return render(<AuthProvider>{ui}</AuthProvider>);
  };

  it('1. Renders personalized welcome message and dynamic week counter for active leave', async () => {
    // Leave started 4 weeks ago
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 28);
    const leaveStartDate = pastDate.toISOString().slice(0, 10);

    const mockUser = {
      id: 'maternity-1',
      email: 'meera.patel@example.com',
      role: 'RETURNER',
      profile: {
        fullName: 'Meera Patel',
        lifeSituation: 'MATERNITY_LEAVE',
        leaveStartDate,
        expectedReturnDate: '',
        expectedDeliveryDate: '',
      },
    };

    const mockNavigate = vi.fn();
    renderWithAuth(<MaternityLeaveDashboardPage onNavigate={mockNavigate} />, mockUser);

    // Welcome title & name
    expect(await screen.findByText(/Focus on Bonding, Rest & Healing, Meera/i)).toBeInTheDocument();
    expect(screen.getByText(/Maternity Leave & Recovery Space/i)).toBeInTheDocument();

    // Week indicator & statutory duration
    expect(screen.getByText(/26 Weeks \(182 Days\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Maternity Benefit Act 2017 Entitlement/i)).toBeInTheDocument();

    // 5-Phase Roadmap rendered
    expect(screen.getByText(/Maternity Leave Roadmap \(26 Weeks Statutory\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Postnatal Healing & Newborn Bonding/i)).toBeInTheDocument();
    expect(screen.getByText(/Pediatric Immunization & Feeding Balance/i)).toBeInTheDocument();
    expect(screen.getByText(/Childcare & Vetted Creche Shortlisting/i)).toBeInTheDocument();
  });

  it('2. Shows prompt and configure button when leave start date is not configured', async () => {
    const mockUser = {
      id: 'maternity-no-dates',
      email: 'new.mother@example.com',
      role: 'RETURNER',
      profile: {
        fullName: 'Asha Verma',
        lifeSituation: 'MATERNITY_LEAVE',
        leaveStartDate: '',
        expectedReturnDate: '',
      },
    };

    const mockNavigate = vi.fn();
    renderWithAuth(<MaternityLeaveDashboardPage onNavigate={mockNavigate} />, mockUser);

    expect(await screen.findByText(/Leave Dates Not Set/i)).toBeInTheDocument();
    expect(screen.getByText(/Set your maternity leave schedule/i)).toBeInTheDocument();

    const configBtn = screen.getByText(/Configure Schedule/i);
    expect(configBtn).toBeInTheDocument();
    fireEvent.click(configBtn);
    expect(mockNavigate).toHaveBeenCalledWith('maternity-leave-planner');
  });

  it('3. Handles future planned leave start date countdown', async () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 10);
    // local calendar date (toISOString is UTC and is a day behind in India before 05:30)
    const pad = (n: number) => String(n).padStart(2, '0');
    const leaveStartDate = `${futureDate.getFullYear()}-${pad(futureDate.getMonth() + 1)}-${pad(futureDate.getDate())}`;

    const mockUser = {
      id: 'maternity-future',
      email: 'future.mother@example.com',
      role: 'RETURNER',
      profile: {
        fullName: 'Kavita Iyer',
        lifeSituation: 'MATERNITY_LEAVE',
        leaveStartDate,
        expectedReturnDate: '',
      },
    };

    const mockNavigate = vi.fn();
    renderWithAuth(<MaternityLeaveDashboardPage onNavigate={mockNavigate} />, mockUser);

    expect(await screen.findByText(/Starts in 10 days/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Preparatory Window/i).length).toBeGreaterThan(0);
  });

  it('4. Handles quick navigation CTAs to maternity modules', async () => {
    const mockUser = {
      id: 'maternity-nav',
      email: 'nav.tester@example.com',
      role: 'RETURNER',
      profile: {
        fullName: 'Sunita Rao',
        lifeSituation: 'MATERNITY_LEAVE',
        leaveStartDate: '2026-10-01',
      },
    };

    const mockNavigate = vi.fn();
    renderWithAuth(<MaternityLeaveDashboardPage onNavigate={mockNavigate} />, mockUser);

    // Click Adjust Leave Dates
    const adjustBtn = await screen.findByText(/Adjust Leave Dates/i);
    fireEvent.click(adjustBtn);
    expect(mockNavigate).toHaveBeenCalledWith('maternity-leave-planner');

    // Click Maternity Rights CTA
    const rightsBtn = screen.getByText(/Review Complete Legal Rights/i);
    fireEvent.click(rightsBtn);
    expect(mockNavigate).toHaveBeenCalledWith('pregnancy-rights');
  });

  it('5. Ensures no regression: Pregnancy Dashboard renders clinical ultrasound & appointment features', async () => {
    const mockPregnantUser = {
      id: 'pregnant-1',
      email: 'priya.pregnancy@example.com',
      role: 'RETURNER',
      profile: {
        fullName: 'Priya Sharma',
        lifeSituation: 'PREGNANT',
        pregnancyStage: 'Second Trimester',
        expectedDeliveryDate: '2027-02-15',
      },
    };

    vi.spyOn(api, 'getHealthcareStatus').mockResolvedValue({
      patient: { assignedHospitalName: 'Apollo Cradle Maternity', uhid: 'UHID-99201' },
      notifications: [],
      hospitalsCount: 1,
    } as any);
    vi.spyOn(api, 'getPatientAppointments').mockResolvedValue({ appointments: [], total: 0 });
    if (typeof (api as any).getPatientHospitalMedications === 'function') {
      vi.spyOn(api as any, 'getPatientHospitalMedications').mockResolvedValue({ medications: [] });
    }
    if (typeof (api as any).getPatientHospitalDietPlans === 'function') {
      vi.spyOn(api as any, 'getPatientHospitalDietPlans').mockResolvedValue({ dietPlans: [] });
    }
    if (typeof (api as any).getPatientClinicalNotes === 'function') {
      vi.spyOn(api as any, 'getPatientClinicalNotes').mockResolvedValue({ clinicalNotes: [] });
    }
    if (typeof (api as any).getScanReports === 'function') {
      vi.spyOn(api as any, 'getScanReports').mockResolvedValue({ scanReports: [] });
    }

    const mockNavigate = vi.fn();
    renderWithAuth(<PregnancyDashboardPage onNavigate={mockNavigate} />, mockPregnantUser);

    // Verify Pregnancy Dashboard specific components render cleanly
    expect(await screen.findByText(/Welcome back, Priya/i)).toBeInTheDocument();
    expect(screen.getByText(/Maternal Healthcare & Wellbeing Portal/i)).toBeInTheDocument();
    expect(screen.getByText(/Active Antenatal Care/i)).toBeInTheDocument();
  });
});
