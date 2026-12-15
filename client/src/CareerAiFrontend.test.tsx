import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { CareerGapPassportPage } from './pages/CareerGapPassportPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { AuthContext } from './context/AuthContext';
import { formatCareerAiError } from './services/api';

function buildSampleReportRecord(overrides: Partial<any> = {}) {
  return {
    hasReport: true,
    reportId: 'rep-101',
    resumeDocumentId: 'doc-202',
    status: 'COMPLETED',
    modelName: 'openai/gpt-oss-120b',
    schemaVersion: 'langgraph-groq-v1',
    fileType: '.png',
    usedOcr: true,
    createdAt: '2026-12-09T10:00:00Z',
    report: {
      schema_version: 'langgraph-groq-v1',
      model: 'openai/gpt-oss-120b',
      file_type: '.png',
      used_ocr: true,
      extracted_text_length: 410,
      candidate_data: {
        name: 'Priya Sharma',
        email: 'priya@example.com',
        education: ['B.Tech CSE, Pune University (2017)'],
        total_experience: '4 years',
        employment_history: [
          {
            company: 'FinEdge Systems',
            role: 'Backend Engineer',
            start_date: '2017-07',
            end_date: '2019-06',
          },
          {
            company: 'CloudPay India',
            role: 'Senior Java Developer',
            start_date: '2020-08',
            end_date: '2022-09',
          },
        ],
        skills: ['Java', 'Spring Boot', 'MySQL'],
        certifications: ['AWS Cloud Practitioner'],
        projects: ['Payment Reconciliation Engine'],
        career_break_reason: 'Childcare break',
      },
      career_gap_analysis: {
        number_of_gaps: 1,
        total_gap_months: 37,
        data_sufficient: true,
        historical_gaps: [
          {
            from: 'FinEdge Systems',
            to: 'CloudPay India',
            start_date: '2019-06',
            end_date: '2020-08',
            gap_months: 13,
            gap_years: 1.08,
          },
        ],
        current_break: {
          since_company: 'CloudPay India',
          since_date: '2022-09',
          gap_months: 24,
          gap_years: 2.0,
        },
      },
      guidance: {
        career_summary: 'Backend Java engineer returning with strong production API fundamentals.',
        identified_experience: ['4 years building FinTech Java APIs'],
        existing_skills: ['Java', 'Spring Boot', 'MySQL'],
        missing_skills: ['Docker', 'Microservices'],
        recommended_skills: [
          {
            skill: 'Docker',
            reason: 'Standard containerization skill for Spring Boot services.',
            priority: 'High',
          },
          {
            skill: 'Microservices',
            reason: 'Direct progression from monolithic REST backends.',
            priority: 'Medium',
          },
        ],
        learning_roadmap: [
          {
            phase: 'Phase 1: Modern Java & Containers',
            duration: '3 weeks',
            topics: ['Java 17', 'Dockerfiles', 'Docker Compose'],
            practical_projects: ['Containerize a Spring Boot Payment API'],
          },
        ],
        recommended_job_roles: ['Java Backend Developer', 'Platform Returnship Engineer'],
        resume_improvements: ['Quantify API throughput metrics from CloudPay India'],
        interview_preparation: ['Review Spring transaction isolation levels'],
        career_reentry_strategy: ['Highlight Docker refresher project on Career Gap Passport'],
        final_recommendation: 'Focus on backend returnships with Spring Boot + Docker labs.',
      },
      disclaimer: 'AI recommendations are guidance only.',
    },
    ...overrides,
  };
}

function renderWithAuth(ui: React.ReactElement, updateProfileState = vi.fn()) {
  const authValue: any = {
    user: {
      id: 'user-1',
      email: 'priya@example.com',
      role: 'RETURNER',
      status: 'ACTIVE',
      profile: {
        id: 'prof-1',
        userId: 'user-1',
        fullName: 'Priya Sharma',
        targetRole: 'Java Backend Developer',
        previousCompany: 'CloudPay India',
        yearsExperience: 4,
        breakDuration: '2 years',
        breakReason: 'Childcare',
        skills: 'Java, Spring Boot',
        readinessScore: 70,
      },
    },
    token: 'jwt-test-token',
    isLoading: false,
    dashboardConfig: null,
    recruiterNotice: null,
    setRecruiterNotice: vi.fn(),
    clearRecruiterNotice: vi.fn(),
    login: vi.fn(),
    verifyOtpLogin: vi.fn(),
    registerWithMobile: vi.fn(),
    adminLogin: vi.fn(),
    hospitalLogin: vi.fn(),
    register: vi.fn(),
    demoLogin: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    refreshDashboard: vi.fn(),
    updateProfileState,
  };
  return render(<AuthContext.Provider value={authValue}>{ui}</AuthContext.Provider>);
}

function jsonResponse(body: any, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    text: () => Promise.resolve(JSON.stringify(body)),
    json: () => Promise.resolve(body),
  } as Response);
}

describe('Stage 5 Frontend Career AI & Coach Integration', () => {
  beforeEach(() => {
    localStorage.setItem('careerbridge_token', 'jwt-test-token');
    localStorage.removeItem('careerbridge_resume_url');
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('formatCareerAiError handles 400, 401, 403, 413, 415, 429, 502, 503, and 504 cleanly', () => {
    expect(formatCareerAiError({ status: 400, message: 'Bad file' }).retryable).toBe(false);
    expect(formatCareerAiError({ status: 401 }).message).toMatch(/session has expired/i);
    expect(formatCareerAiError({ status: 403 }).message).toMatch(/candidate accounts/i);
    expect(formatCareerAiError({ status: 413 }).message).toMatch(/size limit/i);
    expect(formatCareerAiError({ status: 415 }).message).toMatch(/Unsupported file format/i);
    expect(formatCareerAiError({ status: 429 }).retryable).toBe(true);
    expect(formatCareerAiError({ status: 502 }).retryable).toBe(true);
    expect(formatCareerAiError({ status: 503 }).retryable).toBe(true);
    expect(formatCareerAiError({ status: 504 }).message).toMatch(/timed out/i);
  });

  it('CareerGapPassportPage supports image/PDF file picker, uploads to Spring Boot, confirms skills & deletes report safely', async () => {
    const sampleReport = buildSampleReportRecord();
    const updateProfileMock = vi.fn();
    let reportDeleted = false;

    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();

      // Guarantee React NEVER calls FastAPI port directly
      expect(url).not.toContain(':8000');
      expect(url).not.toContain('/internal/career-ai');

      if (url.endsWith('/api/passport')) {
        return jsonResponse({
          entries: [
            {
              id: 'ent-1',
              category: 'PREVIOUS_EXPERIENCE',
              title: 'Senior Java Developer',
              organization: 'CloudPay India',
              description: 'Led core settlement APIs.',
              isOngoing: false,
            },
          ],
        });
      }
      if (url.endsWith('/api/ai/career-analysis/latest')) {
        return jsonResponse(reportDeleted ? { hasReport: false, report: null } : { hasReport: false, report: null });
      }
      if (url.endsWith('/api/ai/career-analysis') && method === 'POST') {
        return jsonResponse(sampleReport);
      }
      if (url.endsWith('/api/ai/career-analysis/rep-101/apply-skills') && method === 'POST') {
        return jsonResponse({
          message: 'Applied 1 skill(s) to your profile.',
          reportId: 'rep-101',
          addedSkills: ['Docker'],
          profile: {
            skills: 'Java, Spring Boot, Docker',
            readinessScore: 80,
          },
        });
      }
      if (url.endsWith('/api/ai/career-analysis/rep-101') && method === 'DELETE') {
        reportDeleted = true;
        return jsonResponse({ message: 'Career AI report deleted.', reportId: 'rep-101' });
      }
      return jsonResponse({});
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithAuth(<CareerGapPassportPage />, updateProfileMock);

    // Existing Passport UI preserved + empty state shown initially
    await waitFor(() => {
      expect(screen.getByText(/No Saved AI Career Analysis Yet/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Pre-Break Career Foundation/i)).toBeInTheDocument();
    expect(screen.getAllByText(/CloudPay India/i).length).toBeGreaterThan(0);

    // Verify file picker supports PDF, DOCX, TXT, PNG, JPG, JPEG
    const fileInput = screen.getByTestId('ai-career-file-input') as HTMLInputElement;
    expect(fileInput.getAttribute('accept')).toBe('.pdf,.docx,.txt,.png,.jpg,.jpeg');

    const pngFile = new File(['mock-png'], 'resume_scan.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });
    expect(screen.getByText('resume_scan.png')).toBeInTheDocument();

    // Run Full AI Career Analysis
    fireEvent.click(screen.getByRole('button', { name: /Run Full AI Career Analysis/i }));

    await waitFor(() => {
      expect(screen.getByText(/Extracted Candidate Information/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/OCR Extracted/i)).toBeInTheDocument();
    expect(screen.getByText(/B.Tech CSE, Pune University \(2017\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Historical Gaps: 1/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Break: 37 months/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantify API throughput metrics from CloudPay India/i)).toBeInTheDocument();

    // Select skill 'Docker' and confirm modal before applying to profile
    fireEvent.click(screen.getByLabelText('Docker'));
    fireEvent.click(screen.getByRole('button', { name: /Apply Selected Skills \(1\)/i }));
    expect(screen.getByText(/Confirm Profile Skill Update/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm & Apply/i }));
    await waitFor(() => {
      expect(updateProfileMock).toHaveBeenCalledWith({
        skills: 'Java, Spring Boot, Docker',
        readinessScore: 80,
      });
    });
    expect(screen.getByText(/Applied 1 skill\(s\) to your profile/i)).toBeInTheDocument();

    // Delete Report with explicit confirmation
    fireEvent.click(screen.getByRole('button', { name: /Delete Report/i }));
    expect(screen.getByText(/Delete Saved Career AI Report\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));

    await waitFor(() => {
      expect(screen.getByText(/No Saved AI Career Analysis Yet/i)).toBeInTheDocument();
    });
  });

  it('CareerGapPassportPage displays clear retryable error on 504 timeout without fabricating report', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();
      if (url.endsWith('/api/passport')) return jsonResponse({ entries: [] });
      if (url.endsWith('/api/ai/career-analysis/latest')) return jsonResponse({ hasReport: false, report: null });
      if (url.endsWith('/api/ai/career-analysis') && method === 'POST') {
        return jsonResponse({ errorCode: 'AI_PROCESSING_TIMEOUT', error: 'Timed out' }, 504);
      }
      return jsonResponse({});
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithAuth(<CareerGapPassportPage />);
    await waitFor(() => {
      expect(screen.getByText(/No Saved AI Career Analysis Yet/i)).toBeInTheDocument();
    });

    const fileInput = screen.getByTestId('ai-career-file-input');
    const pdfFile = new File(['%PDF-1.4'], 'resume.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });
    fireEvent.click(screen.getByRole('button', { name: /Run Full AI Career Analysis/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/timed out/i);
    });
    expect(screen.getByRole('button', { name: /^Retry$/i })).toBeInTheDocument();
    // Must never display fabricated analysis sections
    expect(screen.queryByText(/Extracted Candidate Information/i)).not.toBeInTheDocument();
  });

  it('AIAssistantPage loads saved roadmap, comeback strategy, Groq coach, skill gaps, and interview prep', async () => {
    const sampleReport = buildSampleReportRecord();
    let failCoachOnce = true;

    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method || 'GET').toUpperCase();
      expect(url).not.toContain(':8000');

      if (url.endsWith('/api/ai/career-analysis/latest')) {
        return jsonResponse(sampleReport);
      }
      if (url.endsWith('/api/ai/coach/advice') && method === 'POST') {
        if (failCoachOnce) {
          failCoachOnce = false;
          return jsonResponse({ errorCode: 'AI_SERVICE_UNAVAILABLE', error: 'Groq temporarily unavailable' }, 503);
        }
        return jsonResponse({
          advice: 'Pair your FinTech Spring Boot delivery with a Containerized Payment API lab.',
          response: 'Pair your FinTech Spring Boot delivery with a Containerized Payment API lab.',
          provider: 'groq-openai/gpt-oss-120b',
          suggestions: ['Practice SQL indexing', 'Review system design'],
        });
      }
      if (url.endsWith('/api/ai/skill-gap') && method === 'POST') {
        return jsonResponse({
          analysis: {
            targetRole: 'Java Backend Developer',
            matchScore: 72,
            confidenceVerdict: 'Strong Core Foundation',
            matchedSkills: ['Java', 'Spring Boot'],
            missingSkills: ['Docker'],
            recommendations: [
              { skill: 'Docker', courseSuggestion: 'Containerizing Java Services', estimatedWeeks: 2 },
            ],
          },
        });
      }
      if (url.endsWith('/api/ai/coach/interview-prep') && method === 'POST') {
        return jsonResponse({
          targetRole: 'Java Backend Developer',
          provider: 'groq-openai/gpt-oss-120b',
          questions: [
            {
              question: 'Walk us through how you kept your Java skills current during your break.',
              tip: 'Mention your Dockerized Spring Boot showcase project.',
              focusArea: 'Career Break Framing',
            },
          ],
        });
      }
      return jsonResponse({});
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithAuth(<AIAssistantPage />);

    // 1. Conversational Coach: handles 503 error honestly with Retry, then succeeds cleanly
    const input = screen.getByPlaceholderText(/Ask anything about your return roadmap/i);
    fireEvent.change(input, { target: { value: 'How do I position my break?' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unavailable/i);
    });
    fireEvent.click(screen.getByRole('button', { name: /^Retry$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Containerized Payment API lab/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/groq openai\/gpt-oss-120b/i)).toBeInTheDocument();

    // 2. Roadmap & Comeback Tab displays saved roadmap, job roles, and comeback strategy
    fireEvent.click(screen.getByRole('button', { name: /Roadmap & Comeback/i }));
    await waitFor(() => {
      expect(screen.getByText(/Phase 1: Modern Java & Containers/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Platform Returnship Engineer/i)).toBeInTheDocument();
    expect(screen.getByText(/Highlight Docker refresher project on Career Gap Passport/i)).toBeInTheDocument();

    // 3. Skill Gap Analyzer Tab displays both AI recommendations and existing benchmark comparison
    fireEvent.click(screen.getByRole('button', { name: /Skill Gap Analyzer/i }));
    await waitFor(() => {
      expect(screen.getByText(/AI Resume Skill-Gap Recommendations/i)).toBeInTheDocument();
      expect(screen.getByText(/Target Role: Java Backend Developer/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Containerizing Java Services/i)).toBeInTheDocument();

    // 4. Gap Interview Simulator Tab calls /api/ai/coach/interview-prep
    fireEvent.click(screen.getByRole('button', { name: /Gap Interview Simulator/i }));
    await waitFor(() => {
      expect(screen.getByText(/Walk us through how you kept your Java skills current during your break/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Career Break Framing/i)).toBeInTheDocument();
  });
});
