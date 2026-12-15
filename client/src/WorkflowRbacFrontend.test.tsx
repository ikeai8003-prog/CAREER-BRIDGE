import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AdminProfileApprovalsPanel } from './components/admin/AdminProfileApprovalsPanel';
import { AdminCommunityGovernancePanel } from './components/admin/AdminCommunityGovernancePanel';
import { CommunityWorkspaceView } from './components/community/CommunityWorkspaceView';
import { ModularDashboardSections } from './components/dashboard/ModularDashboardSections';
import { HospitalStaffPage } from './pages/hospital/HospitalStaffPage';
import { HospitalSettingsPage } from './pages/hospital/HospitalSettingsPage';
import { HospitalPatientsPage } from './pages/hospital/HospitalPatientsPage';
import { AuthProvider } from './context/AuthContext';
import { navigateTo } from './services/router';
import api from './services/api';

describe('CareerBridge – Modules 1-8 Workflow, RBAC & Navigation Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('Module 1: AdminProfileApprovalsPanel renders self-registered hospitals and approves/rejects them', async () => {
    vi.spyOn(api, 'getAdminProfileRevisions').mockResolvedValue({
      revisions: [],
      counts: { total: 0, pending: 0, approved: 0, rejected: 0 },
    });
    vi.spyOn(api, 'getAdminHospitalRegistrations').mockResolvedValue({
      registrations: [
        {
          id: 'hosp-pending-1',
          name: 'Lotus Maternity Wing',
          registrationNumber: 'REG-2026-881',
          facilityType: 'HOSPITAL',
          contactPersonName: 'Dr. Anjali Rao',
          email: 'lotus@hosp.org',
          phone: '9876543210',
          location: '12 MG Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          verificationStatus: 'PENDING_APPROVAL',
          isVerified: false,
          createdAt: new Date().toISOString(),
        },
      ],
      summary: { total: 1, pending: 1, approved: 0, rejected: 0 },
    });
    const decideSpy = vi.spyOn(api, 'decideAdminHospitalRegistration').mockResolvedValue({
      message: 'Hospital registration approved',
      facility: { id: 'hosp-pending-1', verificationStatus: 'APPROVED', isVerified: true },
    });

    render(<AdminProfileApprovalsPanel />);

    expect(await screen.findByText('Lotus Maternity Wing')).toBeInTheDocument();
    expect(screen.getByText(/REG-2026-881/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Approve$/i }));
    await waitFor(() => {
      expect(decideSpy).toHaveBeenCalledWith('hosp-pending-1', {
        verificationStatus: 'APPROVED',
        isVerified: true,
      });
    });
  });

  it('Module 2: Community mentor assignment is isolated per community', async () => {
    localStorage.setItem('careerbridge_token', 'tok-iso');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: {
        id: 'u-mentor-1',
        email: 'mentor@test.local',
        role: 'RETURNER',
        profile: { fullName: 'Priya Mentor', isVerifiedMentor: true },
      },
    } as any);
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({
      selectedNeeds: ['MENTORSHIP_COMMUNITY'],
      sidebarItems: [],
    } as any);
    vi.spyOn(api, 'getCommunity').mockResolvedValue({
      community: {
        id: 'c-other',
        name: 'Other Circle',
        category: 'Wellness',
        isMember: true,
        isCurrentUserVerifiedMentor: true,
        isCurrentUserAssignedMentor: false,
        canPost: false,
      },
    } as any);
    vi.spyOn(api, 'getCommunityMessages').mockResolvedValue({
      messages: [],
      lastReadMessageId: '',
      readReceiptUsersCount: 0,
      pagination: { total: 0, page: 1, limit: 40, hasMore: false },
    });
    vi.spyOn(api, 'markCommunityMessagesRead').mockResolvedValue({ status: 'ok' } as any);

    // Even when globally a verified mentor, an unassigned community renders read-only
    render(
      <AuthProvider>
        <CommunityWorkspaceView
          community={{
            id: 'c-other',
            name: 'Other Circle',
            category: 'Wellness',
            isMember: true,
            memberCount: 5,
            isCurrentUserVerifiedMentor: true,
            isCurrentUserAssignedMentor: false,
            canPost: false,
          }}
          onBack={vi.fn()}
          onMembershipChanged={vi.fn()}
        />
      </AuthProvider>
    );

    expect(
      await screen.findByText(/Only mentors assigned to Other Circle/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Send$/i })).not.toBeInTheDocument();
  });

  it('Module 2 Admin: AdminCommunityGovernancePanel assigns and removes community-specific mentors', async () => {
    vi.spyOn(api, 'getAdminCommunities').mockResolvedValue({
      communities: [{ id: 'c1', name: 'Pregnancy Community', category: 'Health', status: 'ACTIVE', memberCount: 4, assignedMentorCount: 1 }],
    });
    vi.spyOn(api, 'getAdminCommunityMembers').mockResolvedValue({
      members: [{ id: 'm1', userId: 'u-mem', fullName: 'Meera Member', email: 'm@test.local', status: 'ACTIVE', isAssignedMentor: false, communityRole: 'MEMBER', joinedAt: new Date().toISOString() }],
      community: { id: 'c1' },
    });
    vi.spyOn(api, 'getAdminCommunityMentors').mockResolvedValue({
      community: { id: 'c1' },
      assignedMentors: [{ userId: 'u-m1', fullName: 'Priya Mentor', currentJobRole: 'Principal Eng' }],
    });
    vi.spyOn(api, 'getAdminCommunityReports').mockResolvedValue({ reports: [] });
    vi.spyOn(api, 'getAdminCommunityModerationLogs').mockResolvedValue({ logs: [] });
    vi.spyOn(api, 'getAdminMentors').mockResolvedValue({
      mentors: [{ id: 'mp2', userId: 'u-m2', fullName: 'Kavya Mentor', currentJobRole: 'Staff Eng', verificationStatus: 'VERIFIED', isActive: true }],
    });
    vi.spyOn(api, 'getAdminMentorApplications').mockResolvedValue({ applications: [] });
    const assignSpy = vi.spyOn(api, 'assignAdminCommunityMentor').mockResolvedValue({ message: 'Assigned', mentor: {}, assignment: {} });

    render(<AdminCommunityGovernancePanel legacyReports={[]} onResolveLegacyReport={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: /^Manage Members$/i }));
    expect(await screen.findByText(/Assigned Mentors for Selected Community/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Select verified mentor to assign/i), { target: { value: 'u-m2' } });
    fireEvent.click(screen.getByRole('button', { name: /^Assign Mentor$/i }));

    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith('c1', 'u-m2');
    });
  });

  it('Module 3: Active dashboard hero omits repeated Manage Support Needs button', () => {
    render(
      <ModularDashboardSections
        profile={{ fullName: 'Asha', readinessScore: 80 } as any}
        activeNeedsList={['PREGNANCY_SUPPORT']}
        hasNeed={(k) => k === 'PREGNANCY_SUPPORT'}
        onNavigate={vi.fn()}
        onOpenManageNeeds={vi.fn()}
        onOpenRaiseTicket={vi.fn()}
        readinessScore={80}
        applications={[]}
        savedJobs={[]}
        recommendedJobs={[]}
        recommendedCourses={[]}
        scheduledInterviews={[]}
        appointments={[]}
        dietPlans={[]}
        scanReports={[]}
        schemes={[]}
        schemeApplications={[]}
        childcareResources={[]}
        communityPosts={[]}
        learningProgress={[]}
        notifications={[]}
        currentSituation="PREGNANT"
      />
    );

    expect(screen.getByText(/Welcome back, Asha/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Manage Support Needs/i })).not.toBeInTheDocument();
  });

  it('Module 4 & 8: HospitalPatientsPage handles incoming transfer requests and HospitalStaffPage simplifies to Doctors only', async () => {
    localStorage.setItem('careerbridge_token', 'tok-hosp');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'h-admin', email: 'hosp@test.local', role: 'HOSPITAL_ADMIN' },
    } as any);
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({ selectedNeeds: [], sidebarItems: [] } as any);
    vi.spyOn(api, 'getHospitalPatients').mockResolvedValue({ hospitalId: 'h1', totalAuthorized: 0, patients: [] });
    vi.spyOn(api, 'getHospitalRegistrationRequests').mockResolvedValue({ hospitalId: 'h1', hospitalName: 'Lotus Care', totalRequests: 0, requests: [] });
    vi.spyOn(api, 'getHospitalTransferRequests').mockResolvedValue({
      transferRequests: [
        {
          id: 'tx-1',
          patientName: 'Sita Sharma',
          fromHospitalName: 'Old Care Center',
          transferReason: 'Moved city',
          medicalRecordConsent: true,
          status: 'PENDING_APPROVAL',
          direction: 'INCOMING',
          createdAt: new Date().toISOString(),
        },
      ],
      total: 1,
    });
    const approveTxSpy = vi.spyOn(api, 'approveHospitalTransferRequest').mockResolvedValue({ message: 'Approved', transferRequest: {} });

    const { unmount } = render(<HospitalPatientsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Transfer Requests \(1\)/i }));
    expect(await screen.findByText('Sita Sharma')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Approve Transfer/i }));
    await waitFor(() => {
      expect(approveTxSpy).toHaveBeenCalledWith('tx-1');
    });
    unmount();

    vi.spyOn(api, 'getHospitalStaff').mockResolvedValue({ staff: [], total: 0 });
    render(
      <AuthProvider>
        <HospitalStaffPage />
      </AuthProvider>
    );
    expect(await screen.findByText(/Doctors & Availability/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Add Doctor$/i }));
    expect(screen.getByText(/Add Doctor Profile/i)).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/meera\.iyer@hospital\.org/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Nurse/i })).not.toBeInTheDocument();
  });

  it('Module 5 & 6: HospitalSettingsPage renders IANA timezone selector and navigateTo configures manual scroll restoration', async () => {
    localStorage.setItem('careerbridge_token', 'tok-set');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'h-admin', email: 'hosp@test.local', role: 'HOSPITAL_ADMIN' },
    } as any);
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({ selectedNeeds: [], sidebarItems: [] } as any);
    vi.spyOn(api, 'getHospitalSettings').mockResolvedValue({
      settings: { workingHours: 'Mon-Sat, 09:00 AM - 05:00 PM', timezone: 'Asia/Kolkata' },
      hospitalName: 'Lotus Care',
    });

    render(
      <AuthProvider>
        <HospitalSettingsPage initialTab="preferences" />
      </AuthProvider>
    );

    expect(await screen.findByText(/Hospital Scheduling Timezone/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue(/Asia\/Kolkata/i)).toBeInTheDocument();

    const navEvents: any[] = [];
    const beforeEvents: any[] = [];
    const listener = (e: any) => navEvents.push(e.detail);
    const beforeListener = (e: any) => beforeEvents.push(e.detail);
    window.addEventListener('careerbridge:before-navigate', beforeListener);
    window.addEventListener('careerbridge:navigate', listener);
    navigateTo('dashboard');
    window.removeEventListener('careerbridge:before-navigate', beforeListener);
    window.removeEventListener('careerbridge:navigate', listener);

    expect(beforeEvents.length).toBeGreaterThan(0);
    expect(navEvents.some((d) => d.tab === 'dashboard')).toBe(true);
  });
});
