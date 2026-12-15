import React, { useEffect, useState } from 'react';
import {
  Video,
  Upload,
  Youtube,
  Plus,
  RefreshCw,
  AlertTriangle,
  Eye,
  Trash2,
  HelpCircle,
  Subtitles,
  Volume2,
  BarChart3,
  Globe,
  Archive,
  X,
  ShieldAlert,
  Link2,
  ExternalLink,
  Edit2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getSafeExternalUrl, formatLessonResourceTypeLabel, collectLessonResourceLinks } from '../../utils/urlSafety';
import { ControlledHlsVideoPlayer } from './ControlledHlsVideoPlayer';
import { YouTubeOptionalPlayer } from './YouTubeOptionalPlayer';

export const AdminLearningAnalyticsView: React.FC = () => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAdminLearningAnalytics();
      setAnalytics(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load learning analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading) {
    return <div className="p-6 text-xs text-[#525666]">Loading verified video & course analytics...</div>;
  }
  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={loadAnalytics} className="font-bold underline">
          Retry
        </button>
      </div>
    );
  }
  if (!analytics) return null;

  const summary = analytics.summary || {};
  const strictList = analytics.strictHlsVideoMetrics || [];
  const ytList = analytics.providerObservedYoutubeMetrics || [];
  const courseList = analytics.courseCompletionMetrics || [];
  const quota = analytics.youtubeQuota || {};

  return (
    <div className="space-y-5" data-testid="admin-learning-analytics">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-serif text-base font-bold text-[#243B5A] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#A84F70]" />
            <span>Learning Video & Completion Analytics</span>
          </h4>
          <p className="text-[11px] text-[#525666]">
            Verified CareerBridge HLS completion (≥90% unique intervals) is tracked separately from optional YouTube engagement.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAnalytics}
          className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs font-bold text-[#243B5A] inline-flex items-center gap-1"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
          <div className="text-[10px] font-bold uppercase text-[#525666]">Strict HLS Videos</div>
          <div className="text-xl font-bold text-[#243B5A] mt-1">
            {summary.readyUploadedVideos ?? 0} / {summary.totalUploadedVideos ?? 0}
          </div>
          <div className="text-[10px] text-rose-700 mt-0.5">{summary.failedUploadedVideos ?? 0} failed</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
          <div className="text-[10px] font-bold uppercase text-[#525666]">Verified Completions</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{summary.verifiedStrictCompletions ?? 0}</div>
          <div className="text-[10px] text-[#525666] mt-0.5">{summary.uploadedTotalViews ?? 0} HLS views</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
          <div className="text-[10px] font-bold uppercase text-[#525666]">Avg Strict Completion</div>
          <div className="text-xl font-bold text-[#A84F70] mt-1">{summary.averageStrictCompletionRatePercent ?? 0}%</div>
          <div className="text-[10px] text-[#525666] mt-0.5">≥90% unique watched</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
          <div className="text-[10px] font-bold uppercase text-[#525666]">Optional YouTube</div>
          <div className="text-xl font-bold text-amber-700 mt-1">{summary.providerObservedYoutubeViews ?? 0}</div>
          <div className="text-[10px] text-[#525666] mt-0.5">
            {summary.totalYoutubeOptionalVideos ?? 0} videos (Provider-Observed)
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
          <div className="text-[10px] font-bold uppercase text-[#525666]">YouTube API Quota</div>
          <div className="text-xl font-bold text-[#243B5A] mt-1">
            {quota.usedQuotaUnits ?? 0} / {quota.dailyQuotaLimit ?? 10000}
          </div>
          <div className="text-[10px] text-[#525666] mt-0.5">
            {quota.apiConfigured ? 'API Key Configured' : 'API Key Not Set'}
          </div>
        </div>
      </div>

      {/* Strict HLS Video Table */}
      <div className="rounded-2xl border border-[#E9E4E5] bg-white p-4 space-y-2">
        <h5 className="text-xs font-bold text-[#243B5A]">CareerBridge Uploaded Videos (Strict HLS Verified Metrics)</h5>
        {strictList.length === 0 ? (
          <p className="text-xs text-[#525666] py-3">No uploaded HLS videos yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E9E4E5] text-[#525666]">
                  <th className="py-2">Video</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Views / Learners</th>
                  <th className="py-2">Avg Watch</th>
                  <th className="py-2">Completion Rate</th>
                  <th className="py-2">Drop-off Buckets (0-25 / 25-50 / 50-75 / 75-89 / 90+)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4E5]">
                {strictList.map((m: any) => (
                  <tr key={m.videoId}>
                    <td className="py-2 font-bold text-[#243B5A]">{m.title}</td>
                    <td className="py-2">{m.processingStatus} • {m.publicationStatus}</td>
                    <td className="py-2">{m.views} / {m.uniqueLearners}</td>
                    <td className="py-2">{m.averageWatchDurationSeconds}s</td>
                    <td className="py-2 font-bold text-emerald-700">{m.completionRatePercent}% ({m.completedLearners})</td>
                    <td className="py-2 font-mono text-[11px]">
                      {m.dropOffBuckets?.['0-25%'] ?? 0} / {m.dropOffBuckets?.['25-50%'] ?? 0} / {m.dropOffBuckets?.['50-75%'] ?? 0} / {m.dropOffBuckets?.['75-89%'] ?? 0} / {m.dropOffBuckets?.['90-100%'] ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Optional YouTube Table */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-2">
        <h5 className="text-xs font-bold text-amber-900">
          Optional YouTube Videos (Provider-Observed Only — Excluded from Required Completion)
        </h5>
        {ytList.length === 0 ? (
          <p className="text-xs text-[#525666]">No optional YouTube videos registered yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-amber-200 text-amber-900">
                  <th className="py-2">Title</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Provider Views</th>
                  <th className="py-2">Unique Learners</th>
                  <th className="py-2">Avg Observed Watch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-200/70">
                {ytList.map((m: any) => (
                  <tr key={m.videoId}>
                    <td className="py-2 font-bold text-[#243B5A]">{m.title}</td>
                    <td className="py-2">{m.publicationStatus}</td>
                    <td className="py-2">{m.views}</td>
                    <td className="py-2">{m.uniqueLearners}</td>
                    <td className="py-2">{m.averageWatchDurationSeconds}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Course Completions */}
      {courseList.length > 0 && (
        <div className="rounded-2xl border border-[#E9E4E5] bg-white p-4 space-y-2">
          <h5 className="text-xs font-bold text-[#243B5A]">Course Enrollment & Completion Rollup</h5>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {courseList.map((c: any) => (
              <div key={c.courseId} className="p-3 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="font-bold text-[#243B5A]">{c.title}</div>
                <div className="text-[#525666] mt-1">
                  Enrolled: <strong>{c.enrolledLearners}</strong> • Completed: <strong>{c.completedLearners}</strong> • Avg: <strong>{c.averageProgressPercent}%</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminLearningVideoPanel: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = !user || String(user.role || '').toUpperCase() === 'ADMIN';
  const [hierarchy, setHierarchy] = useState<{ skills: any[]; courses: any[]; youtubeQuota: any; storageLimits: any }>({
    skills: [],
    courses: [],
    youtubeQuota: {},
    storageLimits: { maxVideoMb: 500 },
  });
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'studio' | 'analytics'>('studio');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Forms for Skill -> Course -> Module -> Lesson
  const [skillName, setSkillName] = useState('');
  const [courseForm, setCourseForm] = useState({ title: '', skillId: '', description: '', difficulty: 'Beginner', duration: '4 Hours' });
  const [editingCourse, setEditingCourse] = useState<any | null>(null);
  const [assignmentModalModule, setAssignmentModalModule] = useState<any | null>(null);
  const [assignmentForm, setAssignmentForm] = useState({
    assignmentTitle: '',
    assignmentInstructions: '',
    assignmentRequired: true,
    assignmentType: 'QUIZ',
    passingQuizScore: 70,
  });
  const [moduleDrafts, setModuleDrafts] = useState<Record<string, { title: string; passingQuizScore: number }>>({});
  const [lessonDrafts, setLessonDrafts] = useState<Record<string, { title: string; isRequired: boolean; lessonType?: string }>>({});

  // Video Modal State
  const [activeLessonForVideo, setActiveLessonForVideo] = useState<any | null>(null);
  const [sourceMode, setSourceMode] = useState<'UPLOADED' | 'YOUTUBE'>('UPLOADED');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDesc, setVideoDesc] = useState('');
  const [defaultAudioLang, setDefaultAudioLang] = useState('en');
  const [uploadProgressPct, setUploadProgressPct] = useState<number>(0);
  const [uploadModalError, setUploadModalError] = useState<string | null>(null);
  const [submittingVideo, setSubmittingVideo] = useState(false);

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeValidation, setYoutubeValidation] = useState<any | null>(null);
  const [youtubeModalError, setYoutubeModalError] = useState<string | null>(null);
  const [validatingYoutube, setValidatingYoutube] = useState(false);
  const [iframeVerified, setIframeVerified] = useState(false);

  // Tracks & Preview & Practice Modals
  const [trackVideo, setTrackVideo] = useState<any | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioLangCode, setAudioLangCode] = useState('hi');
  const [audioLangLabel, setAudioLangLabel] = useState('Hindi');
  const [subFile, setSubFile] = useState<File | null>(null);
  const [subRawText, setSubRawText] = useState('');
  const [subLangCode, setSubLangCode] = useState('en');
  const [subLangLabel, setSubLangLabel] = useState('English');

  const [previewVideo, setPreviewVideo] = useState<any | null>(null);

  const [practiceModule, setPracticeModule] = useState<any | null>(null);
  const [practiceQuestions, setPracticeQuestions] = useState<any[]>([]);
  const [qText, setQText] = useState('');
  const [qOptions, setQOptions] = useState(['', '', '', '']);
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qExplanation, setQExplanation] = useState('');
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    type: 'course' | 'lesson';
    id: string;
    title: string;
    courseTitle?: string;
  } | null>(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  // Lesson Tutorial & Resource Links Modal State
  const [activeLessonForLinks, setActiveLessonForLinks] = useState<any | null>(null);
  const [lessonLinks, setLessonLinks] = useState<any[]>([]);
  const [linkForm, setLinkForm] = useState<{
    id?: string;
    title: string;
    url: string;
    resourceType: 'VIDEO' | 'DOCUMENTATION' | 'INTERACTIVE_EXERCISE' | 'EXTERNAL_TUTORIAL';
  }>({ title: '', url: '', resourceType: 'EXTERNAL_TUTORIAL' });
  const [linkModalError, setLinkModalError] = useState<string | null>(null);
  const [savingLink, setSavingLink] = useState(false);

  const openLinksManager = async (lEntry: any) => {
    const lesson = lEntry.lesson;
    setActiveLessonForLinks(lesson);
    setLessonLinks(lEntry.resourceLinks || []);
    setLinkForm({ title: '', url: '', resourceType: 'EXTERNAL_TUTORIAL' });
    setLinkModalError(null);
    try {
      const res = await api.listAdminLessonResourceLinks(lesson.id);
      setLessonLinks(res.resourceLinks || []);
    } catch {
      // keep hierarchy list fallback if offline/error
    }
  };

  const handleSaveLessonLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLessonForLinks) return;
    setLinkModalError(null);
    const trimmedTitle = linkForm.title.trim();
    const safeUrl = getSafeExternalUrl(linkForm.url);
    if (!trimmedTitle) {
      setLinkModalError('Resource title is required.');
      return;
    }
    if (!safeUrl) {
      setLinkModalError('Please enter a valid http:// or https:// URL (unsafe protocols like javascript: or data: are blocked).');
      return;
    }
    setSavingLink(true);
    try {
      if (linkForm.id) {
        await api.updateAdminLessonResourceLink(linkForm.id, {
          title: trimmedTitle,
          url: safeUrl,
          resourceType: linkForm.resourceType,
        });
        setBanner({ type: 'success', text: `Tutorial link "${trimmedTitle}" updated.` });
      } else {
        await api.addAdminLessonResourceLink(activeLessonForLinks.id, {
          title: trimmedTitle,
          url: safeUrl,
          resourceType: linkForm.resourceType,
        });
        setBanner({ type: 'success', text: `Tutorial link "${trimmedTitle}" added to "${activeLessonForLinks.title}".` });
      }
      const res = await api.listAdminLessonResourceLinks(activeLessonForLinks.id);
      setLessonLinks(res.resourceLinks || []);
      setLinkForm({ title: '', url: '', resourceType: 'EXTERNAL_TUTORIAL' });
      await loadHierarchy();
    } catch (err: any) {
      setLinkModalError(err?.message || 'Failed to save tutorial link.');
    } finally {
      setSavingLink(false);
    }
  };

  const handleDeleteLessonLink = async (linkId: string) => {
    if (!activeLessonForLinks) return;
    setLinkModalError(null);
    try {
      await api.deleteAdminLessonResourceLink(linkId);
      const res = await api.listAdminLessonResourceLinks(activeLessonForLinks.id);
      setLessonLinks(res.resourceLinks || []);
      setBanner({ type: 'success', text: 'Tutorial link removed.' });
      await loadHierarchy();
    } catch (err: any) {
      setLinkModalError(err?.message || 'Failed to delete tutorial link.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget || !isAdmin) return;
    setDeletingTarget(true);
    setBanner(null);
    try {
      if (confirmDeleteTarget.type === 'course') {
        await api.deleteAdminLearningCourse(confirmDeleteTarget.id);
        setBanner({ type: 'success', text: `Course "${confirmDeleteTarget.title}" and its associated lessons were deleted.` });
      } else {
        await api.deleteAdminLearningLesson(confirmDeleteTarget.id);
        setBanner({ type: 'success', text: `Lesson "${confirmDeleteTarget.title}" was deleted.` });
      }
      setConfirmDeleteTarget(null);
      await loadHierarchy();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.message || `Failed to delete ${confirmDeleteTarget.type}.`,
      });
      setConfirmDeleteTarget(null);
    } finally {
      setDeletingTarget(false);
    }
  };

  const loadHierarchy = async () => {
    setLoading(true);
    try {
      const data = await api.getAdminLearningHierarchy();
      setHierarchy(data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to load curriculum studio.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHierarchy();
  }, []);

  const handleCreateSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    try {
      await api.createAdminLearningSkill({ name: skillName.trim() });
      setSkillName('');
      setBanner({ type: 'success', text: 'Skill category created.' });
      await loadHierarchy();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to create skill.' });
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.title.trim()) return;
    try {
      await api.createAdminLearningCourse({ ...courseForm, publicationStatus: 'PUBLISHED' });
      setCourseForm({ title: '', skillId: '', description: '', difficulty: 'Beginner', duration: '4 Hours' });
      setBanner({ type: 'success', text: 'Course created in hierarchy.' });
      await loadHierarchy();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to create course.' });
    }
  };

  const handleSaveCourseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    try {
      await api.updateAdminLearningCourse(editingCourse.id, {
        title: editingCourse.title,
        description: editingCourse.description,
        difficulty: editingCourse.difficulty,
        duration: editingCourse.duration,
        skillId: editingCourse.skillId || '',
      });
      setBanner({ type: 'success', text: `Course "${editingCourse.title}" updated (${editingCourse.difficulty}).` });
      setEditingCourse(null);
      await loadHierarchy();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to update course.' });
    }
  };

  const openAssignmentConfig = (mod: any) => {
    setAssignmentModalModule(mod);
    setAssignmentForm({
      assignmentTitle: mod.assignmentTitle || `${mod.title} Verified Assessment`,
      assignmentInstructions: mod.assignmentInstructions || '',
      assignmentRequired: mod.assignmentRequired !== false,
      assignmentType: mod.assignmentType || 'QUIZ',
      passingQuizScore: mod.passingQuizScore || 70,
    });
  };

  const handleSaveAssignmentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentModalModule) return;
    try {
      await api.updateAdminModuleAssignment(assignmentModalModule.id, {
        assignmentTitle: assignmentForm.assignmentTitle.trim(),
        assignmentInstructions: assignmentForm.assignmentInstructions.trim(),
        assignmentRequired: assignmentForm.assignmentRequired,
        assignmentType: assignmentForm.assignmentType,
        passingQuizScore: Number(assignmentForm.passingQuizScore) || 70,
      });
      setBanner({ type: 'success', text: `Assignment settings updated for "${assignmentModalModule.title}".` });
      setAssignmentModalModule(null);
      await loadHierarchy();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to save module assignment settings.' });
    }
  };

  const handleCreateModule = async (courseId: string) => {
    const draft = moduleDrafts[courseId];
    if (!draft?.title?.trim()) return;
    try {
      await api.createAdminLearningModule(courseId, {
        title: draft.title.trim(),
        passingQuizScore: draft.passingQuizScore || 70,
        isRequired: true,
      });
      setModuleDrafts((prev) => ({ ...prev, [courseId]: { title: '', passingQuizScore: 70 } }));
      await loadHierarchy();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to add module.' });
    }
  };

  const handleCreateLesson = async (moduleId: string) => {
    const draft = lessonDrafts[moduleId];
    if (!draft?.title?.trim()) return;
    try {
      await api.createAdminLearningLesson(moduleId, {
        title: draft.title.trim(),
        isRequired: draft.isRequired !== false,
        lessonType: draft.lessonType || 'VIDEO',
      });
      setLessonDrafts((prev) => ({ ...prev, [moduleId]: { title: '', isRequired: true, lessonType: 'VIDEO' } }));
      await loadHierarchy();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to add lesson.' });
    }
  };

  const handleUploadDirectVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLessonForVideo || !videoFile) return;
    setUploadModalError(null);
    setSubmittingVideo(true);
    setUploadProgressPct(0);
    try {
      const res = await api.uploadAdminLessonVideoWithProgress(
        activeLessonForVideo.id,
        videoFile,
        { title: videoTitle || activeLessonForVideo.title, description: videoDesc, defaultAudioLanguage: defaultAudioLang },
        setUploadProgressPct
      );
      setBanner({
        type: 'success',
        text: `Video uploaded (${res.video?.processingStatus}). Multi-resolution HLS transcoding job queued.`,
      });
      setActiveLessonForVideo(null);
      setVideoFile(null);
      await loadHierarchy();
    } catch (err: any) {
      const msg = err?.message || 'Video upload failed.';
      setUploadModalError(msg);
      setBanner({ type: 'error', text: msg });
    } finally {
      setSubmittingVideo(false);
    }
  };

  const handleValidateYoutube = async () => {
    setYoutubeModalError(null);
    setValidatingYoutube(true);
    try {
      const res = await api.validateAdminYouTubeUrl(youtubeUrl);
      const meta = res.video || res.validation;
      setYoutubeValidation(meta);
      if (meta?.title && !videoTitle) {
        setVideoTitle(meta.title);
      }
      setIframeVerified(false);
    } catch (err: any) {
      setYoutubeValidation(null);
      setYoutubeModalError(err?.message || 'YouTube validation failed.');
    } finally {
      setValidatingYoutube(false);
    }
  };

  const handleAttachYoutube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLessonForVideo) return;
    setYoutubeModalError(null);
    setSubmittingVideo(true);
    try {
      await api.attachAdminYouTubeVideo(activeLessonForVideo.id, {
        url: youtubeUrl,
        title: videoTitle || youtubeValidation?.title || activeLessonForVideo.title,
        description: videoDesc,
        iframeVerified,
      });
      setBanner({ type: 'success', text: 'Optional YouTube video saved as DRAFT. Click Publish when ready for learners.' });
      setActiveLessonForVideo(null);
      setYoutubeUrl('');
      setYoutubeValidation(null);
      await loadHierarchy();
    } catch (err: any) {
      setYoutubeModalError(err?.message || 'Failed to save YouTube video.');
    } finally {
      setSubmittingVideo(false);
    }
  };

  const openPracticeManager = async (mod: any) => {
    setPracticeModule(mod);
    const res = await api.listAdminModulePracticeQuestions(mod.id);
    setPracticeQuestions(res.questions || []);
  };

  const handleAddPracticeQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!practiceModule || !qText.trim()) return;
    const cleanOpts = qOptions.map((o) => o.trim()).filter(Boolean);
    if (cleanOpts.length < 2) {
      setBanner({ type: 'error', text: 'Provide at least 2 answer options.' });
      return;
    }
    await api.createAdminModulePracticeQuestion(practiceModule.id, {
      questionText: qText.trim(),
      options: cleanOpts,
      correctOptionIndex: Math.min(qCorrectIdx, cleanOpts.length - 1),
      explanation: qExplanation.trim(),
    });
    setQText('');
    setQOptions(['', '', '', '']);
    setQExplanation('');
    const res = await api.listAdminModulePracticeQuestions(practiceModule.id);
    setPracticeQuestions(res.questions || []);
    await loadHierarchy();
  };

  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-6" data-testid="admin-video-studio">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E9E4E5]">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
            <Video className="w-5 h-5 text-[#A84F70]" />
            <span>Video Learning Studio & Streaming Governance</span>
          </h3>
          <p className="text-xs text-[#525666]">
            Manage Skill → Course → Module → Lesson hierarchy, HLS uploads (max {hierarchy.storageLimits?.maxVideoMb || 500} MB), audio/subtitles, and strict optional YouTube lessons.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('studio')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
              subTab === 'studio' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]'
            }`}
          >
            Curriculum & Videos
          </button>
          <button
            type="button"
            onClick={() => setSubTab('analytics')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
              subTab === 'analytics' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]'
            }`}
          >
            Video Analytics
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3 rounded-2xl text-xs font-semibold flex items-center justify-between ${
            banner.type === 'error'
              ? 'bg-rose-50 border border-rose-200 text-rose-800'
              : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {subTab === 'analytics' ? (
        <AdminLearningAnalyticsView />
      ) : loading ? (
        <div className="text-xs text-[#525666] py-6">Loading Skills, Courses, Modules, and Videos...</div>
      ) : (
        <div className="space-y-6">
          {/* Quick Creation Strip: Skill & Course */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <form onSubmit={handleCreateSkill} className="lg:col-span-4 p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5 text-xs">
              <div className="font-bold text-[#243B5A]">1. Skills ({hierarchy.skills.length})</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="New skill (e.g. Cloud Engineering)"
                  className="flex-1 p-2 rounded-xl border border-[#E9E4E5] bg-white"
                />
                <button type="submit" className="px-3 py-2 rounded-xl bg-[#243B5A] text-white font-bold">
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {hierarchy.skills.map((s: any) => (
                  <span key={s.id} className="px-2.5 py-1 rounded-full bg-white border border-[#E9E4E5] text-[11px] font-semibold text-[#243B5A]">
                    {s.name}
                  </span>
                ))}
              </div>
            </form>

            <form onSubmit={handleCreateCourse} className="lg:col-span-8 p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5 text-xs">
              <div className="font-bold text-[#243B5A]">2. Create Structured Video Course</div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={courseForm.title}
                  onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                  placeholder="Course title"
                  className="p-2 rounded-xl border border-[#E9E4E5] bg-white"
                />
                <select
                  value={courseForm.skillId}
                  onChange={(e) => setCourseForm({ ...courseForm, skillId: e.target.value })}
                  className="p-2 rounded-xl border border-[#E9E4E5] bg-white"
                >
                  <option value="">Select Skill (optional)</option>
                  {hierarchy.skills.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Course difficulty"
                  value={courseForm.difficulty}
                  onChange={(e) => setCourseForm({ ...courseForm, difficulty: e.target.value })}
                  className="p-2 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Easy">Easy</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Expert">Expert</option>
                </select>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#A84F70] text-white font-bold">
                  Create Course
                </button>
              </div>
              <input
                type="text"
                value={courseForm.description}
                onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                placeholder="Course overview..."
                className="w-full p-2 rounded-xl border border-[#E9E4E5] bg-white"
              />
            </form>
          </div>

          {/* Courses Tree */}
          <div className="space-y-4">
            {hierarchy.courses.map((cEntry: any) => {
              const c = cEntry.course;
              const modules = cEntry.modules || [];
              const modDraft = moduleDrafts[c.id] || { title: '', passingQuizScore: 70 };
              return (
                <div key={c.id} className="rounded-3xl border border-[#E9E4E5] bg-[#FFFCFA] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9E4E5]">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-serif font-bold text-[#243B5A] text-base">{c.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                          {c.difficulty || 'Beginner'}
                        </span>
                        {c.skillName && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A]">
                            {c.skillName}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#525666]">{c.description}</p>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        type="text"
                        value={modDraft.title}
                        onChange={(e) => setModuleDrafts((prev) => ({ ...prev, [c.id]: { ...modDraft, title: e.target.value } }))}
                        placeholder="New module title..."
                        className="p-2 rounded-xl border border-[#E9E4E5] bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleCreateModule(c.id)}
                        className="px-3 py-2 rounded-xl bg-[#243B5A] text-white font-bold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Module
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingCourse({
                              id: c.id,
                              title: c.title,
                              description: c.description || '',
                              difficulty: c.difficulty || 'Beginner',
                              duration: c.duration || '4 Hours',
                              skillId: c.skillId || '',
                            })}
                            aria-label={`Edit course ${c.title}`}
                            className="px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] hover:bg-slate-50 font-bold inline-flex items-center gap-1"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Edit Course
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTarget({ type: 'course', id: c.id, title: c.title })}
                            aria-label={`Delete course ${c.title}`}
                          title={`Delete course ${c.title}`}
                          className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete Course
                        </button>
                        </>
                      )}
                    </div>
                  </div>

                  {modules.length === 0 ? (
                    <p className="text-xs text-[#525666]">No modules yet. Add a module above.</p>
                  ) : (
                    <div className="space-y-3">
                      {modules.map((mEntry: any) => {
                        const mod = mEntry.module;
                        const lessons = mEntry.lessons || [];
                        const lDraft = lessonDrafts[mod.id] || { title: '', isRequired: true };
                        return (
                          <div key={mod.id} className="rounded-2xl border border-[#E9E4E5] bg-white p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-sm text-[#243B5A]">{mod.title}</div>
                                <div className="text-[11px] text-[#525666]">
                                  Pass score: {mod.passingQuizScore}% • Practice Questions: {mEntry.practiceQuestionCount || 0}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => openAssignmentConfig(mod)}
                                  className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-[#243B5A] font-bold inline-flex items-center gap-1"
                                >
                                  Assignment ({mod.assignmentRequired ? `Req • ${mod.passingQuizScore}%` : 'Optional'})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openPracticeManager(mod)}
                                  className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-[#243B5A] font-bold inline-flex items-center gap-1"
                                >
                                  <HelpCircle className="w-3.5 h-3.5 text-[#A84F70]" />
                                  Practice Quiz ({mEntry.practiceQuestionCount || 0})
                                </button>
                                <input
                                  type="text"
                                  value={lDraft.title}
                                  onChange={(e) => setLessonDrafts((prev) => ({ ...prev, [mod.id]: { ...lDraft, title: e.target.value } }))}
                                  placeholder="New lesson title..."
                                  className="p-1.5 rounded-xl border border-[#E9E4E5]"
                                />
                                <select
                                  aria-label="New lesson type"
                                  value={lDraft.lessonType || 'VIDEO'}
                                  onChange={(e) => setLessonDrafts((prev) => ({ ...prev, [mod.id]: { ...lDraft, lessonType: e.target.value } }))}
                                  className="p-1.5 rounded-xl border border-[#E9E4E5] bg-white"
                                >
                                  <option value="VIDEO">Video</option>
                                  <option value="DOCUMENT">Document</option>
                                  <option value="ARTICLE">Article</option>
                                  <option value="EXTERNAL_LINK">External Link</option>
                                </select>
                                <label className="inline-flex items-center gap-1 text-[11px] font-semibold">
                                  <input
                                    type="checkbox"
                                    checked={lDraft.isRequired !== false}
                                    onChange={(e) => setLessonDrafts((prev) => ({ ...prev, [mod.id]: { ...lDraft, isRequired: e.target.checked } }))}
                                  />
                                  Required
                                </label>
                                <button
                                  type="button"
                                  onClick={() => handleCreateLesson(mod.id)}
                                  className="px-3 py-1.5 rounded-xl bg-[#A84F70] text-white font-bold"
                                >
                                  + Lesson
                                </button>
                              </div>
                            </div>

                            {/* Lessons */}
                            <div className="space-y-2">
                              {lessons.map((lEntry: any) => {
                                const lesson = lEntry.lesson;
                                const vid = lEntry.video;
                                return (
                                  <div
                                    key={lesson.id}
                                    className="p-3 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-wrap items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-[#243B5A]">{lesson.title}</span>
                                        <span
                                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            lesson.isRequired
                                              ? 'bg-[#243B5A] text-white'
                                              : 'bg-amber-100 text-amber-800'
                                          }`}
                                        >
                                          {lesson.isRequired ? 'Required (HLS)' : 'Optional'}
                                        </span>
                                        {vid && (
                                          <>
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A]">
                                              {vid.sourceType === 'UPLOADED' ? 'Uploaded HLS' : 'YouTube Optional'}
                                            </span>
                                            <span
                                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                vid.processingStatus === 'READY'
                                                  ? 'bg-emerald-100 text-emerald-800'
                                                  : vid.processingStatus === 'FAILED'
                                                  ? 'bg-rose-100 text-rose-800'
                                                  : 'bg-amber-100 text-amber-800'
                                              }`}
                                            >
                                              {vid.processingStatus}
                                            </span>
                                            <span
                                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                vid.publicationStatus === 'PUBLISHED'
                                                  ? 'bg-emerald-600 text-white'
                                                  : 'bg-slate-200 text-slate-700'
                                              }`}
                                            >
                                              {vid.publicationStatus}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                      {vid?.processingError && (
                                        <div className="text-[11px] text-rose-700 flex items-center gap-1">
                                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                          <span>{vid.processingError}</span>
                                        </div>
                                      )}
                                      {(() => {
                                        const attachedLinks = collectLessonResourceLinks(lEntry);
                                        if (attachedLinks.length === 0) return null;
                                        return (
                                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                            {attachedLinks.map((lnk) =>
                                              lnk.safeUrl ? (
                                                <a
                                                  key={lnk.id}
                                                  href={lnk.safeUrl}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="relative z-10 pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E8F0F8] hover:bg-[#D7E6F4] text-[#243B5A] text-[10px] font-bold underline decoration-[#7696B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A84F70]"
                                                >
                                                  <span>{lnk.typeLabel}: {lnk.title}</span>
                                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                                </a>
                                              ) : (
                                                <span
                                                  key={lnk.id}
                                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 text-[10px] font-semibold"
                                                >
                                                  Invalid URL: {lnk.title}
                                                </span>
                                              )
                                            )}
                                          </div>
                                        );
                                      })()}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openLinksManager(lEntry)}
                                        aria-label={`Manage tutorial links for ${lesson.title}`}
                                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E9E4E5] hover:border-[#243B5A] font-bold text-[#243B5A] inline-flex items-center gap-1"
                                      >
                                        <Link2 className="w-3.5 h-3.5 text-[#A84F70]" />
                                        Tutorial Links ({(lEntry.resourceLinks?.length || 0) + (lesson.resourceUrl ? 1 : 0)})
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveLessonForVideo(lesson);
                                          setVideoTitle(lesson.title);
                                          setSourceMode(lesson.isRequired ? 'UPLOADED' : (vid?.sourceType || 'UPLOADED'));
                                          setYoutubeValidation(null);
                                          setYoutubeModalError(null);
                                          setUploadModalError(null);
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E9E4E5] font-bold text-[#243B5A] inline-flex items-center gap-1"
                                      >
                                        <Upload className="w-3.5 h-3.5" />
                                        {vid ? 'Replace Video' : 'Attach Video'}
                                      </button>

                                      {vid && vid.sourceType === 'UPLOADED' && vid.processingStatus === 'FAILED' && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await api.retryAdminVideoProcessing(vid.id);
                                            await loadHierarchy();
                                          }}
                                          className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold inline-flex items-center gap-1"
                                        >
                                          <RefreshCw className="w-3.5 h-3.5" /> Retry
                                        </button>
                                      )}

                                      {vid && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => setTrackVideo(vid)}
                                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E9E4E5] text-[#243B5A] font-semibold inline-flex items-center gap-1"
                                          >
                                            <Subtitles className="w-3.5 h-3.5" />
                                            Tracks ({(vid.audioTracks?.length || 0) + (vid.subtitleTracks?.length || 0)})
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setPreviewVideo(vid)}
                                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E9E4E5] text-[#243B5A] font-semibold inline-flex items-center gap-1"
                                          >
                                            <Eye className="w-3.5 h-3.5" /> Preview
                                          </button>
                                          {vid.publicationStatus !== 'PUBLISHED' ? (
                                            <button
                                              type="button"
                                              disabled={vid.sourceType === 'UPLOADED' && vid.processingStatus !== 'READY'}
                                              title={
                                                vid.sourceType === 'UPLOADED' && vid.processingStatus !== 'READY'
                                                  ? `Cannot publish while processingStatus is ${vid.processingStatus}. Install FFmpeg and click Retry first.`
                                                  : 'Publish video to learners'
                                              }
                                              onClick={async () => {
                                                try {
                                                  await api.publishAdminLearningVideo(vid.id);
                                                  await loadHierarchy();
                                                } catch (err: any) {
                                                  setBanner({ type: 'error', text: err?.message });
                                                }
                                              }}
                                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed"
                                            >
                                              <Globe className="w-3.5 h-3.5" /> Publish
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={async () => {
                                                await api.unpublishAdminLearningVideo(vid.id);
                                                await loadHierarchy();
                                              }}
                                              className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-bold"
                                            >
                                              Unpublish
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              await api.archiveAdminLearningVideo(vid.id);
                                              await loadHierarchy();
                                            }}
                                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                                            title="Archive video"
                                          >
                                            <Archive className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      )}
                                      {isAdmin && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteTarget({
                                              type: 'lesson',
                                              id: lesson.id,
                                              title: lesson.title,
                                              courseTitle: c.title,
                                            })
                                          }
                                          aria-label={`Delete lesson ${lesson.title}`}
                                          title={`Delete lesson ${lesson.title}`}
                                          className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center justify-center"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Upload / YouTube Modal */}
      {activeLessonForVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
              <div>
                <h4 className="font-serif text-base font-bold text-[#243B5A]">
                  Attach Video: {activeLessonForVideo.title}
                </h4>
                <p className="text-[11px] text-[#525666]">
                  Lesson Requirement: {activeLessonForVideo.isRequired ? 'Required (Mandatory HLS Tracking)' : 'Optional Supplement'}
                </p>
              </div>
              <button type="button" onClick={() => setActiveLessonForVideo(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSourceMode('UPLOADED')}
                className={`flex-1 py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-2 ${
                  sourceMode === 'UPLOADED' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] border border-[#E9E4E5]'
                }`}
              >
                <Upload className="w-4 h-4" /> Direct Upload (MP4/MOV/WebM • Max 500MB)
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('YOUTUBE')}
                className={`flex-1 py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-2 ${
                  sourceMode === 'YOUTUBE' ? 'bg-[#A84F70] text-white' : 'bg-[#FFFCFA] border border-[#E9E4E5]'
                }`}
              >
                <Youtube className="w-4 h-4" /> Official YouTube API (Optional Only)
              </button>
            </div>

            {sourceMode === 'UPLOADED' ? (
              <form onSubmit={handleUploadDirectVideo} className="space-y-3">
                <input
                  type="text"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder="Video title"
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm"
                    onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                    className="p-2 rounded-xl border border-[#E9E4E5]"
                  />
                  <select
                    value={defaultAudioLang}
                    onChange={(e) => setDefaultAudioLang(e.target.value)}
                    className="p-2 rounded-xl border border-[#E9E4E5]"
                  >
                    <option value="en">Default Audio: English (en)</option>
                    <option value="hi">Default Audio: Hindi (hi)</option>
                    <option value="ta">Default Audio: Tamil (ta)</option>
                  </select>
                </div>
                {submittingVideo && (
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div className="bg-[#A84F70] h-full transition-all" style={{ width: `${uploadProgressPct}%` }} />
                  </div>
                )}
                {uploadModalError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                    {uploadModalError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={!videoFile || submittingVideo}
                  className="w-full py-2.5 rounded-xl bg-[#243B5A] text-white font-bold disabled:opacity-50"
                >
                  {submittingVideo ? `Uploading (${uploadProgressPct}%)...` : 'Upload Video & Queue HLS Transcode'}
                </button>
              </form>
            ) : activeLessonForVideo.isRequired ? (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
                <div className="font-bold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Strict Tracking Policy Enforced</span>
                </div>
                <p>
                  YouTube videos are ONLY permitted on optional lessons because external IFrames cannot guarantee tamper-proof 90% unique interval verification. Upload a CareerBridge video or mark this lesson Optional first.
                </p>
              </div>
            ) : (
              <form onSubmit={handleAttachYoutube} className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={youtubeUrl}
                    onChange={(e) => {
                      setYoutubeUrl(e.target.value);
                      setYoutubeValidation(null);
                      setYoutubeModalError(null);
                    }}
                    placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                    className="flex-1 p-2.5 rounded-xl border border-[#E9E4E5]"
                  />
                  <button
                    type="button"
                    disabled={!youtubeUrl.trim() || validatingYoutube}
                    onClick={handleValidateYoutube}
                    className="px-4 py-2 rounded-xl bg-[#243B5A] text-white font-bold disabled:opacity-50"
                  >
                    {validatingYoutube ? 'Fetching...' : 'Validate & Preview'}
                  </button>
                </div>

                {youtubeModalError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                    {youtubeModalError}
                  </div>
                )}

                {youtubeValidation && (
                  <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
                    <div className="flex flex-col sm:flex-row gap-3 items-start">
                      {youtubeValidation.thumbnailUrl && (
                        <img
                          src={youtubeValidation.thumbnailUrl}
                          alt={youtubeValidation.title || 'YouTube preview'}
                          className="w-36 h-20 object-cover rounded-xl border border-[#E9E4E5] shrink-0"
                        />
                      )}
                      <div className="flex-1 space-y-1">
                        <div className="font-bold text-[#243B5A] text-sm leading-snug">
                          {youtubeValidation.title || activeLessonForVideo.title}
                        </div>
                        <div className="text-[11px] text-[#525666] flex flex-wrap gap-2">
                          {youtubeValidation.channelTitle && <span>Channel: <strong>{youtubeValidation.channelTitle}</strong></span>}
                          <span>Duration: <strong>{youtubeValidation.durationFormatted || `${youtubeValidation.durationSeconds || 0}s`}</strong></span>
                          {youtubeValidation.viewCount != null && (
                            <span>Views: <strong>{Number(youtubeValidation.viewCount).toLocaleString()}</strong></span>
                          )}
                          <span>Status: <strong>{youtubeValidation.validationStatus}</strong></span>
                        </div>
                        <div className="text-[10px] text-[#525666]">
                          Video ID: {youtubeValidation.externalVideoId} • Will be saved as DRAFT until explicitly published.
                        </div>
                      </div>
                    </div>
                    {youtubeValidation.warning && (
                      <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                        {youtubeValidation.warning}
                      </div>
                    )}
                    <YouTubeOptionalPlayer
                      externalVideoId={youtubeValidation.externalVideoId}
                      title={youtubeValidation.title || activeLessonForVideo.title}
                      previewOnly={true}
                      onValidationResult={(res) => setIframeVerified(res.ready)}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!youtubeValidation || submittingVideo}
                  className="w-full py-2.5 rounded-xl bg-[#A84F70] text-white font-bold disabled:opacity-50"
                >
                  {submittingVideo ? 'Saving...' : 'Confirm & Save Optional YouTube Video (Draft)'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Multi-Language Audio & Subtitle Track Modal */}
      {trackVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
              <h4 className="font-serif text-base font-bold text-[#243B5A]">
                Audio & Subtitle Tracks — {trackVideo.title}
              </h4>
              <button type="button" onClick={() => setTrackVideo(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {trackVideo.sourceType === 'UPLOADED' && (
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
                <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-[#A84F70]" />
                  Upload Additional Language Audio Track (MP3/AAC/M4A/WAV)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input type="file" accept=".mp3,.aac,.m4a,.wav,.ogg" onChange={(e) => setAudioFile(e.target.files?.[0] || null)} />
                  <input type="text" value={audioLangCode} onChange={(e) => setAudioLangCode(e.target.value)} placeholder="Code (hi)" className="p-2 rounded-xl border border-[#E9E4E5]" />
                  <input type="text" value={audioLangLabel} onChange={(e) => setAudioLangLabel(e.target.value)} placeholder="Label (Hindi)" className="p-2 rounded-xl border border-[#E9E4E5]" />
                </div>
                <button
                  type="button"
                  disabled={!audioFile}
                  onClick={async () => {
                    if (!audioFile) return;
                    await api.uploadAdminVideoAudioTrack(trackVideo.id, audioFile, audioLangCode, audioLangLabel);
                    const updated = await api.getAdminVideoStatus(trackVideo.id);
                    setTrackVideo(updated.video);
                    setAudioFile(null);
                    await loadHierarchy();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#243B5A] text-white font-bold disabled:opacity-50"
                >
                  Upload Audio Track
                </button>
                <div className="space-y-1">
                  {(trackVideo.audioTracks || []).map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between p-2 rounded-xl bg-white border border-[#E9E4E5]">
                      <span>{t.languageLabel} ({t.languageCode})</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteAdminVideoAudioTrack(t.id);
                          const updated = await api.getAdminVideoStatus(trackVideo.id);
                          setTrackVideo(updated.video);
                          await loadHierarchy();
                        }}
                        className="text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
              <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                <Subtitles className="w-4 h-4 text-[#A84F70]" />
                Upload Subtitles (.srt / .vtt) & Searchable Transcript
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="file" accept=".srt,.vtt" onChange={(e) => setSubFile(e.target.files?.[0] || null)} />
                <input type="text" value={subLangCode} onChange={(e) => setSubLangCode(e.target.value)} placeholder="Code (en)" className="p-2 rounded-xl border border-[#E9E4E5]" />
                <input type="text" value={subLangLabel} onChange={(e) => setSubLangLabel(e.target.value)} placeholder="Label (English)" className="p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <textarea
                rows={3}
                value={subRawText}
                onChange={(e) => setSubRawText(e.target.value)}
                placeholder="Or paste SRT / WebVTT cues directly..."
                className="w-full p-2 rounded-xl border border-[#E9E4E5]"
              />
              <button
                type="button"
                disabled={!subFile && !subRawText.trim()}
                onClick={async () => {
                  await api.uploadAdminVideoSubtitleTrack(trackVideo.id, {
                    file: subFile || undefined,
                    rawContent: subRawText || undefined,
                    languageCode: subLangCode,
                    languageLabel: subLangLabel,
                    isDefault: true,
                  });
                  const updated = await api.getAdminVideoStatus(trackVideo.id);
                  setTrackVideo(updated.video);
                  setSubFile(null);
                  setSubRawText('');
                  await loadHierarchy();
                }}
                className="px-4 py-2 rounded-xl bg-[#A84F70] text-white font-bold disabled:opacity-50"
              >
                Save Subtitle & Generate Transcript
              </button>
              <div className="space-y-1">
                {(trackVideo.subtitleTracks || []).map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between p-2 rounded-xl bg-white border border-[#E9E4E5]">
                    <span>{s.languageLabel} ({s.languageCode}) • {s.sourceFormat}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteAdminVideoSubtitleTrack(s.id);
                        const updated = await api.getAdminVideoStatus(trackVideo.id);
                        setTrackVideo(updated.video);
                        await loadHierarchy();
                      }}
                      className="text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Live Preview Modal */}
      {previewVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-5xl bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
              <h4 className="font-serif text-base font-bold text-[#243B5A]">
                Admin Preview: {previewVideo.title}
              </h4>
              <button type="button" onClick={() => setPreviewVideo(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {previewVideo.sourceType === 'UPLOADED' && previewVideo.previewStreamUrl ? (
              <ControlledHlsVideoPlayer
                videoId={previewVideo.id}
                title={previewVideo.title}
                hlsManifestUrl={previewVideo.previewStreamUrl}
                thumbnailUrl={previewVideo.thumbnailUrl}
                durationSeconds={previewVideo.durationSeconds || 0}
                availableQualities={previewVideo.availableQualities}
                audioTracks={previewVideo.audioTracks || []}
                subtitleTracks={previewVideo.subtitleTracks || []}
                previewMode={true}
              />
            ) : previewVideo.sourceType === 'YOUTUBE' && previewVideo.externalVideoId ? (
              <YouTubeOptionalPlayer
                externalVideoId={previewVideo.externalVideoId}
                title={previewVideo.title}
                previewOnly={true}
              />
            ) : (
              <div className="p-6 text-xs text-rose-700 bg-rose-50 rounded-2xl">
                Video is not ready for preview (Status: {previewVideo.processingStatus}).
              </div>
            )}
          </div>
        </div>
      )}

      {/* Practice Quiz Question Modal */}
      {practiceModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
              <h4 className="font-serif text-base font-bold text-[#243B5A]">
                Post-Module Practice Questions — {practiceModule.title}
              </h4>
              <button type="button" onClick={() => setPracticeModule(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[#525666]">
              These questions remain locked for learners until every required video lesson in this module reaches ≥90% unique completion.
            </p>
            <form onSubmit={handleAddPracticeQuestion} className="space-y-2.5 p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <input
                type="text"
                required
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="Question prompt..."
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white"
              />
              <div className="grid grid-cols-2 gap-2">
                {qOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="correctIdx"
                      checked={qCorrectIdx === idx}
                      onChange={() => setQCorrectIdx(idx)}
                      title="Mark as correct option"
                    />
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const copy = [...qOptions];
                        copy[idx] = e.target.value;
                        setQOptions(copy);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 p-2 rounded-xl border border-[#E9E4E5] bg-white"
                    />
                  </div>
                ))}
              </div>
              <input
                type="text"
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                placeholder="Explanation shown after submission..."
                className="w-full p-2 rounded-xl border border-[#E9E4E5] bg-white"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#243B5A] text-white font-bold">
                Add Practice Question
              </button>
            </form>
            <div className="space-y-2">
              {practiceQuestions.map((q, i) => (
                <div key={q.id} className="p-3 rounded-xl border border-[#E9E4E5] flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#243B5A]">Q{i + 1}. {q.questionText}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteAdminModulePracticeQuestion(q.id);
                      const res = await api.listAdminModulePracticeQuestions(practiceModule.id);
                      setPracticeQuestions(res.questions || []);
                      await loadHierarchy();
                    }}
                    className="text-rose-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeLessonForLinks && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-links-modal-title"
        >
          <div className="w-full max-w-xl bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
              <div>
                <h4 id="lesson-links-modal-title" className="font-serif text-base font-bold text-[#243B5A]">
                  Tutorial & Resource Links — {activeLessonForLinks.title}
                </h4>
                <p className="text-[11px] text-[#525666]">
                  Attach YouTube tutorials, SQLBolt exercises, documentation, and external learning guides (HTTP/HTTPS only).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveLessonForLinks(null)}
                aria-label="Close tutorial links dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {linkModalError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">{linkModalError}</div>
            )}

            <form onSubmit={handleSaveLessonLink} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
              <div className="font-bold text-[#243B5A]">
                {linkForm.id ? 'Edit Tutorial Link' : 'Add Tutorial / Resource Link'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Resource Title</label>
                  <input
                    type="text"
                    value={linkForm.title}
                    onChange={(e) => setLinkForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. SQLBolt SELECT Queries Practice"
                    className="w-full p-2 rounded-xl border border-[#E9E4E5] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Resource Type</label>
                  <select
                    value={linkForm.resourceType}
                    onChange={(e) => setLinkForm((prev) => ({ ...prev, resourceType: e.target.value as any }))}
                    className="w-full p-2 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                  >
                    <option value="VIDEO">Video</option>
                    <option value="DOCUMENTATION">Documentation</option>
                    <option value="INTERACTIVE_EXERCISE">Interactive Exercise</option>
                    <option value="EXTERNAL_TUTORIAL">External Tutorial</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Resource URL (https:// or http://)</label>
                <input
                  type="url"
                  value={linkForm.url}
                  onChange={(e) => setLinkForm((prev) => ({ ...prev, url: e.target.value }))}
                  placeholder="https://sqlbolt.com/lesson/select_queries_introduction"
                  className="w-full p-2 rounded-xl border border-[#E9E4E5] bg-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                {linkForm.id && (
                  <button
                    type="button"
                    onClick={() => setLinkForm({ title: '', url: '', resourceType: 'EXTERNAL_TUTORIAL' })}
                    className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-[#525666] font-bold"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingLink}
                  className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold disabled:opacity-50"
                >
                  {savingLink ? 'Saving...' : linkForm.id ? 'Update Link' : 'Add Link'}
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <div className="font-bold text-[#243B5A]">Saved Tutorial Links ({lessonLinks.length})</div>
              {lessonLinks.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-[#E9E4E5] text-[#525666]">
                  No tutorial links attached yet.
                </div>
              ) : (
                lessonLinks.map((lnk) => {
                  const safeUrl = getSafeExternalUrl(lnk.url);
                  return (
                    <div
                      key={lnk.id}
                      className="p-3 rounded-xl border border-[#E9E4E5] bg-white flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                            {formatLessonResourceTypeLabel(lnk.resourceType)}
                          </span>
                          <span className="font-bold text-[#243B5A]">{lnk.title}</span>
                        </div>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] text-[#A84F70] hover:text-[#243B5A] underline break-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A84F70] rounded relative z-10 pointer-events-auto"
                          >
                            <span>{safeUrl}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-rose-700">Invalid / blocked URL</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setLinkForm({
                              id: lnk.id,
                              title: lnk.title,
                              url: lnk.url,
                              resourceType: lnk.resourceType || 'EXTERNAL_TUTORIAL',
                            })
                          }
                          aria-label={`Edit link ${lnk.title}`}
                          className="p-1.5 rounded-lg border border-[#E9E4E5] text-[#243B5A] hover:bg-slate-50"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLessonLink(lnk.id)}
                          aria-label={`Delete link ${lnk.title}`}
                          className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveCourseEdit} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 border border-[#E9E4E5] shadow-xl text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">Edit Structured Course</h4>
              <button type="button" onClick={() => setEditingCourse(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Course Title</label>
              <input
                type="text"
                required
                value={editingCourse.title}
                onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Difficulty</label>
                <select
                  aria-label="Edit course difficulty"
                  value={editingCourse.difficulty}
                  onChange={(e) => setEditingCourse({ ...editingCourse, difficulty: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Easy">Easy</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Expert">Expert</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Duration</label>
                <input
                  type="text"
                  value={editingCourse.duration}
                  onChange={(e) => setEditingCourse({ ...editingCourse, duration: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Description</label>
              <textarea
                rows={3}
                value={editingCourse.description}
                onChange={(e) => setEditingCourse({ ...editingCourse, description: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingCourse(null)} className="px-4 py-2 rounded-xl border border-[#E9E4E5] font-bold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#243B5A] text-white font-bold">
                Save Course Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {assignmentModalModule && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveAssignmentConfig} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 border border-[#E9E4E5] shadow-xl text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-3">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">
                Module Assignment & Verified Passport Threshold
              </h4>
              <button type="button" onClick={() => setAssignmentModalModule(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Assignment Title</label>
              <input
                type="text"
                required
                value={assignmentForm.assignmentTitle}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, assignmentTitle: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Assessment Type</label>
                <select
                  value={assignmentForm.assignmentType}
                  onChange={(e) => setAssignmentForm({ ...assignmentForm, assignmentType: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white"
                >
                  <option value="QUIZ">Multiple-Choice Quiz</option>
                  <option value="PRACTICAL">Written / Practical Submission</option>
                  <option value="PROJECT">Capstone Project</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Passing Score (%)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={assignmentForm.passingQuizScore}
                  onChange={(e) => setAssignmentForm({ ...assignmentForm, passingQuizScore: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold text-[#243B5A]">
              <input
                type="checkbox"
                checked={assignmentForm.assignmentRequired}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, assignmentRequired: e.target.checked })}
              />
              <span>Required for module/course completion & auto Verified Passport generation</span>
            </label>
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Instructions</label>
              <textarea
                rows={3}
                value={assignmentForm.assignmentInstructions}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, assignmentInstructions: e.target.value })}
                placeholder="Instructions or grading criteria..."
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssignmentModalModule(null)} className="px-4 py-2 rounded-xl border border-[#E9E4E5] font-bold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#A84F70] text-white font-bold">
                Save Assignment Config
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDeleteTarget && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-learning-title"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 border border-[#E9E4E5] shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h4 id="confirm-delete-learning-title" className="font-serif font-bold text-base text-[#243B5A]">
                  {confirmDeleteTarget.type === 'course' ? 'Delete Course' : 'Delete Lesson'}
                </h4>
              </div>
              <button
                type="button"
                disabled={deletingTarget}
                onClick={() => setConfirmDeleteTarget(null)}
                aria-label="Close confirmation dialog"
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#525666] leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <strong className="text-[#243B5A]">{confirmDeleteTarget.title}</strong>?
              {confirmDeleteTarget.type === 'course'
                ? ' All modules, lessons, uploaded videos, tracks, practice questions, and learner progress inside this course will also be removed.'
                : ` Only this lesson and its attached video/progress will be removed; "${confirmDeleteTarget.courseTitle || 'the parent course'}" and other lessons will remain intact.`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingTarget}
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingTarget}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingTarget
                  ? 'Deleting...'
                  : confirmDeleteTarget.type === 'course'
                  ? 'Confirm Delete Course'
                  : 'Confirm Delete Lesson'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
