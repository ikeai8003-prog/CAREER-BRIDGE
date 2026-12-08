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
  const [selectedCourseTree, setSelectedCourseTree] = useState<any>(null);
  const [activePlayback, setActivePlayback] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  // Post-Module Practice Quiz State
  const [practiceModalData, setPracticeModalData] = useState<any | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [practiceResult, setPracticeResult] = useState<any | null>(null);
  const [practiceError, setPracticeError] = useState<string | null>(null);

  const loadCurriculum = async (skillFilter = selectedSkillId) => {
    setLoading(true);
    try {
      const data = await api.getLearningCurriculum(skillFilter || undefined);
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

  const handleOpenPractice = async (moduleId: string) => {
    setPracticeError(null);
    setPracticeResult(null);
    setSelectedAnswers({});
    try {
      const data = await api.getModulePractice(moduleId);
      setPracticeModalData(data);
    } catch (err: any) {
      setPracticeError(err?.message || 'Unable to load practice questions.');
    }
  };

  const handleSubmitPractice = async () => {
    if (!practiceModalData?.moduleId) return;
    const indices = (practiceModalData.questions || []).map((_: any, idx: number) =>
      selectedAnswers[idx] !== undefined ? selectedAnswers[idx] : -1
    );
    try {
      const res = await api.submitModulePractice(practiceModalData.moduleId, indices);
      setPracticeResult(res);
      await loadCurriculum();
    } catch (err: any) {
      setPracticeError(err?.message || 'Submission failed.');
    }
  };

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

      {/* Skill Filter Chips */}
      {skills.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedSkillId('');
              loadCurriculum('');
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
                loadCurriculum(s.id);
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
      ) : courses.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#525666] bg-white rounded-3xl border border-[#E9E4E5]">
          No structured video courses have been published for this skill yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Course List Sidebar */}
          <div className="lg:col-span-4 space-y-3">
            {courses.map((entry) => {
              const c = entry.course;
              const cp = entry.courseProgress || {};
              const active = selectedCourseTree?.course?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCourseTree(entry)}
                  className={`w-full text-left p-4 rounded-3xl border transition ${
                    active
                      ? 'bg-white border-[#A84F70] shadow-md'
                      : 'bg-white/75 border-[#E9E4E5] hover:border-[#243B5A]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
                      {c.skillName || c.category || 'Skill Course'}
                    </span>
                    <span className="text-xs font-bold text-[#243B5A]">{cp.progressPercent ?? 0}%</span>
                  </div>
                  <div className="font-serif font-bold text-[#243B5A] text-sm mt-2">{c.title}</div>
                  <div className="text-[11px] text-[#525666] mt-1">
                    {cp.completedRequiredLessons ?? 0} / {cp.totalRequiredLessons ?? 0} required lessons
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
                    <div className="h-full bg-[#A84F70]" style={{ width: `${cp.progressPercent ?? 0}%` }} />
                  </div>
                </button>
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

                        {mp.practiceQuestionCount > 0 && (
                          <button
                            type="button"
                            onClick={() => handleOpenPractice(mod.id)}
                            data-testid={`module-practice-btn-${mod.id}`}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                              mp.practiceUnlocked
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {mp.practiceUnlocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            <span>{mp.practiceUnlocked ? 'Take Practice Quiz' : 'Quiz Locked (<90%)'}</span>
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
                              ) : lessonLinks.length > 0 ? (
                                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full shrink-0 self-start sm:self-center">
                                  External Tutorials Ready
                                </span>
                              ) : (
                                <span className="text-[11px] text-[#525666] italic shrink-0">Video coming soon</span>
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
                  Completed {practiceModalData.completedRequiredLessons} of {practiceModalData.totalRequiredLessons} required lessons. Watch all required CareerBridge videos to ≥90% unique duration to unlock.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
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

                {practiceResult?.attempt && (
                  <div
                    className={`p-4 rounded-2xl border ${
                      practiceResult.attempt.passed
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <div className="font-bold text-sm">
                      Score: {practiceResult.attempt.scorePercent}% ({practiceResult.attempt.correctCount} / {practiceResult.attempt.totalCount}) —{' '}
                      {practiceResult.attempt.passed ? 'PASSED' : 'TRY AGAIN'}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSubmitPractice}
                  className="w-full py-2.5 rounded-xl bg-[#243B5A] text-white font-bold"
                >
                  Submit Practice Answers
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
