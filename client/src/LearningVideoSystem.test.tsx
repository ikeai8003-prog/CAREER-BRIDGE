import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('hls.js', () => {
  class MockHls {
    static isSupported() { return true; }
    static Events = { MANIFEST_PARSED: 'hlsManifestParsed' };
    loadSource = vi.fn();
    attachMedia = vi.fn();
    on = vi.fn();
    destroy = vi.fn();
    currentLevel = -1;
  }
  return { default: MockHls };
});

import { ControlledHlsVideoPlayer } from './components/learning/ControlledHlsVideoPlayer';
import { AdminLearningVideoPanel, AdminLearningAnalyticsView } from './components/learning/AdminLearningVideoPanel';
import { LearningVideoWorkspace } from './components/learning/LearningVideoWorkspace';
import { AuthContext } from './context/AuthContext';
import api from './services/api';

describe('CareerBridge Video Management, Streaming & Learning Progress System', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('1. ControlledHlsVideoPlayer enforces read-only progress track, +/-10s only navigation, blocked keyboard shortcuts, resume banner, transcript jump & bookmarks', async () => {
    vi.spyOn(api, 'saveVideoProgress').mockResolvedValue({
      videoProgress: { completionPercentage: 45, completionStatus: 'IN_PROGRESS', syncVersion: 2 },
    } as any);
    vi.spyOn(api, 'createVideoBookmark').mockResolvedValue({
      bookmark: { id: 'bm-1', timestampSeconds: 40, title: 'Hook Dependency Rule' },
    } as any);

    const { container } = render(
      <ControlledHlsVideoPlayer
        videoId="vid-1"
        title="React State Mastery"
        hlsManifestUrl="/api/learning/media/videos/vid-1/hls/master.m3u8?token=abc"
        durationSeconds={100}
        availableQualities={['360p', '720p']}
        audioTracks={[{ id: 'a1', languageCode: 'en', languageLabel: 'English', streamUrl: '/audio/en' }]}
        subtitleTracks={[{ id: 's1', languageCode: 'en', languageLabel: 'English', vttUrl: '/subs/en.vtt' }]}
        initialTranscriptCues={[
          { index: 1, startSeconds: 12, endSeconds: 18, timestampLabel: '00:12', text: 'Avoid mutating state directly' },
          { index: 2, startSeconds: 45, endSeconds: 52, timestampLabel: '00:45', text: 'Use functional updates safely' },
        ]}
        initialPositionSeconds={30}
        initialCompletionPercentage={30}
        initialCompletionStatus="IN_PROGRESS"
      />
    );

    // No raw <input type="range"> seek scrubber exists (only volume range input exists)
    const videoEl = container.querySelector('video') as HTMLVideoElement;
    expect(videoEl).toBeTruthy();
    expect(videoEl.hasAttribute('controls')).toBe(false);
    expect(screen.getByTestId('readonly-progress-track').className).toContain('pointer-events-none');

    // Resume prompt shown since initialPositionSeconds = 30 > 5
    expect(screen.getByTestId('resume-prompt')).toBeInTheDocument();

    // Only -10s and +10s seek buttons exist
    expect(screen.getByTestId('skip-back-10')).toBeInTheDocument();
    expect(screen.getByTestId('skip-forward-10')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('skip-forward-10'));
    await waitFor(() => {
      expect(api.saveVideoProgress).toHaveBeenCalled();
    });

    // Keyboard ArrowRight seeking is blocked inside player container
    const playerContainer = screen.getByTestId('controlled-hls-player');
    const arrowEvt = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    playerContainer.dispatchEvent(arrowEvt);
    expect(arrowEvt.defaultPrevented).toBe(true);

    // Search transcript cues
    fireEvent.change(screen.getByPlaceholderText(/Search spoken transcript/i), { target: { value: 'functional' } });
    expect(screen.queryByText(/Avoid mutating/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Use functional updates safely/i)).toBeInTheDocument();

    // Add bookmark in Bookmarks tab
    fireEvent.click(screen.getByRole('button', { name: /Marks/i }));
    fireEvent.change(screen.getByPlaceholderText(/Bookmark @/i), { target: { value: 'Hook Dependency Rule' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/i }));
    await waitFor(() => {
      expect(api.createVideoBookmark).toHaveBeenCalled();
    });
  });

  it('2. AdminLearningVideoPanel enforces Strict Policy blocking YouTube on Required lessons and separates Strict HLS vs Optional YouTube analytics', async () => {
    vi.spyOn(api, 'getAdminLearningHierarchy').mockResolvedValue({
      skills: [{ id: 'sk-1', name: 'Frontend React' }],
      courses: [
        {
          course: { id: 'c-1', title: 'React Returnship Bootcamp', skillName: 'Frontend React', description: 'Track' },
          modules: [
            {
              module: { id: 'm-1', title: 'Module 1', passingQuizScore: 70 },
              practiceQuestionCount: 1,
              lessons: [
                {
                  lesson: { id: 'l-req', title: 'Required Core Video', isRequired: true },
                  video: {
                    id: 'v-req',
                    title: 'Core Video',
                    sourceType: 'UPLOADED',
                    processingStatus: 'FAILED',
                    processingError: 'FFmpeg not found',
                    publicationStatus: 'DRAFT',
                    audioTracks: [],
                    subtitleTracks: [],
                  },
                },
                {
                  lesson: { id: 'l-opt', title: 'Optional Workshop', isRequired: false },
                  video: null,
                },
              ],
            },
          ],
        },
      ],
      youtubeQuota: { usedQuotaUnits: 1, dailyQuotaLimit: 10000, apiConfigured: false },
      storageLimits: { maxVideoMb: 500 },
    } as any);

    vi.spyOn(api, 'getAdminLearningAnalytics').mockResolvedValue({
      summary: {
        totalUploadedVideos: 1,
        readyUploadedVideos: 1,
        failedUploadedVideos: 0,
        uploadedTotalViews: 12,
        verifiedStrictCompletions: 10,
        averageStrictCompletionRatePercent: 83.3,
        totalYoutubeOptionalVideos: 1,
        providerObservedYoutubeViews: 6,
      },
      strictHlsVideoMetrics: [
        {
          videoId: 'v-req',
          title: 'Core HLS Lecture',
          processingStatus: 'READY',
          publicationStatus: 'PUBLISHED',
          views: 12,
          uniqueLearners: 10,
          averageWatchDurationSeconds: 185,
          completionRatePercent: 83.3,
          completedLearners: 10,
          dropOffBuckets: { '0-25%': 1, '25-50%': 0, '50-75%': 1, '75-89%': 0, '90-100%': 10 },
        },
      ],
      providerObservedYoutubeMetrics: [
        {
          videoId: 'v-yt',
          title: 'Optional Industry Talk',
          publicationStatus: 'PUBLISHED',
          views: 6,
          uniqueLearners: 5,
          averageWatchDurationSeconds: 90,
        },
      ],
      courseCompletionMetrics: [],
      youtubeQuota: { usedQuotaUnits: 1, dailyQuotaLimit: 10000, apiConfigured: false },
    } as any);

    render(<AdminLearningVideoPanel />);

    await waitFor(() => {
      expect(screen.getByText('Required Core Video')).toBeInTheDocument();
    });

    // Retry button rendered for FAILED transcode
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();

    // Open Attach/Replace Video on Required Lesson and click YouTube tab -> Strict Policy enforced!
    const replaceBtns = screen.getAllByRole('button', { name: /Replace Video/i });
    fireEvent.click(replaceBtns[0]);
    fireEvent.click(screen.getByRole('button', { name: /Official YouTube API/i }));
    expect(screen.getByText(/Strict Tracking Policy Enforced/i)).toBeInTheDocument();

    // Close modal & switch to Analytics tab
    fireEvent.click(screen.getByRole('button', { name: '' }));
    fireEvent.click(screen.getByRole('button', { name: /Video Analytics/i }));
    await waitFor(() => {
      expect(screen.getByText(/Core HLS Lecture/i)).toBeInTheDocument();
      expect(screen.getByText(/Optional Industry Talk/i)).toBeInTheDocument();
    });
  });

  it('3. LearningVideoWorkspace renders 4-level dashboard metrics and gates Module Practice Quiz until 90% completion', async () => {
    vi.spyOn(api, 'getLearningCurriculum').mockResolvedValue({
      skills: [{ id: 'sk-1', name: 'Backend Java' }],
      dashboard: {
        overallProgressPercent: 50,
        completedCoursesCount: 0,
        inProgressCoursesCount: 1,
        weeklyWatchedMinutes: 35,
        weeklyGoalMinutes: 120,
        streakDays: 3,
        continueLearning: {
          courseTitle: 'Spring Boot Mastery',
          lessonId: 'l-1',
          lessonTitle: 'Lesson 1: REST APIs',
          lastPlaybackPosition: 45,
        },
      },
      courses: [
        {
          course: { id: 'c-1', title: 'Spring Boot Mastery', skillName: 'Backend Java', description: 'API skills' },
          courseProgress: { completedRequiredLessons: 0, totalRequiredLessons: 1, progressPercent: 0 },
          modules: [
            {
              module: { id: 'm-1', title: 'Module 1: Controllers' },
              moduleProgress: {
                completedRequiredLessons: 0,
                totalRequiredLessons: 1,
                requiredProgressPercent: 0,
                practiceUnlocked: false,
                practiceQuestionCount: 2,
              },
              lessons: [
                {
                  lesson: { id: 'l-1', title: 'Lesson 1: REST APIs', isRequired: true },
                  video: { id: 'v-1', sourceType: 'UPLOADED' },
                  progress: { completionPercentage: 40, completionStatus: 'IN_PROGRESS' },
                },
              ],
            },
          ],
        },
      ],
    } as any);

    vi.spyOn(api, 'getModulePractice').mockResolvedValue({
      moduleId: 'm-1',
      moduleTitle: 'Module 1: Controllers',
      practiceUnlocked: false,
      completedRequiredLessons: 0,
      totalRequiredLessons: 1,
      unlockMessage: 'Complete all required CareerBridge video lessons (>= 90% watched) in this module to unlock practice questions.',
      questions: [],
    } as any);

    render(<LearningVideoWorkspace />);

    await waitFor(() => {
      expect(screen.getByText('50%')).toBeInTheDocument();
      expect(screen.getByText(/35 \/ 120 min/i)).toBeInTheDocument();
      expect(screen.getByText(/3 Days/i)).toBeInTheDocument();
    });

    // Click locked practice quiz button -> shows lock gate message
    fireEvent.click(screen.getByTestId('module-practice-btn-m-1'));
    await waitFor(() => {
      expect(screen.getByText(/Practice Quiz Locked/i)).toBeInTheDocument();
    });
  });

  it('4. AdminLearningAnalyticsView displays separate YouTube quota and strict HLS metrics', async () => {
    vi.spyOn(api, 'getAdminLearningAnalytics').mockResolvedValue({
      summary: { totalUploadedVideos: 2, readyUploadedVideos: 2, failedUploadedVideos: 0, verifiedStrictCompletions: 8, averageStrictCompletionRatePercent: 80, totalYoutubeOptionalVideos: 1, providerObservedYoutubeViews: 4 },
      strictHlsVideoMetrics: [],
      providerObservedYoutubeMetrics: [],
      courseCompletionMetrics: [],
      youtubeQuota: { usedQuotaUnits: 25, dailyQuotaLimit: 10000, apiConfigured: true },
    } as any);

    render(<AdminLearningAnalyticsView />);
    await waitFor(() => {
      expect(screen.getByText('25 / 10000')).toBeInTheDocument();
      expect(screen.getByText('API Key Configured')).toBeInTheDocument();
    });
  });

  it('5. AdminLearningVideoPanel previews YouTube metadata (title, thumbnail, channel, duration) before confirming optional draft save', async () => {
    vi.spyOn(api, 'getAdminLearningHierarchy').mockResolvedValue({
      skills: [],
      courses: [
        {
          course: { id: 'c-1', title: 'Optional Course', description: 'Desc' },
          modules: [
            {
              module: { id: 'm-1', title: 'Module 1', passingQuizScore: 70 },
              practiceQuestionCount: 0,
              lessons: [
                { lesson: { id: 'l-opt', title: 'Optional Talk', isRequired: false }, video: null },
              ],
            },
          ],
        },
      ],
      youtubeQuota: { usedQuotaUnits: 0, dailyQuotaLimit: 10000, apiConfigured: true },
      storageLimits: { maxVideoMb: 500 },
    } as any);

    vi.spyOn(api, 'validateAdminYouTubeUrl').mockResolvedValue({
      video: {
        videoId: 'dQw4w9WgXcQ',
        externalVideoId: 'dQw4w9WgXcQ',
        title: 'Official API Talk Title',
        channelTitle: 'CareerBridge Channel',
        durationSeconds: 325,
        durationFormatted: '5:25',
        viewCount: 1200,
        thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        validationStatus: 'VERIFIED',
      },
      validation: {},
    } as any);

    const attachSpy = vi.spyOn(api, 'attachAdminYouTubeVideo').mockResolvedValue({ video: { id: 'v-yt' } } as any);

    render(<AdminLearningVideoPanel />);
    await waitFor(() => expect(screen.getByText('Optional Talk')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Attach Video/i }));
    fireEvent.click(screen.getByRole('button', { name: /Official YouTube API/i }));

    // Confirm button disabled before Validate & Preview
    const confirmBtn = screen.getByRole('button', { name: /Confirm & Save Optional YouTube Video/i });
    expect(confirmBtn).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/youtube\.com\/watch/i), {
      target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Preview/i }));

    await waitFor(() => {
      expect(screen.getByText('Official API Talk Title')).toBeInTheDocument();
      expect(screen.getByText('CareerBridge Channel')).toBeInTheDocument();
      expect(screen.getByText('5:25')).toBeInTheDocument();
    });

    expect(confirmBtn).not.toBeDisabled();
    fireEvent.click(confirmBtn);
    await waitFor(() => {
      expect(attachSpy).toHaveBeenCalled();
    });
  });

  it('6. AdminLearningVideoPanel supports individual Course and Lesson deletion with confirmation dialog and notifications', async () => {
    const hierarchySpy = vi.spyOn(api, 'getAdminLearningHierarchy').mockResolvedValue({
      skills: [],
      courses: [
        {
          course: { id: 'c-1', title: 'Course Alpha', description: 'First course' },
          modules: [
            {
              module: { id: 'm-1', title: 'Module 1', passingQuizScore: 70 },
              practiceQuestionCount: 0,
              lessons: [
                { lesson: { id: 'l-1', title: 'Lesson One', isRequired: true }, video: null },
                { lesson: { id: 'l-2', title: 'Lesson Two', isRequired: false }, video: null },
              ],
            },
          ],
        },
        {
          course: { id: 'c-2', title: 'Course Beta', description: 'Second course' },
          modules: [],
        },
      ],
      youtubeQuota: { usedQuotaUnits: 0, dailyQuotaLimit: 10000, apiConfigured: true },
      storageLimits: { maxVideoMb: 500 },
    } as any);

    const deleteLessonSpy = vi.spyOn(api, 'deleteAdminLearningLesson').mockResolvedValue({
      message: 'Lesson deleted successfully.',
      lessonId: 'l-1',
    });
    const deleteCourseSpy = vi.spyOn(api, 'deleteAdminLearningCourse').mockResolvedValue({
      message: 'Course deleted successfully.',
      courseId: 'c-1',
    });

    render(
      <AuthContext.Provider value={{ user: { id: 'admin-1', email: 'admin@test.com', role: 'ADMIN' } } as any}>
        <AdminLearningVideoPanel />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Course Alpha')).toBeInTheDocument();
      expect(screen.getByText('Lesson One')).toBeInTheDocument();
    });

    // Click Delete Lesson -> Cancel keeps lesson untouched
    fireEvent.click(screen.getByRole('button', { name: /Delete lesson Lesson One/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/Lesson One/i, { selector: 'strong' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(deleteLessonSpy).not.toHaveBeenCalled();

    // Confirm Delete Lesson -> calls API, shows notification, refreshes list
    fireEvent.click(screen.getByRole('button', { name: /Delete lesson Lesson One/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete Lesson/i }));
    await waitFor(() => {
      expect(deleteLessonSpy).toHaveBeenCalledWith('l-1');
      expect(screen.getByText(/Lesson "Lesson One" was deleted\./i)).toBeInTheDocument();
    });
    expect(hierarchySpy).toHaveBeenCalledTimes(2);

    // Confirm Delete Course -> calls API, shows notification, refreshes list
    fireEvent.click(screen.getByRole('button', { name: /Delete course Course Alpha/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/Course Alpha/i, { selector: 'strong' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete Course/i }));
    await waitFor(() => {
      expect(deleteCourseSpy).toHaveBeenCalledWith('c-1');
      expect(screen.getByText(/Course "Course Alpha" and its associated lessons were deleted\./i)).toBeInTheDocument();
    });
    expect(hierarchySpy).toHaveBeenCalledTimes(3);
  });

  it('7. AdminLearningVideoPanel hides Course and Lesson deletion controls for non-admin users', async () => {
    vi.spyOn(api, 'getAdminLearningHierarchy').mockResolvedValue({
      skills: [],
      courses: [
        {
          course: { id: 'c-1', title: 'Course Alpha', description: 'First course' },
          modules: [
            {
              module: { id: 'm-1', title: 'Module 1', passingQuizScore: 70 },
              practiceQuestionCount: 0,
              lessons: [
                { lesson: { id: 'l-1', title: 'Lesson One', isRequired: true }, video: null },
              ],
            },
          ],
        },
      ],
      youtubeQuota: { usedQuotaUnits: 0, dailyQuotaLimit: 10000, apiConfigured: true },
      storageLimits: { maxVideoMb: 500 },
    } as any);

    render(
      <AuthContext.Provider value={{ user: { id: 'u-1', email: 'learner@test.com', role: 'USER' } } as any}>
        <AdminLearningVideoPanel />
      </AuthContext.Provider>
    );

    await waitFor(() => expect(screen.getByText('Course Alpha')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Delete course Course Alpha/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete lesson Lesson One/i })).not.toBeInTheDocument();
  });
});
