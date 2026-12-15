import React, { useEffect, useState } from 'react';
import {
  PlayCircle,
  CheckCircle2,
  Lock,
  Unlock,
  Flame,
  Target,
  Award,
  Youtube,
  ShieldCheck,
  ChevronRight,
  X,
  AlertCircle,
  ExternalLink,
  Link2,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  FileCheck,
  ClipboardCheck,
} from 'lucide-react';
import { api } from '../../services/api';
import { collectLessonResourceLinks, getSafeExternalUrl } from '../../utils/urlSafety';
import { ControlledHlsVideoPlayer, formatTimeLabel } from './ControlledHlsVideoPlayer';
import { YouTubeOptionalPlayer } from './YouTubeOptionalPlayer';

export const LearningVideoWorkspace: React.FC = () => {
  const [skills, setSkills] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [dashboard, setDashboard] = useState<any>(null);
  const [selectedSkillId, setSelectedSkillId] = useState<string>('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('ALL');
  const [workspaceFilter, setWorkspaceFilter] = useState<'ALL' | 'IN_PROGRESS' | 'SAVED' | 'COMPLETED' | 'PENDING_ASSIGNMENTS'>('ALL');
  const [selectedCourseTree, setSelectedCourseTree] = useState<any>(null);
  const [activePlayback, setActivePlayback] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [savingCourseId, setSavingCourseId] = useState<string | null>(null);
  const [completingLessonId, setCompletingLessonId] = useState<string | null>(null);

  // Post-Module Practice Quiz / Assignment State
  const [practiceModalData, setPracticeModalData] = useState<any | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [assignmentText, setAssignmentText] = useState<string>('');
  const [practiceResult, setPracticeResult] = useState<any | null>(null);
  const [practiceError, setPracticeError] = useState<string | null>(null);
  const [submittingAssignment, setSubmittingAssignment] = useState(false);

  const loadCurriculum = async (skillFilter = selectedSkillId, difficultyFilter = selectedDifficulty) => {
    setLoading(true);
    try {
      const data = await api.getLearningCurriculum(
        skillFilter || undefined,
        undefined,
        difficultyFilter !== 'ALL' ? difficultyFilter : undefined
      );
      setSkills(data.skills || []);
      setCourses(data.courses || []);
      setDashboard(data.dashboard || null);
      if (selectedCourseTree?.course?.id) {
        const refreshed = await api.getLearningCourseTree(selectedCourseTree.course.id);
        setSelectedCourseTree(refreshed.courseTree);
      } else if ((data.courses || []).length > 0 && !selectedCourseTree) {
        setSelectedCourseTree(data.courses[0]);
      }
    } catch {
      // keep silent if unauthenticated
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCurriculum();
  }, []);

  const handleOpenLesson = async (lessonId: string) => {
    setPlaybackError(null);
    try {
      const res = await api.getLessonPlayback(lessonId);
      setActivePlayback(res.playback);
    } catch (err: any) {
      setPlaybackError(err?.message || 'Unable to load lesson video.');
    }
  };

  const handleOpenPractice = async (moduleId: string, modObj?: any) => {
    setPracticeError(null);
    setPracticeResult(null);
    setSelectedAnswers({});
    setAssignmentText('');
    try {
      const data = await api.getModulePractice(moduleId);
      setPracticeModalData({ ...data, moduleMeta: modObj || null });
    } catch (err: any) {
      setPracticeError(err?.message || 'Unable to load practice questions.');
    }
  };

  const handleSubmitPractice = async () => {
    if (!practiceModalData?.moduleId) return;
    setSubmittingAssignment(true);
    setPracticeError(null);
    const hasQuestions = (practiceModalData.questions || []).length > 0;
    const indices = (practiceModalData.questions || []).map((_: any, idx: number) =>
      selectedAnswers[idx] !== undefined ? selectedAnswers[idx] : -1
    );
    try {
      const res = await api.submitModuleAssignment(practiceModalData.moduleId, {
        selectedOptionIndices: hasQuestions ? indices : undefined,
        submissionText: assignmentText.trim() || undefined,
      });
      setPracticeResult(res);
      if (res.passportGenerated) {
        setActionNotice('Assignment passed! Verified Career Gap Passport entry generated automatically.');
      }
      await loadCurriculum();
    } catch (err: any) {
      setPracticeError(err?.message || 'Submission failed.');
    } finally {
      setSubmittingAssignment(false);
    }
  };

  const handleToggleSaveCourse = async (courseId: string, isSaved: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavingCourseId(courseId);
    try {
      if (isSaved) {
        await api.removeSavedLearningItem('COURSE', courseId);
        setActionNotice('Removed course from Saved Learning.');
      } else {
        await api.saveLearningItem('COURSE', courseId);
        setActionNotice('Course saved to your DB-backed Saved Learning list.');
      }
      await loadCurriculum();
    } catch (err: any) {
      setPlaybackError(err?.message || 'Unable to update saved course.');
    } finally {
      setSavingCourseId(null);
    }
  };

  const handleMarkNonVideoLessonComplete = async (lesson: any) => {
    setCompletingLessonId(lesson.id);
    setPlaybackError(null);
    try {
      const type =
        lesson.lessonType === 'ARTICLE'
          ? 'ARTICLE_READ'
          : lesson.lessonType === 'EXTERNAL_LINK'
          ? 'EXTERNAL_COMPLETED'
          : 'DOCUMENT_READ';
      await api.markLessonCompleted(lesson.id, type);
      setActionNotice(`Lesson "${lesson.title}" marked as completed.`);
      await loadCurriculum();
    } catch (err: any) {
      setPlaybackError(err?.message || 'Could not record lesson completion.');
    } finally {
      setCompletingLessonId(null);
    }
  };

  const savedCourseIds = new Set<string>(
    (dashboard?.savedItems || [])
      .filter((s: any) => s.itemType === 'COURSE')
      .map((s: any) => String(s.itemId))
  );
  const pendingAssignments: any[] = dashboard?.pendingAssignments || [];
  const filteredCourses = courses.filter((entry) => {
    const c = entry.course;
    const cp = entry.courseProgress || {};
    if (workspaceFilter === 'SAVED') return savedCourseIds.has(String(c.id));
    if (workspaceFilter === 'COMPLETED') return cp.status === 'COMPLETED' || Number(cp.progressPercent || 0) >= 100;
    if (workspaceFilter === 'IN_PROGRESS') return Number(cp.progressPercent || 0) > 0 && cp.status !== 'COMPLETED';
    if (workspaceFilter === 'PENDING_ASSIGNMENTS') {
      return (entry.modules || []).some((m: any) => m.module?.assignmentRequired && !m.moduleProgress?.assignmentPassed);
    }
    return true;
  });

  const continueItem = dashboard?.continueLearning;

  return (
    <div className="space-y-6" data-testid="learner-video-workspace">
      {/* Level 4 Learning Dashboard Strip */}
      {dashboard && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-3xl bg-white border border-[#E9E4E5] shadow-card">
            <div className="text-[11px] font-bold uppercase text-[#525666] flex items-center justify-between">
              <span>Overall Course Progress</span>
              <Award className="w-4 h-4 text-[#A84F70]" />
            </div>
            <div className="text-2xl font-bold text-[#243B5A] mt-1">{dashboard.overallProgressPercent ?? 0}%</div>
            <div className="w-full h-2 rounded-full bg-slate-100 mt-2 overflow-hidden">
              <div className="h-full bg-[#243B5A]" style={{ width: `${dashboard.overallProgressPercent ?? 0}%` }} />
            </div>
            <div className="text-[11px] text-[#525666] mt-1">
              {dashboard.completedCoursesCount ?? 0} completed • {dashboard.inProgressCoursesCount ?? 0} in progress
            </div>
          </div>

          <div className="p-4 rounded-3xl bg-white border border-[#E9E4E5] shadow-card">
            <div className="text-[11px] font-bold uppercase text-[#525666] flex items-center justify-between">
              <span>Weekly Goal & Activity</span>
              <Target className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="text-2xl font-bold text-[#243B5A] mt-1">
              {dashboard.weeklyWatchedMinutes ?? 0} / {dashboard.weeklyGoalMinutes ?? 120} min
            </div>
            <div className="text-[11px] text-[#525666] mt-1">
              Tracked separately from required course completion%
            </div>
          </div>

          <div className="p-4 rounded-3xl bg-white border border-[#E9E4E5] shadow-card">
            <div className="text-[11px] font-bold uppercase text-[#525666] flex items-center justify-between">
              <span>Learning Streak</span>
              <Flame className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold text-[#243B5A] mt-1">{dashboard.streakDays ?? 0} Days</div>
            <div className="text-[11px] text-[#525666] mt-1">Verified daily study consistency</div>
          </div>

          <div className="p-4 rounded-3xl bg-[#243B5A] text-white shadow-card flex flex-col justify-between">
            <div className="text-[11px] font-bold uppercase text-white/75">Continue Learning</div>
            {continueItem ? (
              <>
                <div className="text-sm font-bold line-clamp-1 mt-1">{continueItem.lessonTitle}</div>
                <div className="text-[11px] text-white/80">
                  {continueItem.courseTitle} • {formatTimeLabel(continueItem.lastPlaybackPosition || 0)}
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenLesson(continueItem.lessonId)}
                  className="mt-2 px-3 py-1.5 rounded-xl bg-[#A84F70] hover:bg-[#8E3F5D] text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                >
                  <PlayCircle className="w-3.5 h-3.5" /> Resume Lesson
                </button>
              </>
            ) : (
              <div className="text-xs text-white/80 mt-2">Select any structured video course below to begin.</div>
            )}
          </div>
        </div>
      )}

      {/* Skill, Difficulty & Lifecycle Filters */}
      <div className="space-y-3">
        {skills.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedSkillId('');
                loadCurriculum('', selectedDifficulty);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                selectedSkillId === ''
                  ? 'bg-[#243B5A] text-white border-[#243B5A]'
                  : 'bg-white text-[#243B5A] border-[#E9E4E5]'
              }`}
            >
              All Skills
            </button>
            {skills.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSelectedSkillId(s.id);
                  loadCurriculum(s.id, selectedDifficulty);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                  selectedSkillId === s.id
                    ? 'bg-[#243B5A] text-white border-[#243B5A]'
                    : 'bg-white text-[#243B5A] border-[#E9E4E5]'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Course Difficulty Filter">
            {['ALL', 'Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSelectedDifficulty(lvl);
                  loadCurriculum(selectedSkillId, lvl);
                }}
                className={`px-3 py-1 rounded-xl text-[11px] font-bold border transition ${
                  selectedDifficulty === lvl
                    ? 'bg-[#A84F70] text-white border-[#A84F70]'
                    : 'bg-white text-[#525666] border-[#E9E4E5] hover:border-[#243B5A]'
                }`}
              >
                {lvl === 'ALL' ? 'All Difficulties' : lvl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All (${courses.length})` },
              { id: 'IN_PROGRESS', label: 'In Progress' },
              { id: 'SAVED', label: `Saved Learning (${savedCourseIds.size})` },
              { id: 'COMPLETED', label: 'Completed' },
              { id: 'PENDING_ASSIGNMENTS', label: `Pending Assignments (${pendingAssignments.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setWorkspaceFilter(tab.id as any)}
                className={`px-3 py-1 rounded-xl text-[11px] font-bold border transition ${
                  workspaceFilter === tab.id
                    ? 'bg-[#243B5A] text-white border-[#243B5A]'
                    : 'bg-[#FFFCFA] text-[#243B5A] border-[#E9E4E5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between">
          <span>{actionNotice}</span>
          <button type="button" onClick={() => setActionNotice(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {playbackError && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{playbackError}</span>
        </div>
      )}

      {/* Active Player Stage */}
      {activePlayback && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
            <div>
              <div className="text-[11px] font-bold text-[#A84F70]">
                {activePlayback.course?.title} → {activePlayback.module?.title}
              </div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">{activePlayback.lesson?.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setActivePlayback(null)}
              className="px-3 py-1.5 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs font-bold text-[#243B5A]"
            >
              Close Player
            </button>
          </div>

          {activePlayback.sourceType === 'UPLOADED' ? (
            <ControlledHlsVideoPlayer
              videoId={activePlayback.videoId}
              title={activePlayback.title}
              hlsManifestUrl={activePlayback.hlsManifestUrl}
              thumbnailUrl={activePlayback.thumbnailUrl}
              durationSeconds={activePlayback.durationSeconds || 0}
              availableQualities={activePlayback.availableQualities}
              audioTracks={activePlayback.audioTracks || []}
              subtitleTracks={activePlayback.subtitleTracks || []}
              initialTranscriptCues={activePlayback.transcriptCues || []}
              initialActiveSubtitleLanguage={activePlayback.activeSubtitleLanguage || ''}
              initialPositionSeconds={activePlayback.progress?.lastPlaybackPosition || 0}
              initialSyncVersion={activePlayback.progress?.syncVersion || 1}
              initialCompletionPercentage={activePlayback.progress?.completionPercentage || 0}
              initialCompletionStatus={activePlayback.progress?.completionStatus || 'NOT_STARTED'}
              preferences={activePlayback.languagePreferences}
              initialBookmarks={activePlayback.bookmarks || []}
              initialNotes={activePlayback.notes || []}
              onSavePreferences={(prefs) => api.updateLearnerLanguagePreferences(prefs)}
              onProgressUpdated={() => loadCurriculum()}
            />
          ) : (
            <YouTubeOptionalPlayer
              videoId={activePlayback.videoId}
              externalVideoId={activePlayback.externalVideoId}
              title={activePlayback.title}
              durationSeconds={activePlayback.durationSeconds || 0}
              onProgressUpdated={() => loadCurriculum()}
            />
          )}

          {(() => {
            const playbackLinks = collectLessonResourceLinks({
              lesson: activePlayback.lesson,
              resourceLinks: activePlayback.resourceLinks,
            });
            const notes = activePlayback.lesson?.supplementaryNotes;
            if (playbackLinks.length === 0 && !notes) return null;
            return (
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3 text-xs">
                {playbackLinks.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                      <Link2 className="w-4 h-4 text-[#A84F70]" />
                      <span>Lesson Tutorial & Reference Links</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {playbackLinks.map((lnk) =>
                        lnk.safeUrl ? (
                          <a
                            key={lnk.id}
                            href={lnk.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="relative z-10 pointer-events-auto inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#E9E4E5] hover:border-[#243B5A] hover:bg-[#E8F0F8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A84F70] text-[#243B5A] font-bold transition"
                          >
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
                              {lnk.typeLabel}
                            </span>
                            <span className="underline decoration-[#7696B8]">{lnk.title}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-[#46617E] shrink-0" />
                          </a>
                        ) : (
                          <span
                            key={lnk.id}
                            aria-disabled="true"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-500 font-semibold cursor-not-allowed"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>{lnk.title} (Invalid link)</span>
                          </span>
                        )
                      )}
                    </div>
                  </div>
                )}
                {notes && (
                  <div className="text-xs text-[#525666] leading-relaxed">
                    <span className="font-bold text-[#243B5A]">Notes: </span>
                    {notes}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Course Selector + Module/Lesson Hierarchy */}
      {loading ? (
        <div className="p-8 text-center text-xs text-[#525666] bg-white rounded-3xl border border-[#E9E4E5]">
          Loading structured video curriculum...
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#525666] bg-white rounded-3xl border border-[#E9E4E5]">
          No structured courses match this filter. Try clearing the difficulty or lifecycle filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Course List Sidebar */}
          <div className="lg:col-span-4 space-y-3">
            {filteredCourses.map((entry) => {
              const c = entry.course;
              const cp = entry.courseProgress || {};
              const active = selectedCourseTree?.course?.id === c.id;
              const isSaved = savedCourseIds.has(String(c.id));
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCourseTree(entry)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedCourseTree(entry); }}
                  className={`w-full text-left p-4 rounded-3xl border transition cursor-pointer ${
                    active
                      ? 'bg-white border-[#A84F70] shadow-md'
                      : 'bg-white/75 border-[#E9E4E5] hover:border-[#243B5A]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
                        {c.skillName || c.category || 'Skill Course'}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        {c.difficulty || 'Beginner'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={savingCourseId === c.id}
                        onClick={(e) => handleToggleSaveCourse(c.id, isSaved, e)}
                        aria-label={isSaved ? `Remove saved course ${c.title}` : `Save course ${c.title}`}
                        className={`p-1 rounded-lg border ${
                          isSaved ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70]' : 'bg-white border-[#E9E4E5] text-[#525666]'
                        }`}
                      >
                        {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                      </button>
                      <span className="text-xs font-bold text-[#243B5A]">{cp.progressPercent ?? 0}%</span>
                    </div>
                  </div>
                  <div className="font-serif font-bold text-[#243B5A] text-sm mt-2">{c.title}</div>
                  <div className="text-[11px] text-[#525666] mt-1">
                    {cp.completedRequiredLessons ?? 0} / {cp.totalRequiredLessons ?? 0} required lessons
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
                    <div className="h-full bg-[#A84F70]" style={{ width: `${cp.progressPercent ?? 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Course Modules & Lessons */}
          <div className="lg:col-span-8 space-y-4">
            {selectedCourseTree && (
              <>
                <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                        {selectedCourseTree.course.title}
                      </h3>
                      <p className="text-xs text-[#525666] mt-0.5">
                        {selectedCourseTree.course.description}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#E8F0F8] text-[#243B5A] text-xs font-bold">
                      {selectedCourseTree.courseProgress?.progressPercent ?? 0}% Course Complete
                    </span>
                  </div>
                  {(() => {
                    const safeCourseUrl = getSafeExternalUrl(selectedCourseTree.course?.url);
                    return safeCourseUrl ? (
                      <div className="mt-3 pt-3 border-t border-[#E9E4E5]">
                        <a
                          href={safeCourseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="relative z-10 pointer-events-auto inline-flex items-center gap-1.5 text-xs font-bold text-[#243B5A] hover:text-[#A84F70] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A84F70] rounded"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#A84F70]" />
                          <span>Open Course Syllabus / External Guide</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ) : null;
                  })()}
                </div>

                {(selectedCourseTree.modules || []).map((mEntry: any) => {
                  const mod = mEntry.module;
                  const mp = mEntry.moduleProgress || {};
                  const lessons = mEntry.lessons || [];
                  return (
                    <div key={mod.id} className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E9E4E5]">
                        <div>
                          <div className="font-bold text-sm text-[#243B5A]">{mod.title}</div>
                          <div className="text-[11px] text-[#525666]">
                            {mp.completedRequiredLessons ?? 0} / {mp.totalRequiredLessons ?? 0} required lessons •{' '}
                            <strong>{mp.requiredProgressPercent ?? 0}%</strong> module progress
                          </div>
                        </div>

                        {(mp.practiceQuestionCount > 0 || mod.assignmentRequired) && (
                          <button
                            type="button"
                            onClick={() => handleOpenPractice(mod.id, mod)}
                            data-testid={`module-practice-btn-${mod.id}`}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                              mp.assignmentPassed
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : mp.practiceUnlocked
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {mp.assignmentPassed ? (
                              <ClipboardCheck className="w-3.5 h-3.5" />
                            ) : mp.practiceUnlocked ? (
                              <Unlock className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {mp.assignmentPassed
                                ? `Assignment Passed (${mp.assignmentBestScore ?? mod.passingQuizScore}%)`
                                : mp.practiceUnlocked
                                ? mod.assignmentRequired
                                  ? `Take Assignment (${mod.passingQuizScore}% Pass)`
                                  : 'Take Practice Quiz'
                                : 'Assignment Locked (Complete Lessons First)'}
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {lessons.map((lEntry: any) => {
                          const lesson = lEntry.lesson;
                          const vid = lEntry.video;
                          const prog = lEntry.progress;
                          const isCompleted = prog?.completionStatus === 'COMPLETED';
                          const isYoutube = vid?.sourceType === 'YOUTUBE';
                          const lessonLinks = collectLessonResourceLinks(lEntry);
                          return (
                            <div
                              key={lesson.id}
                              className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-1.5 flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  {isCompleted ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  ) : isYoutube ? (
                                    <Youtube className="w-4 h-4 text-amber-600 shrink-0" />
                                  ) : (
                                    <ShieldCheck className="w-4 h-4 text-[#243B5A] shrink-0" />
                                  )}
                                  <span className="font-bold text-[#243B5A]">{lesson.title}</span>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                      lesson.isRequired
                                        ? 'bg-[#243B5A] text-white'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {lesson.isRequired ? 'Required • 90% Watch' : 'Optional Supplement'}
                                  </span>
                                </div>
                                {prog && (
                                  <div className="text-[11px] text-[#525666] pl-6">
                                    {Math.round(prog.completionPercentage || 0)}% watched ({prog.completionStatus})
                                  </div>
                                )}
                                {lessonLinks.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-2 pl-6 pt-1">
                                    {lessonLinks.map((lnk) =>
                                      lnk.safeUrl ? (
                                        <a
                                          key={lnk.id}
                                          href={lnk.safeUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          onClick={(e) => e.stopPropagation()}
                                          className="relative z-10 pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#E9E4E5] hover:border-[#243B5A] hover:bg-[#E8F0F8]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A84F70] text-[11px] font-bold text-[#243B5A] transition"
                                        >
                                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F8E8ED] text-[#A84F70]">
                                            {lnk.typeLabel}
                                          </span>
                                          <span className="underline decoration-[#7696B8]">{lnk.title}</span>
                                          <ExternalLink className="w-3 h-3 text-[#46617E] shrink-0" />
                                        </a>
                                      ) : (
                                        <span
                                          key={lnk.id}
                                          aria-disabled="true"
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 text-slate-500 text-[11px] font-semibold cursor-not-allowed"
                                        >
                                          <AlertCircle className="w-3 h-3" />
                                          <span>{lnk.title} (Unavailable)</span>
                                        </span>
                                      )
                                    )}
                                  </div>
                                )}
                              </div>

                              {vid ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenLesson(lesson.id)}
                                  className="px-3.5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold inline-flex items-center gap-1 shrink-0 self-start sm:self-center"
                                >
                                  <span>{prog ? 'Resume' : 'Watch'}</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isCompleted || completingLessonId === lesson.id}
                                  onClick={() => handleMarkNonVideoLessonComplete(lesson)}
                                  className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center ${
                                    isCompleted
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-default'
                                      : 'bg-[#A84F70] hover:bg-[#8E3F5D] text-white'
                                  }`}
                                >
                                  <FileCheck className="w-3.5 h-3.5" />
                                  <span>{isCompleted ? 'Completed' : completingLessonId === lesson.id ? 'Saving...' : 'Mark Completed'}</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}

      {/* Module Practice Quiz Modal */}
      {practiceModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
              <div>
                <h4 className="font-serif text-base font-bold text-[#243B5A]">
                  Practice Questions — {practiceModalData.moduleTitle}
                </h4>
                <p className="text-[11px] text-[#525666]">{practiceModalData.unlockMessage}</p>
              </div>
              <button type="button" onClick={() => setPracticeModalData(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {practiceError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">{practiceError}</div>
            )}

            {!practiceModalData.practiceUnlocked ? (
              <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-center space-y-2">
                <Lock className="w-8 h-8 mx-auto text-amber-700" />
                <div className="font-bold">Practice Quiz Locked</div>
                <p>
                  Completed {practiceModalData.completedRequiredLessons} of {practiceModalData.totalRequiredLessons} required lessons. Complete all required lessons (≥90% video watch for HLS lessons) to unlock.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {practiceModalData.moduleMeta?.assignmentInstructions && (
                  <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]">
                    <div className="font-bold mb-1">{practiceModalData.moduleMeta.assignmentTitle || 'Assignment Instructions'}</div>
                    <p className="text-[11px] text-[#525666]">{practiceModalData.moduleMeta.assignmentInstructions}</p>
                  </div>
                )}

                {(practiceModalData.questions || []).map((q: any, qIdx: number) => (
                  <div key={q.id} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
                    <div className="font-bold text-[#243B5A]">
                      Q{qIdx + 1}. {q.questionText}
                    </div>
                    <div className="space-y-1.5">
                      {(q.options || []).map((opt: string, optIdx: number) => (
                        <label
                          key={optIdx}
                          className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#E9E4E5] cursor-pointer"
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={selectedAnswers[qIdx] === optIdx}
                            onChange={() => setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                {(practiceModalData.questions || []).length === 0 && (
                  <div className="space-y-2">
                    <label className="block font-bold text-[#243B5A]">
                      Practical / Written Assignment Response
                    </label>
                    <textarea
                      rows={5}
                      value={assignmentText}
                      onChange={(e) => setAssignmentText(e.target.value)}
                      placeholder="Provide your solution, implementation notes, or summary..."
                      className="w-full p-3 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA]"
                    />
                  </div>
                )}

                {practiceResult?.submission && (
                  <div
                    className={`p-4 rounded-2xl border space-y-1 ${
                      practiceResult.submission.passed
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <div className="font-bold text-sm">
                      Score: {practiceResult.submission.scorePercent}% ({practiceResult.submission.correctCount} / {practiceResult.submission.totalCount}) —{' '}
                      {practiceResult.submission.passed ? 'PASSED' : 'TRY AGAIN'}
                    </div>
                    {practiceResult.passportGenerated && (
                      <div className="text-xs font-bold text-emerald-800 flex items-center gap-1.5 pt-1">
                        <Award className="w-4 h-4" />
                        <span>Verified Career Gap Passport entry generated!</span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submittingAssignment}
                  onClick={handleSubmitPractice}
                  className="w-full py-2.5 rounded-xl bg-[#243B5A] text-white font-bold disabled:opacity-50"
                >
                  {submittingAssignment ? 'Evaluating Assignment...' : 'Submit Assignment & Record Score'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
