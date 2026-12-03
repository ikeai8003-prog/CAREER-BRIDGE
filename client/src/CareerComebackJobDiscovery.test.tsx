import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider } from './context/AuthContext';
import { JobsPage } from './pages/JobsPage';
import { EmployerPage } from './pages/EmployerPage';
import api from './services/api';

describe('Career Comeback Job Discovery and Multi-Criteria Filtering', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const sampleJobs = [
    {
      id: 'job-java-1',
      employerId: 'emp-a',
      companyName: 'TechNova Systems',
      jobRole: 'Software Engineering',
      title: 'Java Developer',
      department: 'Backend Platform',
      description: '<p>Build resilient microservices in Java.</p>',
      requiredSkills: 'Java, Spring Boot',
      location: 'Bengaluru',
      workMode: 'REMOTE',
      employmentType: 'FULL_TIME',
      isReturnship: false,
      careerBreakFriendly: true,
      partTimeAvailable: false,
      minExperienceYears: 3,
      requiredExperience: '3-5 years',
      salaryRange: '14 - 20 LPA',
      status: 'ACTIVE',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'job-analyst-2',
      employerId: 'emp-b',
      companyName: 'CloudMatrix Labs',
      jobRole: 'Analytics',
      title: 'Cloud Data Analyst',
      department: 'Data Analytics',
      description: '<p>Data warehousing and executive dashboards.</p>',
      requiredSkills: 'SQL, Python',
      location: 'Hyderabad',
      workMode: 'HYBRID',
      employmentType: 'PART_TIME',
      isReturnship: true,
      careerBreakFriendly: true,
      partTimeAvailable: true,
      minExperienceYears: 6,
      requiredExperience: '6+ years',
      salaryRange: '22 LPA',
      status: 'ACTIVE',
      createdAt: '2026-12-01T09:00:00Z',
    },
  ];

  it('displays published non-returnship and returnship jobs across companies even when opened on returnships tab, fixes saved job matching, and filters accurately', async () => {
    const getJobsSpy = vi.spyOn(api, 'getJobs').mockResolvedValue({ jobs: sampleJobs });
    vi.spyOn(api, 'getMyApplications').mockResolvedValue({ applications: [] });
    vi.spyOn(api, 'getMySavedJobs').mockResolvedValue({
      savedJobs: [{ id: 'saved-row-99', jobId: 'job-java-1', job: sampleJobs[0] }],
    });
    vi.spyOn(api, 'getAiRecommendedJobs').mockResolvedValue({ recommendations: [] });
    const applySpy = vi.spyOn(api, 'applyToJob').mockResolvedValue({
      message: 'Application submitted successfully',
      application: { id: 'app-1', jobId: 'job-java-1', status: 'APPLIED' },
    });

    render(<JobsPage initialTab="returnships" />);

    // Both jobs loaded unconditionally in explore tab count without locking backend query to isReturnship=true
    await waitFor(() => {
      expect(getJobsSpy).toHaveBeenCalledWith({ search: undefined, limit: 100 });
    });
    expect(screen.getByText(/Explore Jobs \(2\)/i)).toBeDefined();

    // Switch to Explore Jobs and verify both companies + roles appear
    fireEvent.click(screen.getByRole('button', { name: /Explore Jobs \(2\)/i }));
    await screen.findByText('Java Developer');
    expect(screen.getByText('Cloud Data Analyst')).toBeDefined();
    expect(screen.getByText('TechNova Systems')).toBeDefined();
    expect(screen.getByText('CloudMatrix Labs')).toBeDefined();

    // Saved tab correctly recognizes jobId ('job-java-1') rather than saved record id ('saved-row-99')
    expect(screen.getByText(/Saved \(1\)/i)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Saved \(1\)/i }));
    await screen.findByText('Java Developer');
    expect(screen.queryByText('Cloud Data Analyst')).toBeNull();

    // Return to Explore Jobs and verify multi-criteria filter controls
    fireEvent.click(screen.getByRole('button', { name: /Explore Jobs/i }));
    fireEvent.change(screen.getByLabelText('Filter by work mode'), { target: { value: 'REMOTE' } });
    expect(screen.getByText('Java Developer')).toBeDefined();
    expect(screen.queryByText('Cloud Data Analyst')).toBeNull();

    // Clear filters brings back all jobs
    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));
    expect(screen.getByText('Cloud Data Analyst')).toBeDefined();

    // Experience Senior (5+ yrs) keeps Cloud Data Analyst (6 yrs) and hides 3-yr job
    fireEvent.change(screen.getByLabelText('Filter by experience level'), { target: { value: 'SENIOR' } });
    expect(screen.queryByText('Java Developer')).toBeNull();
    expect(screen.getByText('Cloud Data Analyst')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));

    // Apply Now on Java Developer submits application
    const applyButtons = screen.getAllByRole('button', { name: /Apply Now/i });
    fireEvent.click(applyButtons[0]);
    await screen.findByText(/Apply for Java Developer/i);
    fireEvent.click(screen.getByRole('button', { name: /Submit Application/i }));
    await waitFor(() => {
      expect(applySpy).toHaveBeenCalledWith('job-java-1', expect.any(String), true);
    });
  });

  it('allows recruiters to save a job as DRAFT and publish DRAFT jobs from Manage Jobs', async () => {
    localStorage.setItem('careerbridge_token', 'fake-token');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'emp-1', email: 'rec@corp.com', role: 'EMPLOYER', status: 'ACTIVE', onboardingCompleted: true },
    } as any);
    vi.spyOn(api, 'getEmployerVerificationStatus').mockResolvedValue({
      status: 'VERIFIED',
      verificationStatus: 'VERIFIED',
      isVerified: true,
    } as any);
    vi.spyOn(api, 'getEmployerMetrics').mockResolvedValue({
      metrics: { totalJobs: 1, activeJobs: 0, totalApplicants: 0, shortlistedCount: 0, interviewCount: 0, offerCount: 0 },
    } as any);
    vi.spyOn(api, 'getAuthorizedCandidates').mockResolvedValue({ candidates: [] } as any);
    vi.spyOn(api, 'getCompanyProfile').mockResolvedValue({
      company: { id: 'c1', name: 'TechNova Systems', verificationStatus: 'VERIFIED', profileApprovalStatus: 'APPROVED' },
    } as any);
    vi.spyOn(api, 'getEmployerJobConfigs').mockResolvedValue({
      companyName: 'TechNova Systems',
      hasApprovedCompany: true,
      roles: [{ id: 'r1', companyId: 'c1', configType: 'JOB_ROLE', name: 'Engineering', isActive: true }],
      titles: [{ id: 't1', companyId: 'c1', configType: 'JOB_TITLE', name: 'Java Developer', isActive: true }],
      activeRolesCount: 1,
      activeTitlesCount: 1,
    });
    vi.spyOn(api, 'getEmployerJobs').mockResolvedValue({
      jobs: [
        {
          id: 'draft-1',
          title: 'Java Developer',
          companyName: 'TechNova Systems',
          jobRole: 'Engineering',
          location: 'Remote',
          workMode: 'REMOTE',
          description: '<p>Draft role</p>',
          requiredSkills: 'Java',
          status: 'DRAFT',
        },
      ],
    });
    vi.spyOn(api, 'getJobApplicants').mockResolvedValue({ job: {}, applicants: [] });
    const statusSpy = vi.spyOn(api, 'updateEmployerJobStatus').mockResolvedValue({
      message: 'Job status updated',
      job: { id: 'draft-1', title: 'Java Developer', status: 'ACTIVE' },
    });

    render(
      <AuthProvider>
        <EmployerPage initialSection="jobs" />
      </AuthProvider>
    );

    const publishBtn = await screen.findByRole('button', { name: /Publish Job/i });
    fireEvent.click(publishBtn);
    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith('draft-1', 'ACTIVE');
    });
  });
});
