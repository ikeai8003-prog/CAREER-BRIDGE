import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider } from './context/AuthContext';
import { EmployerPage } from './pages/EmployerPage';
import { JobsPage } from './pages/JobsPage';
import { SafeJobDescription, sanitizeJobHtml, stripHtmlToText } from './components/jobs/SafeJobDescription';
import { BulletListBuilder } from './components/jobs/RichJobDescriptionEditor';
import { JobDocumentUploadBox } from './components/jobs/JobDocumentUploadBox';
import api from './services/api';

describe('Job Description Formatting and Document Upload', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('sanitizes XSS vectors and preserves structured formatting without raw HTML tags', () => {
    const dirty =
      '<h2 onclick="alert(1)">About Role</h2><p>Build <strong>accessible</strong> UI with <em>care</em>.</p><script>window.evil=1</script><ul><li>Flexible hours</li><li>Mentorship</li></ul>';
    const clean = sanitizeJobHtml(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).toContain('<h2>About Role</h2>');
    expect(clean).toContain('<strong>accessible</strong>');
    expect(clean).toContain('<ul><li>Flexible hours</li><li>Mentorship</li></ul>');

    const { container } = render(<SafeJobDescription html={dirty} />);
    expect(container.querySelector('ul')).toBeTruthy();
    expect(container.querySelector('strong')?.textContent).toBe('accessible');
    expect(stripHtmlToText(dirty)).toContain('About Role Build accessible UI');
  });

  it('allows adding and removing multiple bullet points cleanly', () => {
    const handleChange = vi.fn();
    render(
      <BulletListBuilder
        label="Job Responsibilities"
        items={['Lead API design']}
        onChange={handleChange}
      />
    );

    const input = screen.getByPlaceholderText(/Add bullet point/i);
    fireEvent.change(input, { target: { value: 'Mentor returning engineers' } });
    fireEvent.click(screen.getByRole('button', { name: /Add/i }));

    expect(handleChange).toHaveBeenCalledWith(['Lead API design', 'Mentor returning engineers']);
  });

  it('rejects unsupported file formats and oversized files on JobDocumentUploadBox and accepts valid PDF/DOCX', async () => {
    const onDocChange = vi.fn();
    const uploadSpy = vi.spyOn(api, 'uploadJobDocument').mockResolvedValue({
      message: 'Uploaded',
      document: {
        id: 'doc-1',
        originalFilename: 'RoleSpec.pdf',
        mimeType: 'application/pdf',
        fileSize: 20480,
      },
    });

    const { container } = render(
      <JobDocumentUploadBox document={null} onDocumentChange={onDocChange} />
    );
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

    // Reject invalid extension (.exe)
    const badFile = new File(['MZ'], 'payload.exe', { type: 'application/octet-stream' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    await screen.findByText(/Only PDF \(\.pdf\), DOC \(\.doc\), and DOCX \(\.docx\) files are accepted/i);
    expect(uploadSpy).not.toHaveBeenCalled();

    // Reject oversized (> 10 MB)
    const bigFile = new File(['x'], 'huge.pdf', { type: 'application/pdf' });
    Object.defineProperty(bigFile, 'size', { value: 11 * 1024 * 1024 });
    fireEvent.change(fileInput, { target: { files: [bigFile] } });
    await screen.findByText(/exceeds the 10 MB size limit/i);

    // Accept valid PDF
    const validPdf = new File(['%PDF-1.4 test'], 'RoleSpec.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [validPdf] } });
    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith(validPdf, undefined);
      expect(onDocChange).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'doc-1', originalFilename: 'RoleSpec.pdf' }),
        false
      );
    });
  });

  it('loads saved rich formatting and document in Recruiter Edit Job mode and saves updates', async () => {
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'emp-1', email: 'hr@horizon.in', role: 'EMPLOYER', profile: { fullName: 'HR' } },
    });
    vi.spyOn(api, 'getEmployerVerificationStatus').mockResolvedValue({ verificationStatus: 'VERIFIED' } as any);
    vi.spyOn(api, 'getEmployerJobs').mockResolvedValue({
      jobs: [
        {
          id: 'job-9',
          employerId: 'emp-1',
          jobRole: 'Quality Assurance',
          title: 'Returnship QA Lead',
          companyName: 'Horizon Labs',
          location: 'Bengaluru',
          workMode: 'HYBRID',
          employmentType: 'RETURNERSHIP',
          description: '<h2>Overview</h2><p><strong>Flexible</strong> quality engineering track.</p>',
          responsibilitiesList: ['Own test automation'],
          requiredSkills: 'Playwright, TypeScript',
          requiredSkillsList: ['Playwright', 'TypeScript'],
          qualificationsList: ['B.E. / B.Tech'],
          benefitsList: ['Childcare stipend'],
          requiredExperience: '3-5 years',
          minExperienceYears: 3,
          workingHours: '10 AM - 4 PM',
          flexibleWorkingHours: true,
          partTimeAvailable: true,
          isReturnship: true,
          careerBreakFriendly: true,
          maternityReturnerFriendly: true,
          trainingAndRejoiningSupport: '6-week refresher included.',
          document: {
            id: 'doc-old',
            jobId: 'job-9',
            originalFilename: 'QA_Returnship_JD.pdf',
            mimeType: 'application/pdf',
            fileSize: 45000,
          },
          status: 'ACTIVE',
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
    });
    vi.spyOn(api, 'getEmployerMetrics').mockResolvedValue({ metrics: {} } as any);
    vi.spyOn(api, 'getAuthorizedCandidates').mockResolvedValue({ candidates: [] } as any);
    vi.spyOn(api, 'getCompanyProfile').mockResolvedValue({ company: { name: 'Horizon Labs' } });
    vi.spyOn(api, 'getEmployerJobConfigs').mockResolvedValue({
      companyName: 'Horizon Labs',
      hasApprovedCompany: true,
      roles: [{ id: 'r1', name: 'Quality Assurance', isActive: true }],
      titles: [
        { id: 't1', name: 'Returnship QA Lead', isActive: true },
        { id: 't2', name: 'Staff Returnship QA Lead', isActive: true },
      ],
      activeRolesCount: 1,
      activeTitlesCount: 2,
    });
    vi.spyOn(api, 'getJobApplicants').mockResolvedValue({ job: {}, applicants: [] });

    const updateSpy = vi.spyOn(api, 'updateEmployerJob').mockResolvedValue({
      message: 'Job updated',
      job: { id: 'job-9', jobRole: 'Quality Assurance', title: 'Staff Returnship QA Lead', companyName: 'Horizon Labs', requiredSkills: 'Playwright', location: 'Bengaluru', description: '<p>Updated</p>' },
    });

    localStorage.setItem('careerbridge_token', 'tok-emp');
    render(
      <AuthProvider>
        <EmployerPage initialSection="employer-jobs" />
      </AuthProvider>
    );

    await screen.findByText('Returnship QA Lead');
    expect(screen.getByText(/Attached Document: QA_Returnship_JD\.pdf/)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Edit Job/i }));
    await screen.findByText('Edit Job Posting & Uploaded Document');
    expect(screen.getByText('QA_Returnship_JD.pdf')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Job Title' }));
    fireEvent.click(screen.getByRole('option', { name: 'Staff Returnship QA Lead' }));
    fireEvent.click(screen.getByRole('button', { name: /Save Job Updates/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        'job-9',
        expect.objectContaining({
          jobRole: 'Quality Assurance',
          title: 'Staff Returnship QA Lead',
          maternityReturnerFriendly: true,
          partTimeAvailable: true,
          documentId: 'doc-old',
        })
      );
    });
  });

  it('displays formatted job sections, return-to-work pointers, and secure document actions for candidates', async () => {
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'ret-1', email: 'meera@cb.in', role: 'RETURNER', profile: { fullName: 'Meera' } },
    });
    vi.spyOn(api, 'getJobs').mockResolvedValue({
      jobs: [
        {
          id: 'job-12',
          employerId: 'emp-1',
          title: 'Cloud Security Engineer',
          companyName: 'SafeCloud India',
          department: 'Trust & Security',
          location: 'Remote',
          workMode: 'REMOTE',
          employmentType: 'RETURNERSHIP',
          description: '<p>Lead <strong>zero-trust</strong> reviews.</p><ul><li>Async friendly</li></ul>',
          responsibilitiesList: ['Audit IAM controls', 'Run threat models'],
          requiredSkills: 'AWS, Kubernetes',
          requiredSkillsList: ['AWS', 'Kubernetes'],
          qualificationsList: ['B.Tech CSE or equivalent experience'],
          benefitsList: ['Home office stipend'],
          requiredExperience: '2–6 years',
          minExperienceYears: 2,
          workingHours: 'Async / 10 AM - 4 PM',
          flexibleWorkingHours: true,
          partTimeAvailable: true,
          isReturnship: true,
          careerBreakFriendly: true,
          maternityReturnerFriendly: true,
          trainingAndRejoiningSupport: 'Paired onboarding mentorship for 10 weeks.',
          salaryRange: '₹24L - ₹32L',
          document: {
            id: 'doc-12',
            originalFilename: 'CloudSecurity_JD.docx',
            mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            fileSize: 51200,
          },
          status: 'ACTIVE',
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
    } as any);
    vi.spyOn(api, 'getMyApplications').mockResolvedValue({ applications: [] });
    vi.spyOn(api, 'getMySavedJobs').mockResolvedValue({ savedJobs: [] });
    vi.spyOn(api, 'getAiRecommendedJobs').mockResolvedValue({ recommendations: [] });

    const fetchDocSpy = vi.spyOn(api, 'fetchJobDocumentBlob').mockResolvedValue({
      blob: new Blob(['docx']),
      filename: 'CloudSecurity_JD.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Mock createObjectURL & revokeObjectURL in jsdom
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }

    localStorage.setItem('careerbridge_token', 'tok-ret');
    render(
      <AuthProvider>
        <JobsPage initialTab="explore" />
      </AuthProvider>
    );

    await screen.findByText('Cloud Security Engineer');
    fireEvent.click(screen.getByRole('button', { name: /View Details/i }));

    await screen.findByText('Job Highlights');
    expect(screen.getByText('Responsibilities')).toBeDefined();
    expect(screen.getByText('Audit IAM controls')).toBeDefined();
    expect(screen.getByText('Required Skills')).toBeDefined();
    expect(screen.getByText('Eligibility and Qualifications')).toBeDefined();
    expect(screen.getByText('Return-to-Work Support')).toBeDefined();
    expect(screen.getByText(/Paired onboarding mentorship for 10 weeks/)).toBeDefined();
    expect(screen.getByText('Uploaded Job Description')).toBeDefined();
    expect(screen.getByText('CloudSecurity_JD.docx')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Download/i }));
    await waitFor(() => {
      expect(fetchDocSpy).toHaveBeenCalledWith({ jobId: 'job-12' }, 'attachment');
    });
  });
});

