import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ModularDashboardSections } from './ModularDashboardSections';

const createHasNeed = (needs: string[]) => (target: string) => {
  const t = target.toUpperCase();
  return needs.some((n) => n === t || n.includes(t) || t.includes(n));
};

const baseProps = {
  onNavigate: vi.fn(),
  onOpenManageNeeds: vi.fn(),
  onOpenRaiseTicket: vi.fn(),
  readinessScore: 70,
  recommendedJobs: [],
  recommendedCourses: [],
  applications: [],
  scheduledInterviews: [],
  appointments: [],
  dietPlans: [],
  scanReports: [],
  schemes: [],
  schemeApplications: [],
  childcareResources: [],
  communityPosts: [],
  savedJobs: [],
  learningProgress: [],
  notifications: [],
  currentSituation: 'CAREER_BREAK_RETURN' as const,
};

describe('ModularDashboardSections – Simplified Progress-Focused Dashboard', () => {
  it('1. Displays Pregnancy & Government Schemes progress, stats, priority actions, and quick links cleanly', () => {
    const needs = ['PREGNANCY_MATERNITY', 'GOV_SCHEMES_BENEFITS'];
    render(
      <ModularDashboardSections
        {...baseProps}
        currentSituation="PREGNANT"
        activeNeedsList={needs}
        hasNeed={createHasNeed(needs)}
        maternalPatient={{ gestationalWeeks: 20, trimester: 'Second Trimester' }}
        schemes={[{ id: 's1', title: 'PMMVY' }]}
        appointments={[{ id: 'a1', status: 'CONFIRMED', appointmentDate: '2026-12-10', purpose: 'Checkup' }]}
      />
    );

    expect(screen.getByText('My Journey')).toBeInTheDocument();
    expect(screen.getByText('Pregnancy Journey')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getAllByText('Government Schemes').length).toBeGreaterThan(0);
    expect(screen.getByText('What to do next')).toBeInTheDocument();
    expect(screen.getByText('Explore Eligible Schemes')).toBeInTheDocument();
    expect(screen.queryByText('More for you')).not.toBeInTheDocument(); // each service shown once, as a journey card

    expect(screen.queryByText('Learning Progress')).not.toBeInTheDocument();
    expect(screen.queryByText('Saved Jobs')).not.toBeInTheDocument();
  });

  it('1b. Never shows a past appointment as upcoming, an adherence score, or more than four progress cards', () => {
    const needs = ['HEALTHCARE_WELLNESS', 'PREGNANCY_MATERNITY', 'GOV_SCHEMES_BENEFITS', 'SKILL_DEVELOPMENT', 'JOBS_RETURNSHIPS'];
    render(
      <ModularDashboardSections
        {...baseProps}
        activeNeedsList={needs}
        hasNeed={createHasNeed(needs)}
        appointments={[{ id: 'old', status: 'CONFIRMED', appointmentDate: '2020-01-01' }]}
        maternalPatient={{ isEnrolled: true, adherenceScore: 96, gestationalWeeks: 20 } as any}
      />
    );
    expect(screen.getByText('No active care schedule yet')).toBeInTheDocument();
    expect(screen.queryByText('View Upcoming Appointment')).not.toBeInTheDocument();
    expect(screen.queryByText(/96%/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Progress Overview').querySelectorAll('button')).toHaveLength(4);
  });

  it('2. Displays Career Guidance, Skills, and Jobs progress & stats without pregnancy modules', () => {
    const needs = ['CAREER_GUIDANCE', 'SKILL_DEVELOPMENT', 'JOBS_RETURNSHIPS'];
    render(
      <ModularDashboardSections
        {...baseProps}
        activeNeedsList={needs}
        hasNeed={createHasNeed(needs)}
        learningProgress={[{ id: 'e1', progressPercent: 60 }]}
        applications={[{ id: 'app1', status: 'APPLIED', jobTitle: 'QA Engineer' } as any]}
        savedJobs={[{ id: 'sj1' }, { id: 'sj2' }]}
      />
    );

    expect(screen.getByText('Career Comeback Readiness')).toBeInTheDocument();
    expect(screen.getByText('Learning Progress')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('1 applied • 2 saved')).toBeInTheDocument();
    expect(screen.queryByText('Pregnancy Journey')).not.toBeInTheDocument();
    expect(screen.queryByText('Childcare Options')).not.toBeInTheDocument();
  });

  it('3. Displays Childcare + Mental Health concise summaries & empty activity state cleanly', () => {
    const needs = ['CHILDCARE_SUPPORT', 'MENTAL_HEALTH'];
    render(
      <ModularDashboardSections
        {...baseProps}
        activeNeedsList={needs}
        hasNeed={createHasNeed(needs)}
        childcareResources={[{ id: 'c1', title: 'Care', category: 'CHILDCARE', description: '', providerName: 'CareHub', location: 'Bengaluru', isVerified: true }]}
      />
    );

    expect(screen.getByText('Childcare Support')).toBeInTheDocument();
    expect(screen.getByText('Mental Health Support')).toBeInTheDocument();
    expect(screen.getByText(/No recent activity yet/i)).toBeInTheDocument();
    expect(screen.queryByText('Career Comeback Readiness')).not.toBeInTheDocument();
  });

  it('4. Renders real backend recent activity items & navigates when clicked', () => {
    const onNavigate = vi.fn();
    const needs = ['CAREER_GUIDANCE'];
    render(
      <ModularDashboardSections
        {...baseProps}
        activeNeedsList={needs}
        hasNeed={createHasNeed(needs)}
        onNavigate={onNavigate}
        notifications={[
          { id: 'n1', title: 'Appointment Confirmed', category: 'Appointments', isRead: false, targetTab: 'healthcare-visits' },
        ]}
      />
    );

    const activityBtn = screen.getByText('Appointment Confirmed');
    expect(activityBtn).toBeInTheDocument();
    fireEvent.click(activityBtn);
    expect(onNavigate).toHaveBeenCalledWith('healthcare-visits');
  });

  it('5. Renders configurable empty state and opens Manage My Support Needs when no needs selected', () => {
    const onOpenManageNeeds = vi.fn();
    render(
      <ModularDashboardSections
        {...baseProps}
        activeNeedsList={[]}
        hasNeed={createHasNeed([])}
        onOpenManageNeeds={onOpenManageNeeds}
      />
    );

    const btn = screen.getByText(/Configure My Support Needs/i);
    expect(btn).toBeInTheDocument();
    fireEvent.click(btn);
    expect(onOpenManageNeeds).toHaveBeenCalledTimes(1);
  });
});
