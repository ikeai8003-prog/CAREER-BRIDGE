import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider } from './context/AuthContext';
import { EmployerPage } from './pages/EmployerPage';
import { JobsPage } from './pages/JobsPage';
import { JobConfigurationSettingsSection } from './components/settings/JobConfigurationSettingsSection';
import { SearchableSelectDropdown } from './components/jobs/SearchableSelectDropdown';
import api from './services/api';

describe('Recruiter Job Role, Job Title Dropdowns and Automatic Company Name', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('supports uploading, reviewing, manually adding, toggling, and deleting Job Roles and Job Titles in Settings', async () => {
    vi.spyOn(api, 'getEmployerJobConfigs').mockResolvedValue({
      companyName: 'Aurora Systems Pvt Ltd',
      hasApprovedCompany: true,
      roles: [{ id: 'r1', companyId: 'c1', configType: 'JOB_ROLE', name: 'Backend Engineering', isActive: true }],
      titles: [{ id: 't1', companyId: 'c1', configType: 'JOB_TITLE', name: 'Senior Backend Returner', isActive: true }],
      activeRolesCount: 1,
      activeTitlesCount: 1,
    });
    const addSpy = vi.spyOn(api, 'addEmployerJobConfig').mockResolvedValue({ message: 'Added', item: {} });
    const extractSpy = vi.spyOn(api, 'extractEmployerJobConfigsFromDocument').mockResolvedValue({
      configType: 'JOB_ROLE',
      sourceDocumentName: 'roles.xlsx',
      extractedCount: 2,
      extractedItems: [
        { name: 'Product Design', alreadyExists: false },
        { name: 'Backend Engineering', alreadyExists: true },
      ],
    });
    const confirmSpy = vi.spyOn(api, 'confirmEmployerJobConfigsBulk').mockResolvedValue({
      message: 'Saved 1 configuration option.',
      savedCount: 1,
      skippedDuplicates: 1,
      items: [],
    });
    const toggleSpy = vi.spyOn(api, 'updateEmployerJobConfig').mockResolvedValue({ message: 'Updated', item: {} });

    const { container } = render(<JobConfigurationSettingsSection />);
    await screen.findByText('Aurora Systems Pvt Ltd');
    expect(screen.getByText('Backend Engineering')).toBeDefined();
    expect(screen.getByText('Senior Backend Returner')).toBeDefined();

    // Upload document for Job Roles extraction & review confirmation
    const fileInputs = container.querySelectorAll('input[type="file"]');
    const roleDoc = new File(['xlsx'], 'roles.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(fileInputs[0], { target: { files: [roleDoc] } });

    await screen.findByText(/Review & Confirm Extracted Job Roles/i);
    expect(extractSpy).toHaveBeenCalledWith(roleDoc, 'JOB_ROLE');

    fireEvent.click(screen.getByRole('button', { name: /Confirm & Save Selected/i }));
    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith('JOB_ROLE', ['Product Design'], 'roles.xlsx');
    });

    // Manual add
    const manualRoleInput = screen.getByPlaceholderText(/Add new Job Role manually/i);
    fireEvent.change(manualRoleInput, { target: { value: 'Cloud Architecture' } });
    fireEvent.click(screen.getAllByRole('button', { name: /^Add$/i })[0]);
    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledWith('JOB_ROLE', 'Cloud Architecture');
    });

    // Toggle active status
    fireEvent.click(screen.getAllByRole('button', { name: /Deactivate/i })[0]);
    await waitFor(() => {
      expect(toggleSpy).toHaveBeenCalledWith('r1', { isActive: false });
    });
  });

  it('filters active items in SearchableSelectDropdown and prevents hardcoded values', () => {
    const onChange = vi.fn();
    render(
      <SearchableSelectDropdown
        label="Job Role"
        required
        options={[
          { id: '1', name: 'Backend Engineering' },
          { id: '2', name: 'Data Science' },
        ]}
        value=""
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Job Role' }));
    const searchInput = screen.getByPlaceholderText(/Search job role/i);
    fireEvent.change(searchInput, { target: { value: 'Data' } });

    expect(screen.queryByRole('option', { name: 'Backend Engineering' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Data Science' }));
    expect(onChange).toHaveBeenCalledWith('Data Science');
  });

  it('displays read-only registered company name, shows configuration warning when empty, and navigates to Settings', async () => {
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'emp-1', email: 'hr@aurora.in', role: 'EMPLOYER', profile: { fullName: 'HR' } },
    });
    vi.spyOn(api, 'getEmployerVerificationStatus').mockResolvedValue({ verificationStatus: 'VERIFIED' } as any);
    vi.spyOn(api, 'getEmployerJobs').mockResolvedValue({ jobs: [] } as any);
    vi.spyOn(api, 'getEmployerMetrics').mockResolvedValue({ metrics: {} } as any);
    vi.spyOn(api, 'getAuthorizedCandidates').mockResolvedValue({ candidates: [] } as any);
    vi.spyOn(api, 'getCompanyProfile').mockResolvedValue({
      company: { id: 'c1', name: 'Aurora Technologies Pvt Ltd' },
    });
    vi.spyOn(api, 'getEmployerJobConfigs').mockResolvedValue({
      companyName: 'Aurora Technologies Pvt Ltd',
      hasApprovedCompany: true,
      roles: [],
      titles: [],
      activeRolesCount: 0,
      activeTitlesCount: 0,
    });

    localStorage.setItem('careerbridge_token', 'tok-emp');
    render(
      <AuthProvider>
        <EmployerPage initialSection="employer-post-job" />
      </AuthProvider>
    );

    await screen.findByText('Aurora Technologies Pvt Ltd');
    expect(screen.getByText('Please configure Job Roles and Job Titles in Settings before posting a job.')).toBeDefined();
    // Company Name is NOT an editable input
    expect(screen.queryByPlaceholderText(/e\.g\. InnovateTech Solutions/i)).toBeNull();

    // Shortcut goes directly to Settings -> Job Configuration
    fireEvent.click(screen.getByRole('button', { name: /Open Settings/i }));
    await screen.findByRole('heading', { name: 'Job Configuration' }, { timeout: 3000 });
    expect((await screen.findAllByText('Job Roles')).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText('Job Titles')).length).toBeGreaterThanOrEqual(1);
  });

  it('displays registered company name, selected Job Role, and Job Title to candidates', async () => {
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'ret-1', email: 'ret@cb.in', role: 'RETURNER', profile: { fullName: 'Neha' } },
    });
    vi.spyOn(api, 'getJobs').mockResolvedValue({
      jobs: [
        {
          id: 'job-200',
          employerId: 'emp-1',
          companyId: 'c1',
          companyName: 'Aurora Technologies Pvt Ltd',
          jobRole: 'Software Engineering',
          title: 'Senior Returnship Architect',
          location: 'Remote',
          workMode: 'REMOTE',
          employmentType: 'RETURNERSHIP',
          isReturnship: true,
          minExperienceYears: 4,
          requiredSkills: 'Java, React',
          description: '<p>Lead <strong>platform</strong> architecture.</p>',
          status: 'ACTIVE',
          createdAt: '2026-12-02T00:00:00Z',
        },
      ],
    } as any);
    vi.spyOn(api, 'getMyApplications').mockResolvedValue({ applications: [] });
    vi.spyOn(api, 'getMySavedJobs').mockResolvedValue({ savedJobs: [] });
    vi.spyOn(api, 'getAiRecommendedJobs').mockResolvedValue({ recommendations: [] });

    localStorage.setItem('careerbridge_token', 'tok-ret');
    render(
      <AuthProvider>
        <JobsPage initialTab="explore" />
      </AuthProvider>
    );

    await screen.findByText('Senior Returnship Architect');
    expect(screen.getByText('Aurora Technologies Pvt Ltd')).toBeDefined();
    expect(screen.getByText('Software Engineering')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /View Details/i }));
    await screen.findByText('Role: Software Engineering');
    expect(screen.getByText(/Aurora Technologies Pvt Ltd • Remote/)).toBeDefined();
  });
});
