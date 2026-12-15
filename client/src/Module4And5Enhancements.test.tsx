/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AuthContext } from './context/AuthContext';
import { LearningPage } from './pages/LearningPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { GovernmentSchemesPage } from './pages/GovernmentSchemesPage';
import api from './services/api';

const makeAuthContextValue = (): any => ({
  user: {
    id: 'user-mod45',
    email: 'ananya@careerbridge.test',
    role: 'RETURNER',
    status: 'ACTIVE',
    profile: {
      id: 'prof-mod45',
      userId: 'user-mod45',
      fullName: 'Ananya Rao',
      lifeSituation: 'CAREER_BREAK',
      targetRole: 'HR Manager',
      skills: 'Talent Acquisition, Communication',
      locationState: 'Maharashtra',
    },
  },
  loading: false,
  updateProfileState: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
  refreshUser: vi.fn(),
});

describe('Modules 4 & 5 UI Enhancements', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.setItem('careerbridge_token', 'jwt-test');
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('LearningPage exposes all 5 difficulty options and persists saved items to DB', async () => {
    vi.spyOn(api, 'getLearningResources').mockResolvedValue({
      resources: [
        {
          id: 11,
          title: 'Easy SQL Refresher',
          skill: 'SQL',
          category: 'Data',
          platform: 'CareerBridge',
          description: 'Quick starter lesson',
          resource_type: 'tutorial',
          difficulty: 'Easy',
          resource_url: 'https://sqlbolt.com',
          is_free: true,
        } as any,
      ],
    });
    vi.spyOn(api, 'getMyLearningProgress').mockResolvedValue({ enrollments: [] });
    vi.spyOn(api, 'getSavedLearningItems').mockResolvedValue({ savedItems: [], courseIds: [], resourceIds: [] });
    const saveSpy = vi.spyOn(api, 'saveLearningItem').mockResolvedValue({ savedItem: { itemId: '11' }, savedItems: [] });

    render(
      <AuthContext.Provider value={makeAuthContextValue()}>
        <LearningPage initialView="catalog" />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Easy SQL Refresher')).toBeInTheDocument();
    });

    const difficultyOptions = screen.getAllByRole('option').map((o) => o.textContent);
    expect(difficultyOptions).toEqual(expect.arrayContaining(['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert']));

    fireEvent.click(screen.getByRole('button', { name: /Bookmark resource/i }));
    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith('RESOURCE', '11');
    });
  });

  it('AIAssistantPage separates Learn Now vs View Roadmap and guards Mock Interview HR sharing consent', async () => {
    const onNav = vi.fn();
    vi.spyOn(api, 'getLatestCareerAiReport').mockResolvedValue({ hasReport: false, report: null } as any);
    vi.spyOn(api, 'getSkillGapAnalysis').mockResolvedValue({
      targetRole: 'HR Manager',
      roleCategory: 'Human Resources',
      matchScore: 55,
      confidenceVerdict: 'Good foundation in Talent Acquisition.',
      matchedSkills: ['Talent Acquisition'],
      missingSkills: ['HR Operations'],
      assessmentQuestions: [
        { id: 'q1', skill: 'HR Operations', question: 'Have you overseen HRIS workflows?' },
      ],
      recommendations: [
        {
          skill: 'HR Operations',
          priority: 'High',
          courseSuggestion: 'Modern HR Ops Accelerator',
          estimatedWeeks: 2,
          roadmapSteps: ['Week 1: Core HR Policies', 'Week 2: HRIS Workflows'],
        },
      ],
    });
    vi.spyOn(api, 'getGroqInterviewPrep').mockResolvedValue({
      targetRole: 'HR Manager',
      provider: 'groq-openai/gpt-oss-120b',
      questions: [{ question: 'Describe your return plan.', tip: 'Focus on impact.', focusArea: 'Gap Framing' }],
    });
    vi.spyOn(api, 'listMockInterviewSessions').mockResolvedValue({ sessions: [] });
    vi.spyOn(api, 'startMockInterviewSession').mockResolvedValue({
      completed: false,
      session: { id: 'sess-1', targetRole: 'HR Manager', status: 'IN_PROGRESS', shareWithHrConsent: false },
      currentQuestion: {
        questionNumber: 1,
        maxQuestions: 1,
        questionType: 'ROLE_BASED',
        focusArea: 'HR Ops',
        question: 'How would you streamline onboarding?',
        rationale: 'Core HR responsibility',
        coachingTip: 'Give concrete metrics',
      },
    });
    vi.spyOn(api, 'submitMockInterviewAnswer').mockResolvedValue({
      completed: true,
      session: { id: 'sess-1', targetRole: 'HR Manager', status: 'COMPLETED', shareWithHrConsent: false },
      evaluation: {
        overallScore: 81,
        weightedBreakdown: { roleKnowledge: 82, problemSolving: 80, communication: 84, gapConfidence: 78 },
        recommendationSummary: 'Solid structured HR onboarding narrative.',
      },
    });
    const consentSpy = vi.spyOn(api, 'updateMockInterviewConsent').mockResolvedValue({
      message: 'Consent granted.',
      session: { id: 'sess-1', targetRole: 'HR Manager', status: 'COMPLETED', shareWithHrConsent: true },
    });

    render(
      <AuthContext.Provider value={makeAuthContextValue()}>
        <AIAssistantPage initialTab="gaps" onNavigateTab={onNav} />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Modern HR Ops Accelerator')).toBeInTheDocument();
    });

    // View Roadmap opens inline without navigating away
    fireEvent.click(screen.getByRole('button', { name: /View Roadmap/i }));
    expect(screen.getByText(/Week 1: Core HR Policies/i)).toBeInTheDocument();
    expect(onNav).not.toHaveBeenCalled();

    // Learn Now navigates cleanly to learning tab
    fireEvent.click(screen.getByRole('button', { name: /Learn Now/i }));
    expect(onNav).toHaveBeenCalledWith('learning');

    // Switch to Gap Interview Simulator
    fireEvent.click(screen.getByRole('button', { name: /Gap Interview Simulator/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Start Adaptive Mock Interview/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start Adaptive Mock Interview/i }));
    await waitFor(() => {
      expect(screen.getByText(/How would you streamline onboarding\?/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/Type your interview answer/i), {
      target: { value: 'I automated day-one HR checklists cutting onboarding cycle time by 40%.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit & Next Question/i }));

    await waitFor(() => {
      expect(screen.getByText(/Composite Score: 81%/i)).toBeInTheDocument();
    });

    const consentCheckbox = screen.getByLabelText(/Share evaluation report with HR \/ Employers/i) as HTMLInputElement;
    expect(consentCheckbox.checked).toBe(false);
    fireEvent.click(consentCheckbox);
    await waitFor(() => {
      expect(consentSpy).toHaveBeenCalledWith('sess-1', true);
    });
  });

  it('GovernmentSchemesPage renders dynamic missing fields & authoritative statuses', async () => {
    vi.spyOn(api, 'getSchemes').mockResolvedValue({
      schemes: [
        {
          id: 'scheme-mh',
          name: 'MH Women Tech Grant',
          shortName: 'MH Women Tech Grant',
          ministry: 'MH WCD',
          category: 'RESKILLING',
          level: 'STATE',
          benefitAmount: '₹25,000 Grant',
          benefitType: 'Grant',
          breakDurationAllowed: 'Any',
          description: 'State grant',
          status: 'ACTIVE',
        },
      ],
      categories: ['RESKILLING'],
      total: 1,
    });
    vi.spyOn(api, 'checkSchemeEligibility').mockResolvedValue({
      missingFields: [{ key: 'age', label: 'Current Age (years)', type: 'number', required: true }],
      matches: [
        {
          scheme: {
            id: 'scheme-mh',
            shortName: 'MH Women Tech Grant',
            benefitAmount: '₹25,000 Grant',
          },
          eligibilityStatus: 'ADDITIONAL_INFORMATION_REQUIRED',
          matchPercent: 0,
          matchReason: 'Please provide 1 additional scheme detail(s) to evaluate eligibility.',
        },
      ],
    });

    render(
      <AuthContext.Provider value={makeAuthContextValue()}>
        <GovernmentSchemesPage />
      </AuthContext.Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Check My Eligibility/i }));
    await waitFor(() => {
      expect(screen.getByText(/Additional Information Needed/i)).toBeInTheDocument();
      expect(screen.getByText(/ADDITIONAL INFORMATION REQUIRED/i)).toBeInTheDocument();
    });
  });
});
