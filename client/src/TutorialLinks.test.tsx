import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { LearningPage } from './pages/LearningPage';
import { AdminLearningVideoPanel } from './components/learning/AdminLearningVideoPanel';
import { LearningVideoWorkspace } from './components/learning/LearningVideoWorkspace';
import { AuthContext } from './context/AuthContext';
import { getSafeExternalUrl, normalizeLearningResource } from './utils/urlSafety';
import api from './services/api';

describe('CareerBridge LMS Tutorial Links, Security Validation & Multi-Link Support', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('1. getSafeExternalUrl validates HTTP/HTTPS URLs and blocks unsafe javascript:/data: protocols', () => {
    expect(getSafeExternalUrl('https://www.youtube.com/watch?v=HXV3zeQKqGY&t=120s')).toBe(
      'https://www.youtube.com/watch?v=HXV3zeQKqGY&t=120s'
    );
    expect(getSafeExternalUrl('https://sqlbolt.com/lesson/select_queries_introduction')).toBe(
      'https://sqlbolt.com/lesson/select_queries_introduction'
    );
    expect(getSafeExternalUrl('https://react.dev/learn/state-a-components-memory#adding-a-state-variable')).toBe(
      'https://react.dev/learn/state-a-components-memory#adding-a-state-variable'
    );
    expect(getSafeExternalUrl('http://localhost:3000/docs')).toBe('http://localhost:3000/docs');

    expect(getSafeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(getSafeExternalUrl('JAVASCRIPT:void(0)')).toBeNull();
    expect(getSafeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(getSafeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(getSafeExternalUrl('not-a-valid-url')).toBeNull();
    expect(getSafeExternalUrl('')).toBeNull();

    const normalized = normalizeLearningResource({
      id: 10,
      title: 'SQLBolt',
      resourceUrl: 'https://sqlbolt.com',
      resourceType: 'interactive_exercise',
      isFree: true,
    });
    expect(normalized.resource_url).toBe('https://sqlbolt.com');
    expect(normalized.resourceUrl).toBe('https://sqlbolt.com');
    expect(normalized.is_free).toBe(true);
  });

  it('2. LearningPage renders valid clickable hyperlinks for YouTube, SQLBolt, and Docs from backend camelCase payloads and blocks unsafe links', async () => {
    vi.spyOn(api, 'getLearningResources').mockResolvedValue({
      resources: [
        {
          id: 1,
          title: 'YouTube SQL Course',
          skill: 'SQL',
          category: 'Data',
          platform: 'YouTube',
          description: 'Learn SQL basics',
          resourceType: 'video',
          difficulty: 'Beginner',
          resourceUrl: 'https://www.youtube.com/watch?v=HXV3zeQKqGY&t=45s',
          isFree: true,
        },
        {
          id: 2,
          title: 'SQLBolt Interactive Lessons',
          skill: 'SQL',
          category: 'Data',
          platform: 'SQLBolt',
          description: 'Interactive SQL practice',
          resourceType: 'interactive_exercise',
          difficulty: 'Beginner',
          resourceUrl: 'https://sqlbolt.com/lesson/select_queries_introduction',
          isFree: true,
        },
        {
          id: 3,
          title: 'React Official Docs',
          skill: 'React',
          category: 'Frontend',
          platform: 'React Docs',
          description: 'Official React documentation',
          resourceType: 'documentation',
          difficulty: 'Intermediate',
          resourceUrl: 'https://react.dev/learn#quick-start',
          isFree: true,
        },
        {
          id: 4,
          title: 'Unsafe Script Link',
          skill: 'Security',
          category: 'Security',
          platform: 'Unknown',
          description: 'Should be blocked safely',
          resourceType: 'tutorial',
          difficulty: 'Beginner',
          resourceUrl: 'javascript:alert(1)',
          isFree: true,
        },
      ] as any,
    });
    vi.spyOn(api, 'getMyLearningProgress').mockResolvedValue({
      progress: [],
      stats: { totalEnrolled: 0, completedCount: 0, inProgressCount: 0 },
    } as any);

    render(<LearningPage initialView="catalog" />);

    await waitFor(() => {
      expect(screen.getByText('YouTube SQL Course')).toBeInTheDocument();
      expect(screen.getByText('SQLBolt Interactive Lessons')).toBeInTheDocument();
      expect(screen.getByText('React Official Docs')).toBeInTheDocument();
    });

    const startLearningLinks = screen.getAllByRole('link', { name: /Start Learning/i });
    expect(startLearningLinks).toHaveLength(3);

    expect(startLearningLinks[0]).toHaveAttribute('href', 'https://www.youtube.com/watch?v=HXV3zeQKqGY&t=45s');
    expect(startLearningLinks[0]).toHaveAttribute('target', '_blank');
    expect(startLearningLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');

    expect(startLearningLinks[1]).toHaveAttribute('href', 'https://sqlbolt.com/lesson/select_queries_introduction');
    expect(startLearningLinks[1]).toHaveAttribute('target', '_blank');

    expect(startLearningLinks[2]).toHaveAttribute('href', 'https://react.dev/learn#quick-start');
    expect(startLearningLinks[2]).toHaveAttribute('target', '_blank');

    // Unsafe javascript: URL must NOT produce an <a> tag
    expect(screen.getByText('Tutorial link unavailable')).toBeInTheDocument();
  });

  it('3. Admin can add, edit, and remove multiple lesson tutorial links and LearningVideoWorkspace renders them as clickable external anchors', async () => {
    const initialHierarchy = {
      skills: [],
      courses: [
        {
          course: { id: 'c-sql', title: 'SQL Returnship Track', description: 'Database skills', url: 'https://sqlbolt.com' },
          modules: [
            {
              module: { id: 'm-1', title: 'Module 1: SELECT Basics', passingQuizScore: 70 },
              practiceQuestionCount: 0,
              lessons: [
                {
                  lesson: { id: 'l-1', title: 'Intro to SQL SELECT', isRequired: false },
                  video: null,
                  resourceLinks: [
                    {
                      id: 'lnk-1',
                      lessonId: 'l-1',
                      courseId: 'c-sql',
                      title: 'SQLBolt Interactive Practice',
                      url: 'https://sqlbolt.com/lesson/select_queries_introduction',
                      resourceType: 'INTERACTIVE_EXERCISE',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      youtubeQuota: { usedQuotaUnits: 0, dailyQuotaLimit: 10000, apiConfigured: true },
      storageLimits: { maxVideoMb: 500 },
    };

    vi.spyOn(api, 'getAdminLearningHierarchy').mockResolvedValue(initialHierarchy as any);
    const listLinksSpy = vi.spyOn(api, 'listAdminLessonResourceLinks').mockResolvedValue({
      resourceLinks: initialHierarchy.courses[0].modules[0].lessons[0].resourceLinks,
    });
    const addLinkSpy = vi.spyOn(api, 'addAdminLessonResourceLink').mockResolvedValue({
      resourceLink: {
        id: 'lnk-2',
        lessonId: 'l-1',
        title: 'PostgreSQL Docs',
        url: 'https://www.postgresql.org/docs/current/sql-select.html',
        resourceType: 'DOCUMENTATION',
      },
    });
    const deleteLinkSpy = vi.spyOn(api, 'deleteAdminLessonResourceLink').mockResolvedValue({ message: 'Deleted', linkId: 'lnk-1' });

    render(
      <AuthContext.Provider value={{ user: { id: 'admin-1', email: 'admin@test.com', role: 'ADMIN' } } as any}>
        <AdminLearningVideoPanel />
      </AuthContext.Provider>
    );

    await waitFor(() => expect(screen.getByText('Intro to SQL SELECT')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Manage tutorial links for Intro to SQL SELECT/i }));
    await waitFor(() => expect(listLinksSpy).toHaveBeenCalledWith('l-1'));

    // Reject javascript: protocol client-side before API call
    fireEvent.change(screen.getByPlaceholderText(/SQLBolt SELECT Queries Practice/i), { target: { value: 'Bad Link' } });
    fireEvent.change(screen.getByPlaceholderText(/https:\/\/sqlbolt\.com/i), { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: /^Add Link$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Please enter a valid http:\/\/ or https:\/\/ URL/i)).toBeInTheDocument();
    });
    expect(addLinkSpy).not.toHaveBeenCalled();

    // Submit valid Documentation link
    fireEvent.change(screen.getByPlaceholderText(/SQLBolt SELECT Queries Practice/i), { target: { value: 'PostgreSQL Docs' } });
    fireEvent.change(screen.getByDisplayValue('External Tutorial'), { target: { value: 'DOCUMENTATION' } });
    fireEvent.change(screen.getByPlaceholderText(/https:\/\/sqlbolt\.com/i), {
      target: { value: 'https://www.postgresql.org/docs/current/sql-select.html' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Add Link$/i }));

    await waitFor(() => {
      expect(addLinkSpy).toHaveBeenCalledWith('l-1', {
        title: 'PostgreSQL Docs',
        url: 'https://www.postgresql.org/docs/current/sql-select.html',
        resourceType: 'DOCUMENTATION',
      });
    });

    // Delete link
    fireEvent.click(screen.getByRole('button', { name: /Delete link SQLBolt Interactive Practice/i }));
    await waitFor(() => expect(deleteLinkSpy).toHaveBeenCalledWith('lnk-1'));

    cleanup();

    // Now test Learner workspace renders multiple links across refresh cleanly
    vi.spyOn(api, 'getLearningCurriculum').mockResolvedValue({
      skills: [],
      dashboard: { completedCoursesCount: 0, inProgressCoursesCount: 1, weeklyWatchedMinutes: 0, weeklyGoalMinutes: 120, streakDays: 0 },
      courses: [
        {
          course: { id: 'c-sql', title: 'SQL Returnship Track', description: 'Database skills', url: 'https://sqlbolt.com' },
          courseProgress: { completedRequiredLessons: 0, totalRequiredLessons: 0, progressPercent: 0 },
          modules: [
            {
              module: { id: 'm-1', title: 'Module 1: SELECT Basics' },
              moduleProgress: { completedRequiredLessons: 0, totalRequiredLessons: 0, requiredProgressPercent: 0, practiceQuestionCount: 0 },
              lessons: [
                {
                  lesson: { id: 'l-1', title: 'Intro to SQL SELECT', isRequired: false },
                  video: null,
                  resourceLinks: [
                    { id: 'lnk-1', title: 'SQLBolt Exercise', url: 'https://sqlbolt.com/lesson/select_queries_introduction', resourceType: 'INTERACTIVE_EXERCISE' },
                    { id: 'lnk-2', title: 'YouTube SQL Walk-through', url: 'https://www.youtube.com/watch?v=HXV3zeQKqGY', resourceType: 'VIDEO' },
                    { id: 'lnk-3', title: 'PostgreSQL Docs', url: 'https://www.postgresql.org/docs/current/sql-select.html', resourceType: 'DOCUMENTATION' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    } as any);

    render(<LearningVideoWorkspace />);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /SQLBolt Exercise/i })).toHaveAttribute(
        'href',
        'https://sqlbolt.com/lesson/select_queries_introduction'
      );
      expect(screen.getByRole('link', { name: /YouTube SQL Walk-through/i })).toHaveAttribute(
        'href',
        'https://www.youtube.com/watch?v=HXV3zeQKqGY'
      );
      expect(screen.getByRole('link', { name: /PostgreSQL Docs/i })).toHaveAttribute(
        'href',
        'https://www.postgresql.org/docs/current/sql-select.html'
      );
    });

    for (const lnk of screen.getAllByRole('link')) {
      expect(lnk).toHaveAttribute('target', '_blank');
      expect(lnk).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});
