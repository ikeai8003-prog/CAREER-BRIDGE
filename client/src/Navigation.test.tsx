import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from './services/api';
import {
  TAB_TO_PATH,
  getTabFromLocation,
  getPathForTab,
  normalizePath,
  navigateTo,
  canRoleAccessTab,
  getDefaultTabForRole,
} from './services/router';
import { Sidebar } from './components/layout/Sidebar';
import { AuthProvider } from './context/AuthContext';

describe('Career Bridge – Centralized Sidebar Navigation & Routing Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  describe('1. URL to Tab Mapping & Normalization', () => {
    it('normalizes root path to landing tab', () => {
      expect(normalizePath('/')).toBe('/');
      window.history.pushState({}, '', '/');
      expect(getTabFromLocation()).toBe('landing');
    });

    it('maps admin subpaths to corresponding admin tabs', () => {
      window.history.pushState({}, '', '/admin/jobs');
      expect(getTabFromLocation()).toBe('admin-jobs');

      window.history.pushState({}, '', '/admin/users');
      expect(getTabFromLocation()).toBe('admin-users');

      window.history.pushState({}, '', '/admin/tickets');
      expect(getTabFromLocation()).toBe('admin-tickets');

      window.history.pushState({}, '', '/admin/healthcare');
      expect(getTabFromLocation()).toBe('admin-facilities');

      window.history.pushState({}, '', '/admin/placement-verification');
      expect(getTabFromLocation()).toBe('admin-referrals');
    });

    it('maps recruiter subpaths to corresponding recruiter tabs', () => {
      window.history.pushState({}, '', '/employer/post-job');
      expect(getTabFromLocation()).toBe('employer-post-job');

      window.history.pushState({}, '', '/employer/candidates');
      expect(getTabFromLocation()).toBe('employer-candidates');

      window.history.pushState({}, '', '/employer/jobs');
      expect(getTabFromLocation()).toBe('employer-jobs');

      window.history.pushState({}, '', '/employer/applications');
      expect(getTabFromLocation()).toBe('employer-applications');

      window.history.pushState({}, '', '/employer/interviews');
      expect(getTabFromLocation()).toBe('employer-interviews');
    });

    it('maps returning professional features to exact internal tabs', () => {
      window.history.pushState({}, '', '/passport');
      expect(getTabFromLocation()).toBe('passport');

      window.history.pushState({}, '', '/skills-assessment');
      expect(getTabFromLocation()).toBe('skills-assessment');

      window.history.pushState({}, '', '/resume-builder');
      expect(getTabFromLocation()).toBe('resume-builder');

      window.history.pushState({}, '', '/interview-prep');
      expect(getTabFromLocation()).toBe('interview-prep');

      window.history.pushState({}, '', '/applications');
      expect(getTabFromLocation()).toBe('applications');

      window.history.pushState({}, '', '/finance');
      expect(getTabFromLocation()).toBe('finance');

      window.history.pushState({}, '', '/schemes');
      expect(getTabFromLocation()).toBe('schemes');

      window.history.pushState({}, '', '/community');
      expect(getTabFromLocation()).toBe('community');

      window.history.pushState({}, '', '/tickets');
      expect(getTabFromLocation()).toBe('tickets');

      window.history.pushState({}, '', '/profile');
      expect(getTabFromLocation()).toBe('profile');
    });

    it('supports hash route prefixes for mobile and embedded views', () => {
      window.history.pushState({}, '', '/#/admin/tickets');
      expect(getTabFromLocation()).toBe('admin-tickets');

      window.history.pushState({}, '', '/#/finance');
      expect(getTabFromLocation()).toBe('finance');
    });
  });

  describe('2. Tab to URL Generation (getPathForTab)', () => {
    it('generates clean RESTful URL paths for tabs', () => {
      expect(getPathForTab('landing')).toBe('/');
      expect(getPathForTab('admin')).toBe('/admin');
      expect(getPathForTab('admin-jobs')).toBe('/admin/jobs');
      expect(getPathForTab('employer-post-job')).toBe('/employer/post-job');
      expect(getPathForTab('skills-assessment')).toBe('/skills-assessment');
      expect(getPathForTab('interview-prep')).toBe('/interview-prep');
      expect(getPathForTab('resume-builder')).toBe('/resume-builder');
      expect(getPathForTab('applications')).toBe('/applications');
      expect(getPathForTab('finance')).toBe('/finance');
      expect(getPathForTab('schemes')).toBe('/schemes');
      expect(getPathForTab('tickets')).toBe('/tickets');
    });
  });

  describe('3. Role-Based Navigation Permissions (canRoleAccessTab)', () => {
    it('allows public tabs for all users and visitors', () => {
      expect(canRoleAccessTab(undefined, 'landing')).toBe(true);
      expect(canRoleAccessTab(undefined, 'admin-login')).toBe(true);
    });

    it('blocks unauthenticated visitors from accessing internal tabs', () => {
      expect(canRoleAccessTab(undefined, 'dashboard')).toBe(false);
      expect(canRoleAccessTab(undefined, 'admin')).toBe(false);
      expect(canRoleAccessTab(undefined, 'employer')).toBe(false);
      expect(canRoleAccessTab(undefined, 'finance')).toBe(false);
    });

    it('strictly guards Admin tabs from regular returners and recruiters', () => {
      expect(canRoleAccessTab('RETURNER', 'admin')).toBe(false);
      expect(canRoleAccessTab('RETURNER', 'admin-jobs')).toBe(false);
      expect(canRoleAccessTab('RETURNER', 'admin-users')).toBe(false);
      expect(canRoleAccessTab('EMPLOYER', 'admin-jobs')).toBe(false);

      expect(canRoleAccessTab('ADMIN', 'admin')).toBe(true);
      expect(canRoleAccessTab('ADMIN', 'admin-jobs')).toBe(true);
      expect(canRoleAccessTab('ADMIN', 'admin-tickets')).toBe(true);
    });

    it('strictly guards Recruiter tabs from unauthorized returners', () => {
      expect(canRoleAccessTab('RETURNER', 'employer')).toBe(false);
      expect(canRoleAccessTab('RETURNER', 'employer-post-job')).toBe(false);
      expect(canRoleAccessTab('RETURNER', 'employer-candidates')).toBe(false);

      expect(canRoleAccessTab('EMPLOYER', 'employer')).toBe(true);
      expect(canRoleAccessTab('EMPLOYER', 'employer-post-job')).toBe(true);
    });

    it('provides correct default dashboard for each role', () => {
      expect(getDefaultTabForRole(undefined)).toBe('landing');
      expect(getDefaultTabForRole('ADMIN')).toBe('admin');
      expect(getDefaultTabForRole('EMPLOYER')).toBe('employer');
      expect(getDefaultTabForRole('RETURNER')).toBe('dashboard');
    });
  });

  describe('4. Programmatic Navigation & History Events', () => {
    it('pushes state to window.history and dispatches careerbridge:navigate', () => {
      const listener = vi.fn();
      window.addEventListener('careerbridge:navigate', listener);

      navigateTo('finance');
      expect(window.location.pathname).toBe('/finance');
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: { tab: 'finance', path: '/finance' },
        })
      );

      window.removeEventListener('careerbridge:navigate', listener);
    });
  });

  describe('5. Sidebar Interaction & Item Active States', () => {
    it('renders admin menu items and responds to clicks with proper tab', async () => {
      const mockSetActiveTab = vi.fn();
      const mockUser = {
        id: 'admin-1',
        email: 'admin@careerbridge.in',
        role: 'ADMIN' as const,
        profile: { fullName: 'Admin User', lifeSituation: 'CAREER_BREAK_RETURN' },
      };

      vi.spyOn(api, 'getMe').mockResolvedValue({ user: mockUser });
      localStorage.setItem('careerbridge_token', 'mock-admin-token');

      render(
        <AuthProvider>
          <Sidebar
            activeTab="admin-jobs"
            setActiveTab={mockSetActiveTab}
            isOpenMobile={false}
            onCloseMobile={vi.fn()}
          />
        </AuthProvider>
      );

      // Verify Job Management is rendered
      const jobItem = await screen.findByText('Job Management');
      expect(jobItem).toBeDefined();

      // Click Support Tickets
      const ticketsItem = await screen.findByText('Support Tickets');
      fireEvent.click(ticketsItem);

      expect(mockSetActiveTab).toHaveBeenCalledWith('admin-tickets');
      expect(window.location.pathname).toBe('/admin/tickets');
    });

    it('renders returner menu items and clicks navigate correctly', async () => {
      const mockSetActiveTab = vi.fn();
      const mockUser = {
        id: 'returner-1',
        email: 'priya@example.com',
        role: 'RETURNER' as const,
        profile: {
          fullName: 'Priya Sharma',
          lifeSituation: 'CAREER_BREAK_RETURN',
          readinessScore: 82,
        },
      };

      vi.spyOn(api, 'getMe').mockResolvedValue({ user: mockUser });
      localStorage.setItem('careerbridge_token', 'mock-returner-token');

      render(
        <AuthProvider>
          <Sidebar
            activeTab="dashboard"
            setActiveTab={mockSetActiveTab}
            isOpenMobile={false}
            onCloseMobile={vi.fn()}
          />
        </AuthProvider>
      );

      // Verify Career Break items
      const passportItem = await screen.findByText('Career Gap Passport™');
      expect(passportItem).toBeDefined();

      // Click Skills Assessment
      const assessmentItem = await screen.findByText('Skills Assessment');
      fireEvent.click(assessmentItem);

      expect(mockSetActiveTab).toHaveBeenCalledWith('skills-assessment');
      expect(window.location.pathname).toBe('/skills-assessment');
    });

    it('renders all 12 pregnant women sidebar items and isolates them from career break features', async () => {
      const mockSetActiveTab = vi.fn();
      const mockUser = {
        id: 'pregnant-1',
        email: 'ananya@example.com',
        role: 'RETURNER' as const,
        profile: {
          fullName: 'Ananya Sharma',
          lifeSituation: 'PREGNANT',
          pregnancyStage: 'Second Trimester',
          gestationalWeeks: 24,
        },
      };

      vi.spyOn(api, 'getMe').mockResolvedValue({ user: mockUser });
      localStorage.setItem('careerbridge_token', 'mock-pregnant-token');

      render(
        <AuthProvider>
          <Sidebar
            activeTab="dashboard"
            setActiveTab={mockSetActiveTab}
            isOpenMobile={false}
            onCloseMobile={vi.fn()}
          />
        </AuthProvider>
      );

      // Verify all 12 Pregnancy Portal sidebar items are rendered
      expect(await screen.findByText('Pregnancy Dashboard')).toBeDefined();
      expect(await screen.findByText('Journey Tracker')).toBeDefined();
      expect(await screen.findByText('Healthcare & Wellness')).toBeDefined();
      expect(await screen.findByText('Appointments')).toBeDefined();
      expect(await screen.findByText('Nutrition & Wellness')).toBeDefined();
      expect(await screen.findByText('Financial Planning')).toBeDefined();
      expect(await screen.findByText('Government Schemes')).toBeDefined();
      expect(await screen.findByText('Maternity Rights')).toBeDefined();
      expect(await screen.findByText('Mental Health Support')).toBeDefined();
      expect(await screen.findByText('Hospital Facilities')).toBeDefined();
      expect(await screen.findByText('Maternity Leave Planner')).toBeDefined();
      expect(await screen.findByText('Childcare Planning')).toBeDefined();
      expect(await screen.findByText('Postpartum Prep')).toBeDefined();

      // Ensure Career Break / Returner specific items are NOT shown
      expect(screen.queryByText('Career Gap Passport™')).toBeNull();
      expect(screen.queryByText('Resume Builder')).toBeNull();
      expect(screen.queryByText('Mock Interviews')).toBeNull();

      // Click Healthcare & Wellness and Appointments
      const healthcareItem = await screen.findByText('Healthcare & Wellness');
      fireEvent.click(healthcareItem);
      expect(mockSetActiveTab).toHaveBeenCalledWith('resources');

      const apptItem = await screen.findByText('Appointments');
      fireEvent.click(apptItem);
      expect(mockSetActiveTab).toHaveBeenCalledWith('appointments');

      // Click Mental Health Support
      const mentalHealthItem = await screen.findByText('Mental Health Support');
      fireEvent.click(mentalHealthItem);
      expect(mockSetActiveTab).toHaveBeenCalledWith('pregnancy-mental-health');

      // Click Childcare Planning
      const childcareItem = await screen.findByText('Childcare Planning');
      fireEvent.click(childcareItem);
      expect(mockSetActiveTab).toHaveBeenCalledWith('pregnancy-childcare-planning');
    });
  });
});
