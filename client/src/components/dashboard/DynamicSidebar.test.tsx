import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Sidebar } from '../layout/Sidebar';
import { AuthProvider } from '../../context/AuthContext';
import api from '../../services/api';
import { buildDynamicSidebarFromNeeds } from '../../config/supportMapping';

describe('Dynamic Sidebar Generation Based on Signup Support Requirements', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('1. Builds deduplicated sidebar items for Pregnancy & Maternity Support', () => {
    const items = buildDynamicSidebarFromNeeds(['PREGNANCY_MATERNITY']);
    const labels = items.map((i) => i.label);
    expect(labels).toEqual([
      'My Dashboard',
      'Pregnancy & Maternity',
      'Healthcare & Wellness',
      'My Appointments',
      'My Profile',
      'Settings',
    ]);
  });

  it('2. Builds sidebar for Government Schemes & Benefits without career or pregnancy items', () => {
    const items = buildDynamicSidebarFromNeeds(['GOV_SCHEMES_BENEFITS']);
    const labels = items.map((i) => i.label);
    expect(labels).toEqual([
      'My Dashboard',
      'Government Schemes',
      'Benefits & Eligibility',
      'Application Guidance',
      'My Profile',
      'Settings',
    ]);
  });

  it('3. Combines Career Guidance + Skill Development + Jobs without duplicate modules', () => {
    const items = buildDynamicSidebarFromNeeds([
      'CAREER_GUIDANCE',
      'SKILL_DEVELOPMENT',
      'INTERVIEW_PREP',
      'JOBS_RETURNSHIPS',
      'MENTORSHIP_COMMUNITY',
    ]);
    const ids = items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(items.map((i) => i.label)).toContain('Career Roadmap');
    expect(items.map((i) => i.label)).toContain('Skill Development');
    expect(items.map((i) => i.label)).toContain('Interview Preparation');
    expect(items.map((i) => i.label)).toContain('Jobs & Returnships');
    expect(items.map((i) => i.label)).toContain('Mentorship & Community');
    expect(items.map((i) => i.label)).not.toContain('Pregnancy & Maternity');
  });

  it('4. Deduplicates shared Healthcare & Wellness item when Pregnancy and Mental Health are both selected', () => {
    const items = buildDynamicSidebarFromNeeds(['PREGNANCY_MATERNITY', 'HEALTHCARE_WELLNESS', 'MENTAL_HEALTH']);
    const resourceOccurrences = items.filter((i) => i.id === 'resources').length;
    expect(resourceOccurrences).toBe(1);
  });

  it('5a. Renders Pregnancy sidebar items for User A with PREGNANCY_MATERNITY', async () => {
    localStorage.setItem('careerbridge_token', 'tok-a');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: {
        id: 'user-a',
        email: 'a@example.com',
        role: 'RETURNER',
        profile: { fullName: 'User A', lifeSituation: 'PREGNANT', additionalSupportRequirements: '["PREGNANCY_MATERNITY"]' },
      },
    });
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({
      userId: 'user-a',
      role: 'RETURNER',
      isOnboardingCompleted: true,
      selectedNeeds: ['PREGNANCY_MATERNITY'],
      sidebarItems: buildDynamicSidebarFromNeeds(['PREGNANCY_MATERNITY']),
    });

    render(
      <AuthProvider>
        <Sidebar activeTab="dashboard" setActiveTab={vi.fn()} isOpenMobile={false} onCloseMobile={vi.fn()} />
      </AuthProvider>
    );

    expect(await screen.findByText('My Dashboard')).toBeInTheDocument();
    expect(await screen.findByText('Pregnancy & Maternity')).toBeInTheDocument();
    expect(screen.queryByText('Jobs & Returnships')).not.toBeInTheDocument();
  });

  it('5b. Renders Jobs & Returnships sidebar items for User B with JOBS_RETURNSHIPS', async () => {
    localStorage.setItem('careerbridge_token', 'tok-b');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: {
        id: 'user-b',
        email: 'b@example.com',
        role: 'RETURNER',
        profile: { fullName: 'User B', lifeSituation: 'CAREER_BREAK_RETURN', additionalSupportRequirements: '["JOBS_RETURNSHIPS"]' },
      },
    });
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({
      userId: 'user-b',
      role: 'RETURNER',
      isOnboardingCompleted: true,
      selectedNeeds: ['JOBS_RETURNSHIPS'],
      sidebarItems: buildDynamicSidebarFromNeeds(['JOBS_RETURNSHIPS']),
    });

    render(
      <AuthProvider>
        <Sidebar activeTab="dashboard" setActiveTab={vi.fn()} isOpenMobile={false} onCloseMobile={vi.fn()} />
      </AuthProvider>
    );

    expect(await screen.findByText('My Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Jobs & Returnships')).toBeInTheDocument();
    expect(screen.queryByText('Pregnancy & Maternity')).not.toBeInTheDocument();
  });
});
