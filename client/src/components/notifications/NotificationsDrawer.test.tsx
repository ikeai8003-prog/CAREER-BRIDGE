import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NotificationsDrawer } from './NotificationsDrawer';
import { AuthProvider } from '../../context/AuthContext';
import api from '../../services/api';

describe('Platform-Specific Dynamic Notifications Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const renderDrawer = (mockUser: any, mockApiRes: any, onNavigate = vi.fn()) => {
    localStorage.setItem('careerbridge_token', 'test-jwt-token');
    vi.spyOn(api, 'getMe').mockResolvedValue({ user: mockUser });
    vi.spyOn(api, 'getProfile').mockResolvedValue({ profile: mockUser.profile });
    vi.spyOn(api, 'getNotifications').mockResolvedValue(mockApiRes);
    vi.spyOn(api, 'markNotificationRead').mockResolvedValue({ success: true });
    vi.spyOn(api, 'markAllNotificationsRead').mockResolvedValue({ success: true, message: 'All read' });
    vi.spyOn(api, 'deleteNotification').mockResolvedValue({ success: true, message: 'Deleted' });
    vi.spyOn(api, 'clearAllNotifications').mockResolvedValue({ success: true, message: 'Cleared', clearedCount: 5 });

    return render(
      <AuthProvider>
        <NotificationsDrawer
          isOpen={true}
          onClose={vi.fn()}
          onNavigate={onNavigate}
        />
      </AuthProvider>
    );
  };

  it('1. Pregnant Women Portal: loads dynamic pregnancy categories and navigates on click', async () => {
    const mockUser = {
      id: 'preg-1',
      email: 'ananya.rao@example.com',
      role: 'RETURNER',
      profile: { fullName: 'Ananya Rao', lifeSituation: 'PREGNANT' },
    };

    const mockApiRes = {
      platform: 'PREGNANT',
      total: 7,
      unreadCount: 4,
      categories: [
        { id: 'Pregnancy Health', name: 'Pregnancy Health', count: 1, unreadCount: 1, targetTab: 'pregnancy-health' },
        { id: 'Appointments', name: 'Appointments', count: 1, unreadCount: 1, targetTab: 'appointments' },
        { id: 'Hospital Messages', name: 'Hospital Messages', count: 1, unreadCount: 0, targetTab: 'healthcare-visits' },
        { id: 'Medications', name: 'Medications', count: 1, unreadCount: 1, targetTab: 'pregnancy-wellness' },
        { id: 'Diet Plans', name: 'Diet Plans', count: 1, unreadCount: 0, targetTab: 'pregnancy-wellness' },
        { id: 'Medical Reports', name: 'Medical Reports', count: 1, unreadCount: 1, targetTab: 'pregnancy-health' },
        { id: 'Pregnancy Updates', name: 'Pregnancy Updates', count: 1, unreadCount: 0, targetTab: 'maternal-journey' },
      ],
      notifications: [
        {
          id: 'n-preg-1',
          category: 'Pregnancy Health',
          title: 'Weekly Maternal Health Snapshot',
          message: 'Blood pressure normal.',
          isRead: false,
          targetTab: 'pregnancy-health',
        },
        {
          id: 'n-preg-2',
          category: 'Appointments',
          title: 'Antenatal Ultrasound Confirmed',
          message: 'Tomorrow at 10:30 AM.',
          isRead: false,
          targetTab: 'appointments',
        },
      ],
    };

    const mockNavigate = vi.fn();
    renderDrawer(mockUser, mockApiRes, mockNavigate);

    expect(await screen.findByText('Pregnant Women Care')).toBeInTheDocument();
    expect(screen.getByText('Maternal Care')).toBeInTheDocument();

    // Verify all 7 platform categories are present
    expect(screen.getAllByText('Pregnancy Health').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Appointments').length).toBeGreaterThan(0);
    expect(screen.getByText('Hospital Messages')).toBeInTheDocument();
    expect(screen.getByText('Medications')).toBeInTheDocument();
    expect(screen.getByText('Diet Plans')).toBeInTheDocument();
    expect(screen.getByText('Medical Reports')).toBeInTheDocument();
    expect(screen.getByText('Pregnancy Updates')).toBeInTheDocument();

    // Click on appointment notification
    const apptCard = screen.getByText('Antenatal Ultrasound Confirmed');
    fireEvent.click(apptCard);
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('appointments');
    });
  });

  it('2. Maternity Leave Portal: renders dynamic maternity categories and filters', async () => {
    const mockUser = {
      id: 'mat-1',
      email: 'meera.patel@example.com',
      role: 'RETURNER',
      profile: { fullName: 'Meera Patel', lifeSituation: 'MATERNITY_LEAVE' },
    };

    const mockApiRes = {
      platform: 'MATERNITY_LEAVE',
      total: 7,
      unreadCount: 4,
      categories: [
        { id: 'Leave Applications', name: 'Leave Applications', count: 1, unreadCount: 1, targetTab: 'maternity-leave-planner' },
        { id: 'Leave Approval', name: 'Leave Approval', count: 1, unreadCount: 0, targetTab: 'maternity-leave-planner' },
        { id: 'HR Messages', name: 'HR Messages', count: 1, unreadCount: 1, targetTab: 'maternity-dashboard' },
        { id: 'Salary & Benefits', name: 'Salary & Benefits', count: 1, unreadCount: 1, targetTab: 'finance' },
        { id: 'Leave Balance', name: 'Leave Balance', count: 1, unreadCount: 0, targetTab: 'maternity-leave-planner' },
        { id: 'Return-to-Work', name: 'Return-to-Work', count: 1, unreadCount: 1, targetTab: 'maternity-dashboard' },
        { id: 'Company Updates', name: 'Company Updates', count: 1, unreadCount: 0, targetTab: 'community' },
      ],
      notifications: [
        {
          id: 'n-mat-1',
          category: 'Salary & Benefits',
          title: 'Full Monthly Maternity Benefit Disbursed',
          message: 'Wage credited.',
          isRead: false,
          targetTab: 'finance',
        },
      ],
    };

    renderDrawer(mockUser, mockApiRes);

    expect(await screen.findByText('Maternity Leave Space')).toBeInTheDocument();
    expect(screen.getByText('Maternity Leave')).toBeInTheDocument();
    expect(screen.getByText('Leave Applications')).toBeInTheDocument();
    expect(screen.getByText('Leave Approval')).toBeInTheDocument();
    expect(screen.getAllByText('Salary & Benefits').length).toBeGreaterThan(0);
    expect(screen.getByText('Return-to-Work')).toBeInTheDocument();

    // No pregnancy categories in maternity leave portal
    expect(screen.queryByText('Pregnancy Updates')).not.toBeInTheDocument();
  });

  it('3. Career Break Portal: displays returner career categories and does not show pregnancy alerts', async () => {
    const mockUser = {
      id: 'cb-1',
      email: 'priya.sharma@example.com',
      role: 'RETURNER',
      profile: { fullName: 'Priya Sharma', lifeSituation: 'CAREER_BREAK_RETURN', isPlaced: false },
    };

    const mockApiRes = {
      platform: 'CAREER_BREAK',
      total: 8,
      unreadCount: 5,
      categories: [
        { id: 'Job Opportunities', name: 'Job Opportunities', count: 1, unreadCount: 1, targetTab: 'jobs' },
        { id: 'Course Recommendations', name: 'Course Recommendations', count: 1, unreadCount: 1, targetTab: 'learning' },
        { id: 'Skill Development', name: 'Skill Development', count: 1, unreadCount: 0, targetTab: 'learning' },
        { id: 'Resume Updates', name: 'Resume Updates', count: 1, unreadCount: 1, targetTab: 'passport' },
        { id: 'Career Assessment', name: 'Career Assessment', count: 1, unreadCount: 0, targetTab: 'resources' },
        { id: 'Interviews', name: 'Interviews', count: 1, unreadCount: 1, targetTab: 'jobs' },
        { id: 'Recruiter Messages', name: 'Recruiter Messages', count: 1, unreadCount: 1, targetTab: 'jobs' },
        { id: 'Returnships', name: 'Returnships', count: 1, unreadCount: 0, targetTab: 'jobs' },
      ],
      notifications: [
        {
          id: 'n-cb-1',
          category: 'Job Opportunities',
          title: 'New Senior React & Node.js Returnship',
          message: '6-month returnship.',
          isRead: false,
          targetTab: 'jobs',
        },
      ],
    };

    renderDrawer(mockUser, mockApiRes);

    expect(await screen.findByText('Career Break Space')).toBeInTheDocument();
    expect(screen.getAllByText('Job Opportunities').length).toBeGreaterThan(0);
    expect(screen.getByText('Returnships')).toBeInTheDocument();
    expect(screen.getByText('Career Assessment')).toBeInTheDocument();
    expect(screen.getByText('Resume Updates')).toBeInTheDocument();

    // Verify strict isolation: No medical/pregnancy categories
    expect(screen.queryByText('Pregnancy Health')).not.toBeInTheDocument();
    expect(screen.queryByText('Medications')).not.toBeInTheDocument();
  });

  it('4. Placed Employee Portal: displays placed categories', async () => {
    const mockUser = {
      id: 'placed-1',
      email: 'placed.alum@careerbridge.org',
      role: 'RETURNER',
      profile: { fullName: 'Sunita Placed', isPlaced: true },
    };

    const mockApiRes = {
      platform: 'PLACED_EMPLOYEE',
      total: 8,
      unreadCount: 4,
      categories: [
        { id: 'Job Applications', name: 'Job Applications', count: 1, unreadCount: 0, targetTab: 'jobs' },
        { id: 'Interviews', name: 'Interviews', count: 1, unreadCount: 1, targetTab: 'jobs' },
        { id: 'Recruiter Messages', name: 'Recruiter Messages', count: 1, unreadCount: 1, targetTab: 'jobs' },
        { id: 'Referrals', name: 'Referrals', count: 1, unreadCount: 1, targetTab: 'referrals' },
        { id: 'Offer Letters', name: 'Offer Letters', count: 1, unreadCount: 0, targetTab: 'jobs' },
        { id: 'Onboarding', name: 'Onboarding', count: 1, unreadCount: 0, targetTab: 'dashboard' },
        { id: 'Training', name: 'Training', count: 1, unreadCount: 1, targetTab: 'learning' },
        { id: 'Workplace Updates', name: 'Workplace Updates', count: 1, unreadCount: 0, targetTab: 'community' },
      ],
      notifications: [
        {
          id: 'n-placed-1',
          category: 'Referrals',
          title: 'Referral Bonus Disbursed: ₹25,000 Credited',
          message: 'Bonus credited.',
          isRead: false,
          targetTab: 'referrals',
        },
      ],
    };

    renderDrawer(mockUser, mockApiRes);

    expect(await screen.findByText('Placed Employee Portal')).toBeInTheDocument();
    expect(screen.getByText('Placed Alum')).toBeInTheDocument();
    expect(screen.getAllByText('Referrals').length).toBeGreaterThan(0);
    expect(screen.getByText('Offer Letters')).toBeInTheDocument();
    expect(screen.getByText('Workplace Updates')).toBeInTheDocument();
  });

  it('5. Hospital & Admin Portals: verify administrative & clinical categories', async () => {
    const mockAdminUser = {
      id: 'admin-1',
      email: 'admin@careerbridge.org',
      role: 'ADMIN',
    };

    const mockApiRes = {
      platform: 'ADMIN',
      total: 7,
      unreadCount: 4,
      categories: [
        { id: 'User Registrations', name: 'User Registrations', count: 1, unreadCount: 1, targetTab: 'admin-users' },
        { id: 'Hospital Verification', name: 'Hospital Verification', count: 1, unreadCount: 1, targetTab: 'admin-hospitals' },
        { id: 'Employer Verification', name: 'Employer Verification', count: 1, unreadCount: 1, targetTab: 'admin-employers' },
        { id: 'Account Updates', name: 'Account Updates', count: 1, unreadCount: 0, targetTab: 'admin-users' },
        { id: 'Support Tickets', name: 'Support Tickets', count: 1, unreadCount: 1, targetTab: 'admin-tickets' },
        { id: 'Reported Issues', name: 'Reported Issues', count: 1, unreadCount: 0, targetTab: 'admin-moderation' },
        { id: 'System Alerts', name: 'System Alerts', count: 1, unreadCount: 0, targetTab: 'admin-analytics' },
      ],
      notifications: [
        {
          id: 'n-admin-1',
          category: 'Support Tickets',
          title: 'Critical Support Ticket #TK-8821',
          message: 'Creche subsidy inquiry.',
          isRead: false,
          targetTab: 'admin-tickets',
        },
      ],
    };

    renderDrawer(mockAdminUser, mockApiRes);

    expect(await screen.findByText('Administration Command')).toBeInTheDocument();
    expect(screen.getByText('Platform Admin')).toBeInTheDocument();
    expect(screen.getByText('Hospital Verification')).toBeInTheDocument();
    expect(screen.getByText('Employer Verification')).toBeInTheDocument();
    expect(screen.getAllByText('Support Tickets').length).toBeGreaterThan(0);
    expect(screen.getByText('System Alerts')).toBeInTheDocument();
  });

  it('6. Hospital Portal: requests platform=HOSPITAL notifications, marks read, and navigates on click', async () => {
    const mockHospitalUser = {
      id: 'hosp-1',
      email: 'hospital.care@careerbridge.org',
      role: 'HOSPITAL_ADMIN',
    };

    const mockApiRes = {
      platform: 'HOSPITAL',
      total: 2,
      unreadCount: 1,
      categories: [
        { id: 'appointments', name: 'Appointments', count: 1, unreadCount: 1, targetTab: 'hospital-appointments' },
        { id: 'patient-messages', name: 'Patient Messages', count: 1, unreadCount: 0, targetTab: 'hospital-communication' },
      ],
      notifications: [
        {
          id: 'nh-1',
          category: 'Appointments',
          title: 'Appointment Pending Review: Ananya Sharma',
          message: 'Antenatal Visit booked for 2026-12-15.',
          isRead: false,
          targetTab: 'hospital-appointments',
          createdAt: '2026-12-01T10:00:00Z',
        },
        {
          id: 'nh-2',
          category: 'Patient Messages',
          title: 'New Patient Message',
          message: 'Question about lab report.',
          isRead: true,
          targetTab: 'hospital-communication',
          createdAt: '2026-12-01T09:00:00Z',
        },
      ],
    };

    const mockNavigate = vi.fn();
    renderDrawer(mockHospitalUser, mockApiRes, mockNavigate);

    expect(await screen.findByText('Hospital Clinical Portal')).toBeInTheDocument();
    expect(api.getNotifications).toHaveBeenCalledWith({ platform: 'HOSPITAL' });
    expect(screen.getByText('Appointment Pending Review: Ananya Sharma')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Appointment Pending Review: Ananya Sharma'));
    await waitFor(() => {
      expect(api.markNotificationRead).toHaveBeenCalledWith('nh-1');
      expect(mockNavigate).toHaveBeenCalledWith('hospital-appointments');
    });
  });
});
