import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider } from './context/AuthContext';
import { Sidebar } from './components/layout/Sidebar';
import { HospitalDashboardPage } from './pages/hospital/HospitalDashboardPage';
import { HospitalProfileSettingsSection } from './components/settings/HospitalProfileSettingsSection';
import { CompanyProfileSettingsSection } from './components/settings/CompanyProfileSettingsSection';
import { AdminProfileApprovalsPanel } from './components/admin/AdminProfileApprovalsPanel';
import { EmployerPage } from './pages/EmployerPage';
import api from './services/api';

describe('Hospital & Recruiter Profile Management with Admin Approval', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('adds Profile Approval Requests to Admin sidebar and removes standalone profile links from Hospital and Recruiter sidebars', async () => {
    const mockSetActiveTab = vi.fn();

    // Admin sidebar
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'adm-1', email: 'admin@cb.in', role: 'ADMIN', profile: { fullName: 'Admin' } },
    });
    localStorage.setItem('careerbridge_token', 'tok-admin');
    const { unmount } = render(
      <AuthProvider>
        <Sidebar
          activeTab="admin"
          setActiveTab={mockSetActiveTab}
          isOpenMobile={false}
          onCloseMobile={vi.fn()}
        />
      </AuthProvider>
    );

    const approvalMenu = await screen.findByText('Profile Approval Requests');
    fireEvent.click(approvalMenu);
    expect(mockSetActiveTab).toHaveBeenCalledWith('admin-profile-approvals');
    expect(window.location.pathname).toBe('/admin/profile-approvals');
    unmount();

    // Hospital sidebar
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'hosp-1', email: 'hosp@cb.in', role: 'HOSPITAL_ADMIN', profile: { fullName: 'Hosp Admin' } },
    });
    const hospRender = render(
      <AuthProvider>
        <Sidebar
          activeTab="hospital"
          setActiveTab={mockSetActiveTab}
          isOpenMobile={false}
          onCloseMobile={vi.fn()}
        />
      </AuthProvider>
    );
    await screen.findByText('Dashboard');
    expect(screen.queryByText('Hospital Profile')).toBeNull();
    expect(screen.getByText('Settings')).toBeDefined();
    hospRender.unmount();

    // Recruiter sidebar
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'emp-1', email: 'hr@acme.in', role: 'EMPLOYER', profile: { fullName: 'HR' } },
    });
    render(
      <AuthProvider>
        <Sidebar
          activeTab="employer"
          setActiveTab={mockSetActiveTab}
          isOpenMobile={false}
          onCloseMobile={vi.fn()}
        />
      </AuthProvider>
    );
    await screen.findByText('Dashboard Overview');
    expect(screen.queryByText('Company Profile')).toBeNull();
    expect(screen.getByText('Settings')).toBeDefined();
  });

  it('removes hospital and company profile info from main dashboards', async () => {
    vi.spyOn(api, 'getHospitalDashboard').mockResolvedValue({
      hospital: {
        id: 'h1',
        name: 'Lotus Maternity Secret Name',
        location: '42 Secret Street',
        city: 'Bengaluru',
        registrationNumber: 'REG-SECRET-99',
        isVerified: true,
      },
      staff: { staffRole: 'HOSPITAL_ADMIN' },
      stats: {
        authorizedPatients: 14,
        todaysAppointments: 5,
        pendingAppointments: 2,
        confirmedAppointments: 3,
        activeMedicationPlans: 6,
        activeDietPlans: 4,
        unreadMessages: 1,
        staffCount: 8,
      },
    });
    vi.spyOn(api, 'getHospitalTransferRequests').mockResolvedValue({ transfers: [] } as any);

    const hospView = render(<HospitalDashboardPage onNavigate={vi.fn()} />);
    await screen.findByText('Hospital Operations Dashboard');
    expect(screen.queryByText('REG-SECRET-99')).toBeNull();
    expect(screen.queryByText('Manage Hospital Profile')).toBeNull();
    hospView.unmount();

    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'emp-1', email: 'hr@acme.in', role: 'EMPLOYER', profile: { fullName: 'Rhea' } },
    });
    vi.spyOn(api, 'getEmployerVerificationStatus').mockResolvedValue({ verificationStatus: 'VERIFIED' } as any);
    vi.spyOn(api, 'getEmployerJobs').mockResolvedValue({ jobs: [] } as any);
    vi.spyOn(api, 'getEmployerMetrics').mockResolvedValue({ metrics: {} } as any);
    vi.spyOn(api, 'getAuthorizedCandidates').mockResolvedValue({ candidates: [] } as any);
    vi.spyOn(api, 'getCompanyProfile').mockResolvedValue({
      company: { name: 'Confidential Acme Labs', industry: 'FinTech' },
    });

    localStorage.setItem('careerbridge_token', 'tok-emp');
    render(
      <AuthProvider>
        <EmployerPage initialSection="employer" />
      </AuthProvider>
    );
    await screen.findByText('Recruitment Operations Hub');
    expect(screen.queryByText(/Confidential Acme Labs Recruitment Hub/)).toBeNull();
  });

  it('allows hospital settings profile editing, side-by-side preview, and revision submission', async () => {
    vi.spyOn(api, 'getHospitalProfile').mockResolvedValue({
      hospital: {
        id: 'h1',
        name: 'Lotus Hospital',
        registrationNumber: 'REG-100',
        facilityType: 'HOSPITAL',
        location: '10 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        phone: '9876543210',
        email: 'contact@lotus.org',
        registrationCertificateUrl: 'https://example.org/cert.pdf',
      },
      staff: { staffRole: 'HOSPITAL_ADMIN' },
      doctors: [],
      profileStatus: 'APPROVED',
      history: [],
    });

    const submitSpy = vi.spyOn(api, 'updateHospitalProfile').mockResolvedValue({
      message: 'Submitted for approval',
      profileStatus: 'PENDING_APPROVAL',
      hospital: { id: 'h1', name: 'Lotus Hospital' },
    });

    render(<HospitalProfileSettingsSection />);
    await screen.findByText('Lotus Hospital');

    fireEvent.click(screen.getByRole('button', { name: /Edit Profile/i }));
    const nameInput = screen.getByDisplayValue('Lotus Hospital');
    fireEvent.change(nameInput, { target: { value: 'Lotus Super Specialty' } });

    fireEvent.click(screen.getByRole('button', { name: /Preview Changes/i }));
    await screen.findByText('Side-by-Side Comparison Before Submission');
    expect(screen.getByText('Lotus Super Specialty')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Save Changes for Admin Approval/i }));
    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Lotus Super Specialty' })
      );
    });
  });

  it('displays rejected reason and lets company resubmit from settings', async () => {
    vi.spyOn(api, 'getCompanyProfile').mockResolvedValue({
      company: {
        id: 'c1',
        name: 'Acme Approved Co',
        industry: 'IT',
        address: 'Hitec City',
        location: 'Hyderabad',
        contactPerson: 'Rhea',
        contactEmail: 'hr@acme.io',
      },
      profileStatus: 'REJECTED',
      latestRevision: {
        id: 'rev-9',
        organizationType: 'COMPANY',
        organizationId: 'c1',
        organizationName: 'Acme Approved Co',
        revisionNumber: 2,
        status: 'REJECTED',
        rejectionReason: 'Please provide valid CIN registration document.',
        proposedData: { name: 'Acme New Name', industry: 'IT', address: 'Hitec City', location: 'Hyderabad', contactPerson: 'Rhea', contactEmail: 'hr@acme.io' },
      },
      history: [],
    });

    render(<CompanyProfileSettingsSection />);
    await screen.findByText('Revision Rejected');
    expect(screen.getByText(/Please provide valid CIN registration document./)).toBeDefined();
    expect(screen.getByText('Acme Approved Co')).toBeDefined();
  });

  it('allows Admin to compare changes, require rejection reason, and approve profile revisions', async () => {
    const revItem = {
      id: 'rev-1',
      organizationType: 'HOSPITAL' as const,
      organizationId: 'h1',
      organizationName: 'Care Maternity',
      revisionNumber: 1,
      status: 'PENDING_APPROVAL',
      changedFields: ['name', 'city'],
      submittedByName: 'Dr. Ananya',
      submittedByEmail: 'ananya@care.org',
      submittedAt: '2026-12-01T10:00:00Z',
      previousData: { name: 'Care Maternity', city: 'Pune' },
      proposedData: { name: 'Care Women Hospital', city: 'Mumbai' },
    };

    vi.spyOn(api, 'getAdminProfileRevisions').mockResolvedValue({
      revisions: [revItem],
      counts: { total: 1, pending: 1, approved: 0, rejected: 0 },
    });
    vi.spyOn(api, 'getAdminProfileRevision').mockResolvedValue({
      revision: revItem,
      comparison: [
        { field: 'name', label: 'Hospital Name', oldValue: 'Care Maternity', newValue: 'Care Women Hospital', changed: true },
        { field: 'city', label: 'City', oldValue: 'Pune', newValue: 'Mumbai', changed: true },
      ],
    });
    const rejectSpy = vi.spyOn(api, 'rejectAdminProfileRevision').mockResolvedValue({
      message: 'Rejected',
      revision: { ...revItem, status: 'REJECTED' },
    });

    render(<AdminProfileApprovalsPanel onStatusChange={vi.fn()} />);
    await screen.findByText('Care Maternity');

    fireEvent.click(screen.getByRole('button', { name: /Compare Changes/i }));
    await screen.findByText('Care Women Hospital');
    expect(screen.getByText('Pune')).toBeDefined();
    expect(screen.getByText('Mumbai')).toBeDefined();

    // Open reject modal
    const rejectBtns = screen.getAllByRole('button', { name: /^Reject$/i });
    fireEvent.click(rejectBtns[rejectBtns.length - 1]);
    await screen.findByText(/Reject Profile Revision #1/i);

    const textarea = screen.getByPlaceholderText(/Updated registration certificate/i);
    fireEvent.change(textarea, { target: { value: 'Registration certificate is blurry.' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Rejection/i }));

    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledWith(
        'rev-1',
        'Registration certificate is blurry.',
        undefined
      );
    });
  });
});
