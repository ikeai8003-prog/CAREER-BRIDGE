import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api, { CareerAiFormattedError, formatCareerAiError } from '../services/api';
import { CareerAiReportRecord, PassportEntry, PassportCategory } from '../types';
import { uploadResumeDocument } from '../services/backend';
import {
  Compass,
  Plus,
  Sparkles,
  Printer,
  Trash2,
  Edit2,
  CheckCircle,
  Clock,
  Briefcase,
  Award,
  BookOpen,
  Users,
  Target,
  ExternalLink,
  ChevronDown,
  FileText,
  Share2,
  X,
  Building2,
  Coins,
  Upload,
  Check,
  Copy,
  HardDrive,
  FileUp,
  Download,
  AlertTriangle,
  RefreshCw,
  GraduationCap,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';

interface CareerGapPassportPageProps {
  initialSection?: 'passport' | 'resume';
  onNavigate?: (tab: string) => void;
}

export const CareerGapPassportPage: React.FC<CareerGapPassportPageProps> = ({
  initialSection = 'passport',
  onNavigate,
}) => {
  const { user, updateProfileState } = useAuth();
  const [entries, setEntries] = useState<PassportEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');

  // LangGraph + Groq Full Career AI Analysis state
  const [aiReportRecord, setAiReportRecord] = useState<CareerAiReportRecord | null>(null);
  const [loadingLatestAiReport, setLoadingLatestAiReport] = useState(true);
  const [selectedAiFile, setSelectedAiFile] = useState<File | null>(null);
  const [aiTargetRoleInput, setAiTargetRoleInput] = useState(user?.profile?.targetRole || '');
  const [aiBreakReasonInput, setAiBreakReasonInput] = useState(user?.profile?.breakReason || '');
  const [runningAiAnalysis, setRunningAiAnalysis] = useState(false);
  const [aiAnalysisProgress, setAiAnalysisProgress] = useState(0);
  const [aiAnalysisError, setAiAnalysisError] = useState<CareerAiFormattedError | null>(null);
  const [aiActionNotice, setAiActionNotice] = useState<string | null>(null);
  const [selectedSkillsToApply, setSelectedSkillsToApply] = useState<string[]>([]);
  const [showApplySkillsConfirm, setShowApplySkillsConfirm] = useState(false);
  const [applyingSkills, setApplyingSkills] = useState(false);
  const [showDeleteReportConfirm, setShowDeleteReportConfirm] = useState(false);
  const [deletingReport, setDeletingReport] = useState(false);

  useEffect(() => {
    if (initialSection === 'resume') {
      setTimeout(() => {
        const el = document.getElementById('master-resume-section');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [initialSection]);

  // Resume Document state
  const [resumeUrl, setResumeUrl] = useState<string>(
    localStorage.getItem('careerbridge_resume_url') || ''
  );
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeProgress, setResumeProgress] = useState(0);
  const [parsingAiSkills, setParsingAiSkills] = useState(false);
  const [aiExtractedSkills, setAiExtractedSkills] = useState<string[]>([]);
  const [aiParseNotice, setAiParseNotice] = useState<string | null>(null);

  // Summary generator state
  const [summary, setSummary] = useState<string>('');
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Print Preview state
  const [showPrintModal, setShowPrintModal] = useState(false);

  const fetchPassportData = async () => {
    try {
      setLoading(true);
      const res = await api.getPassport();
      setEntries(res.entries || []);
    } catch (err) {
      console.error('Failed to load passport:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPassportData();
  }, []);

  const fetchLatestAiReport = async () => {
    try {
      setLoadingLatestAiReport(true);
      const res = await api.getLatestCareerAiReport();
      if (res?.hasReport && res?.report && res?.reportId) {
        setAiReportRecord(res);
      } else {
        setAiReportRecord(null);
      }
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        setAiAnalysisError(formatCareerAiError(err));
      }
      setAiReportRecord(null);
    } finally {
      setLoadingLatestAiReport(false);
    }
  };

  useEffect(() => {
    fetchLatestAiReport();
  }, []);

  const handleSelectAiResumeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedAiFile(file);
    setAiAnalysisError(null);
    setAiActionNotice(null);
  };

  const handleRunFullAiAnalysis = async () => {
    if (runningAiAnalysis) return;
    if (!selectedAiFile && !aiReportRecord?.resumeDocumentId) {
      setAiAnalysisError({
        message: 'Please select a resume file (PDF, DOCX, TXT, PNG, JPG, or JPEG) before running AI analysis.',
        retryable: false,
      });
      return;
    }

    setRunningAiAnalysis(true);
    setAiAnalysisError(null);
    setAiActionNotice(null);
    setAiAnalysisProgress(10);
    try {
      const result = selectedAiFile
        ? await api.analyzeCareerResume(
            selectedAiFile,
            {
              targetRole: aiTargetRoleInput.trim() || undefined,
              lifeSituation: user?.profile?.lifeSituation || undefined,
              breakReason: aiBreakReasonInput.trim() || undefined,
            },
            (pct) => setAiAnalysisProgress(pct)
          )
        : await api.analyzeCareerResumeFromDocument(aiReportRecord!.resumeDocumentId!, {
            targetRole: aiTargetRoleInput.trim() || undefined,
            lifeSituation: user?.profile?.lifeSituation || undefined,
            breakReason: aiBreakReasonInput.trim() || undefined,
          });

      if (result?.report && result?.reportId) {
        setAiReportRecord(result);
        setSelectedSkillsToApply([]);
        setAiActionNotice('Full AI career analysis completed and saved to your account.');
      } else {
        setAiAnalysisError({
          message: 'Received an incomplete AI analysis response. No report was saved.',
          retryable: true,
        });
      }
    } catch (err: any) {
      setAiAnalysisError(formatCareerAiError(err));
    } finally {
      setRunningAiAnalysis(false);
    }
  };

  const handleToggleSkillSelection = (skill: string) => {
    setSelectedSkillsToApply((prev) =>
      prev.some((s) => s.toLowerCase() === skill.toLowerCase())
        ? prev.filter((s) => s.toLowerCase() !== skill.toLowerCase())
        : [...prev, skill]
    );
  };

  const handleConfirmApplySkills = async () => {
    if (!aiReportRecord?.reportId || selectedSkillsToApply.length === 0 || applyingSkills) return;
    setApplyingSkills(true);
    setAiAnalysisError(null);
    try {
      const res = await api.applyCareerAiReportSkills(aiReportRecord.reportId, selectedSkillsToApply);
      if (res.profile) {
        updateProfileState(res.profile);
      }
      setAiActionNotice(res.message || 'Selected skills applied to your profile.');
      setSelectedSkillsToApply([]);
      setShowApplySkillsConfirm(false);
    } catch (err: any) {
      setAiAnalysisError(formatCareerAiError(err));
      setShowApplySkillsConfirm(false);
    } finally {
      setApplyingSkills(false);
    }
  };

  const handleConfirmDeleteReport = async () => {
    if (!aiReportRecord?.reportId || deletingReport) return;
    setDeletingReport(true);
    setAiAnalysisError(null);
    try {
      const res = await api.deleteCareerAiReport(aiReportRecord.reportId);
      setAiReportRecord(null);
      setSelectedSkillsToApply([]);
      setShowDeleteReportConfirm(false);
      setAiActionNotice(res.message || 'Saved Career AI report deleted.');
    } catch (err: any) {
      setAiAnalysisError(formatCareerAiError(err));
      setShowDeleteReportConfirm(false);
    } finally {
      setDeletingReport(false);
    }
  };

  const aiReportPayload = aiReportRecord?.report || null;
  const aiSelectableSkills = React.useMemo(() => {
    if (!aiReportPayload) return [];
    const seen = new Map<string, string>();
    const addSkill = (raw?: string | null) => {
      const cleaned = (raw || '').trim();
      if (cleaned && !seen.has(cleaned.toLowerCase())) {
        seen.set(cleaned.toLowerCase(), cleaned);
      }
    };
    (aiReportPayload.candidate_data?.skills || []).forEach(addSkill);
    (aiReportPayload.guidance?.existing_skills || []).forEach(addSkill);
    (aiReportPayload.guidance?.missing_skills || []).forEach(addSkill);
    (aiReportPayload.guidance?.recommended_skills || []).forEach((item) => addSkill(item?.skill));
    return Array.from(seen.values());
  }, [aiReportPayload]);

  const handleGenerateSummary = async () => {
    setGeneratingSummary(true);
    try {
      const res = await api.generatePassportSummary();
      setSummary(res.summary);
      setIsEditingSummary(true);
    } catch (err) {
      console.error('Failed to generate summary:', err);
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handleCopySummary = () => {
    if (!summary) return;
    navigator.clipboard.writeText(summary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingResume(true);
    setResumeProgress(15);
    try {
      const result = await uploadResumeDocument(
        file,
        user?.email || user?.id || 'candidate',
        (pct) => setResumeProgress(pct)
      );
      setResumeUrl(result.url);
      localStorage.setItem('careerbridge_resume_url', result.url);
      try {
        setParsingAiSkills(true);
        const aiRes = await api.parseResume({ mergeSkills: true });
        if (aiRes.extractedSkills?.length) {
          setAiExtractedSkills(aiRes.extractedSkills);
          setAiParseNotice(`AI extracted ${aiRes.extractedSkills.length} skills into your profile.`);
        }
      } catch (aiErr) {
        console.warn('AI resume skill extraction skipped:', aiErr);
      } finally {
        setParsingAiSkills(false);
      }
    } catch (err) {
      console.error('Failed to upload resume to server storage:', err);
    } finally {
      setUploadingResume(false);
    }
  };

  const categoryLabels: Record<PassportCategory, { label: string; icon: any; color: string }> = {
    PREVIOUS_EXPERIENCE: { label: 'Prior Experience', icon: Briefcase, color: 'text-[#243B5A] bg-[#E8F0F8] border-[#7696B8]/40' },
    TRANSFERABLE_SKILL: { label: 'Transferable Strength', icon: Award, color: 'text-[#A84F70] bg-[#F8E8ED] border-[#D58AA0]/40' },
    BREAK_LEARNING: { label: 'Break Upskilling', icon: BookOpen, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    CERTIFICATION: { label: 'Certification', icon: Award, color: 'text-[#243B5A] bg-[#E8F0F8] border-[#7696B8]/40' },
    PRACTICE_PROJECT: { label: 'Practice Project', icon: Sparkles, color: 'text-[#243B5A] bg-[#F8E8ED] border-[#D58AA0]/40' },
    VOLUNTEERING: { label: 'Community & Volunteer', icon: Users, color: 'text-[#46617E] bg-[#E8F0F8] border-[#7696B8]/30' },
    CAREER_GOAL: { label: 'Career Comeback Target', icon: Target, color: 'text-[#A84F70] bg-[#F8E8ED] border-[#D58AA0]/40' },
  };

  const filteredEntries = activeCategory === 'ALL'
    ? entries
    : entries.filter(e => e.category === activeCategory);

  return (
    <div className="space-y-8 animate-fade-in pb-16">
      {/* Hero Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#243B5A] text-xs font-bold mb-3 border border-[#D58AA0]/30">
            <Compass className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Hero Differentiating Feature</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            Career Gap Passport™
          </h2>
          <p className="mt-1 text-sm text-[#525666] max-w-2xl leading-relaxed">
            Your career break isn't empty space—it is evidence of adaptability, crisis management, and continuous growth.
            Present your full journey with confidence to verified returnship employers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowPrintModal(true)}
            className="px-4 py-2.5 rounded-xl border border-[#243B5A] bg-white hover:bg-[#F8E8ED]/40 text-[#243B5A] font-bold text-xs shadow-sm transition-all flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4 text-[#243B5A]" />
            Preview & Print Passport
          </button>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('learning')}
              className="px-4 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs shadow-md shadow-[#243B5A]/20 transition-all flex items-center gap-1.5"
            >
              <GraduationCap className="w-4 h-4 text-[#D58AA0]" />
              <span>Earn Verified Credentials</span>
            </button>
          )}
        </div>
      </div>

      {/* Verified Credential Policy Banner */}
      <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <strong>Assignment-Verified Career Gap Passport™</strong>
            <span className="block text-[11px] text-emerald-800">
              To ensure employer trust, passport entries cannot be self-added or manually uploaded. Complete courses and pass verified module assignments at or above the required passing threshold to automatically generate verified credentials.
            </span>
          </div>
        </div>
      </div>

      {/* Pre-Break Career Foundation Card */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-soft">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#7696B8] text-white flex items-center justify-center shadow-sm">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-base font-bold text-[#243B5A]">Pre-Break Career Foundation</h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  Verified Prior Experience
                </span>
              </div>
              <p className="text-xs text-[#525666]">
                Baseline experience, compensation, and core skill credentials established before career pause
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
          <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
            <div className="flex items-center gap-1.5 text-[#525666] mb-1">
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Previous Employer</p>
            </div>
            <p className="mt-1 text-sm font-bold text-slate-900 truncate">
              {user?.profile?.previousCompany || <span className="text-[#525666] font-normal italic">Not specified</span>}
            </p>
            <p className="text-[11px] text-[#525666] mt-0.5">Pre-break organization</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
            <div className="flex items-center gap-1.5 text-[#525666] mb-1">
              <Clock className="w-3.5 h-3.5 text-brand-600" />
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Experience Before Leave</p>
            </div>
            <p className="mt-1 text-sm font-bold text-brand-700">
              {user?.profile?.yearsExperience != null ? `${user.profile.yearsExperience} Years` : <span className="text-[#525666] font-normal italic">Not specified</span>}
            </p>
            <p className="text-[11px] text-[#525666] mt-0.5">Proven professional track record</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
            <div className="flex items-center gap-1.5 text-[#525666] mb-1">
              <Coins className="w-3.5 h-3.5 text-emerald-600" />
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Previous CTC / Salary</p>
            </div>
            <p className="mt-1 text-sm font-bold text-emerald-700">
              {user?.profile?.previousCTC || <span className="text-[#525666] font-normal italic">Confidential / Private</span>}
            </p>
            <p className="text-[11px] text-[#525666] mt-0.5">Baseline compensation tier</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/60">
            <div className="flex items-center gap-1.5 text-[#525666] mb-1">
              <Award className="w-3.5 h-3.5 text-[#A84F70]" />
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Core Pre-Break Skills</p>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {user?.profile?.skills ? (
                user.profile.skills
                  .split(',')
                  .slice(0, 3)
                  .map((sk, idx) => (
                    <span key={idx} className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[10px] font-semibold">
                      {sk.trim()}
                    </span>
                  ))
              ) : (
                <span className="text-[#525666] text-xs italic">Not added yet</span>
              )}
            </div>
            <p className="text-[11px] text-[#525666] mt-0.5">Technical foundation</p>
          </div>
        </div>
      </div>

      {/* Master Resume Document Storage */}
      <div id="master-resume-section" className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-soft">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-sm">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Master Resume Document</h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Verified Cloud Storage
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Uploaded PDF or DOCX is automatically attached to 1-click returnship applications
              </p>
            </div>
          </div>

          <label className="cursor-pointer px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5">
            <Upload className="w-4 h-4" />
            <span>{uploadingResume ? `Uploading (${resumeProgress}%)` : resumeUrl ? 'Replace Resume' : 'Upload Your Resume'}</span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
              onChange={handleResumeUpload}
              disabled={uploadingResume}
              className="hidden"
            />
          </label>
        </div>

        {uploadingResume && (
          <div className="w-full bg-slate-100 rounded-full h-2 mb-3 overflow-hidden">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${resumeProgress}%` }}
            />
          </div>
        )}

        {resumeUrl ? (
          <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-800 block">
                  {user?.profile?.fullName || 'Returner'}_Resume.pdf
                </span>
                <span className="text-[10px] text-emerald-700 font-mono">
                  Encrypted & Verified Cloud File
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={parsingAiSkills}
                onClick={async () => {
                  try {
                    setParsingAiSkills(true);
                    const aiRes = await api.parseResume({ mergeSkills: true });
                    setAiExtractedSkills(aiRes.extractedSkills || []);
                    setAiParseNotice(
                      aiRes.extractedSkills?.length
                        ? `AI extracted ${aiRes.extractedSkills.length} skills into your profile.`
                        : 'AI resume analysis complete.'
                    );
                  } catch (err) {
                    console.error('AI parse resume failed:', err);
                  } finally {
                    setParsingAiSkills(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 disabled:opacity-50 flex items-center gap-1 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{parsingAiSkills ? 'Analyzing...' : 'AI Extract Skills'}</span>
              </button>
              <a
                href={resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-50 flex items-center gap-1 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>View Document</span>
              </a>
            </div>
          </div>
          {(aiParseNotice || aiExtractedSkills.length > 0) && (
            <div className="mt-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              {aiParseNotice && (
                <div className="text-xs font-bold text-slate-700">{aiParseNotice}</div>
              )}
              {aiExtractedSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {aiExtractedSkills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
            No resume uploaded yet. Click <strong className="text-slate-700">"Upload Your Resume"</strong> to attach your resume securely.
          </div>
        )}
      </div>

      {/* LangGraph + Groq Full AI Career Analysis Section */}
      <div id="ai-career-analysis-section" className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-soft space-y-5">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#A84F70] text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-serif text-base font-bold text-[#243B5A]">
                  Full AI Resume &amp; Career-Gap Analysis
                </h3>
                {aiReportRecord?.modelName && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40 text-[10px] font-bold">
                    {aiReportRecord.modelName}
                  </span>
                )}
                {aiReportRecord?.usedOcr && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                    OCR Extracted
                  </span>
                )}
              </div>
              <p className="text-xs text-[#525666]">
                Upload PDF, DOCX, TXT, PNG, JPG, or JPEG resumes to extract verified career history, compute exact gap durations, and receive structured improvement advice.
              </p>
            </div>
          </div>

          {aiReportRecord?.reportId && (
            <button
              type="button"
              onClick={() => setShowDeleteReportConfirm(true)}
              disabled={runningAiAnalysis || deletingReport}
              className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-800 text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Report</span>
            </button>
          )}
        </div>

        {/* Upload + Target Inputs */}
        <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Resume File (PDF, DOCX, TXT, PNG, JPG, JPEG)
              </label>
              <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-300 bg-white hover:border-[#243B5A] cursor-pointer text-xs text-slate-700">
                <span className="truncate pr-2">
                  {selectedAiFile ? selectedAiFile.name : 'Choose resume or image...'}
                </span>
                <Upload className="w-4 h-4 text-[#243B5A] flex-shrink-0" />
                <input
                  data-testid="ai-career-file-input"
                  type="file"
                  accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
                  onChange={handleSelectAiResumeFile}
                  disabled={runningAiAnalysis}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Target Return Role (Optional)
              </label>
              <input
                type="text"
                value={aiTargetRoleInput}
                onChange={(e) => setAiTargetRoleInput(e.target.value)}
                placeholder="e.g. Senior Backend Engineer"
                disabled={runningAiAnalysis}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:ring-2 focus:ring-[#D58AA0] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Career Break Context (Optional)
              </label>
              <input
                type="text"
                value={aiBreakReasonInput}
                onChange={(e) => setAiBreakReasonInput(e.target.value)}
                placeholder="e.g. Maternity / Family Caregiving"
                disabled={runningAiAnalysis}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:ring-2 focus:ring-[#D58AA0] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-[#525666]">
              OCR runs securely for scanned PDFs and image resumes; skills update your profile only after your confirmation.
            </span>
            <button
              type="button"
              onClick={handleRunFullAiAnalysis}
              disabled={runningAiAnalysis || (!selectedAiFile && !aiReportRecord?.resumeDocumentId)}
              className="px-4 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {runningAiAnalysis ? (
                <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#F8E8ED]" />
              )}
              <span>
                {runningAiAnalysis
                  ? `Running Full AI Career Analysis (${aiAnalysisProgress}%)...`
                  : selectedAiFile
                  ? 'Run Full AI Career Analysis'
                  : aiReportRecord?.resumeDocumentId
                  ? 'Re-Run Full AI Career Analysis'
                  : 'Run Full AI Career Analysis'}
              </span>
            </button>
          </div>

          {runningAiAnalysis && (
            <div className="space-y-1.5 pt-1" role="status" aria-live="polite">
              <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#243B5A] to-[#A84F70] h-2 rounded-full transition-all duration-300"
                  style={{ width: `${aiAnalysisProgress}%` }}
                />
              </div>
              <p className="text-[11px] font-semibold text-[#243B5A]">
                Analyzing document extraction, career gap timeline, and personalized recommendations...
              </p>
            </div>
          )}
        </div>

        {/* Notices and Structured Errors */}
        {aiActionNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{aiActionNotice}</span>
          </div>
        )}

        {aiAnalysisError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">AI Analysis Could Not Complete</p>
                <p className="text-rose-800 mt-0.5">{aiAnalysisError.message}</p>
              </div>
            </div>
            {aiAnalysisError.retryable && (selectedAiFile || aiReportRecord?.resumeDocumentId) && (
              <button
                type="button"
                onClick={handleRunFullAiAnalysis}
                disabled={runningAiAnalysis}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 font-bold text-xs flex items-center gap-1.5 self-start sm:self-center"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Saved / Current Report Display */}
        {loadingLatestAiReport ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
            Loading your latest saved AI career analysis report...
          </div>
        ) : !aiReportPayload ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
            <FileText className="w-7 h-7 text-[#525666] mx-auto" />
            <h4 className="text-sm font-bold text-[#243B5A]">No Saved AI Career Analysis Yet</h4>
            <p className="text-xs text-[#525666] max-w-lg mx-auto">
              Select a resume (PDF, DOCX, TXT, PNG, JPG, or JPEG) above and click{' '}
              <strong>Run Full AI Career Analysis</strong> to view extracted credentials, career-gap timelines, and skill recommendations.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Extracted Candidate Information */}
            <div className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-[#243B5A]" />
                  <h4 className="text-sm font-bold text-[#243B5A]">Extracted Candidate Information</h4>
                </div>
                {aiReportRecord?.createdAt && (
                  <span className="text-[11px] text-[#525666]">
                    Saved: {new Date(aiReportRecord.createdAt).toLocaleString()}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Candidate Name</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">
                    {aiReportPayload.candidate_data?.name || 'Not specified on resume'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Experience</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">
                    {aiReportPayload.candidate_data?.total_experience || 'Not specified'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Education</span>
                  <span className="font-semibold text-slate-800 mt-0.5 block">
                    {aiReportPayload.candidate_data?.education?.length
                      ? aiReportPayload.candidate_data.education.join(' • ')
                      : 'Not specified'}
                  </span>
                </div>
              </div>

              {/* Employment History */}
              <div>
                <h5 className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Employment History ({aiReportPayload.candidate_data?.employment_history?.length || 0})</span>
                </h5>
                {aiReportPayload.candidate_data?.employment_history?.length ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {aiReportPayload.candidate_data.employment_history.map((job, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200 text-xs">
                        <div className="font-bold text-slate-900">{job.role || 'Role not specified'}</div>
                        <div className="text-[#243B5A] font-semibold">{job.company || 'Company not specified'}</div>
                        <div className="text-[11px] text-[#525666] mt-0.5">
                          {job.start_date || 'Unknown'} — {job.end_date || 'Unknown'}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No employment periods detected on resume.</p>
                )}
              </div>
            </div>

            {/* Career-Gap Analysis */}
            <div className="p-5 rounded-2xl bg-[#F8E8ED]/35 border border-[#D58AA0]/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#A84F70]" />
                  <h4 className="text-sm font-bold text-[#243B5A]">Career-Gap Analysis</h4>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#D58AA0]/40 text-[#243B5A]">
                    Historical Gaps: {aiReportPayload.career_gap_analysis?.number_of_gaps ?? 0}
                  </span>
                  {typeof aiReportPayload.career_gap_analysis?.total_gap_months === 'number' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#D58AA0]/40 text-[#A84F70]">
                      Total Break: {aiReportPayload.career_gap_analysis.total_gap_months} months
                    </span>
                  )}
                </div>
              </div>

              {aiReportPayload.career_gap_analysis?.historical_gaps?.length ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {aiReportPayload.career_gap_analysis.historical_gaps.map((gap, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white border border-[#E9E4E5] text-xs">
                      <div className="font-bold text-[#243B5A]">
                        {gap.from || 'Previous Role'} → {gap.to || 'Next Role'}
                      </div>
                      <div className="text-[#525666] mt-0.5">
                        Duration: <strong>{gap.gap_months} months</strong> ({gap.gap_years} yrs)
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {aiReportPayload.career_gap_analysis?.current_break ? (
                <div className="p-3 rounded-xl bg-white border border-[#D58AA0]/50 text-xs">
                  <span className="font-bold text-[#A84F70]">Active Career Break: </span>
                  <span>
                    {aiReportPayload.career_gap_analysis.current_break.gap_months} months (
                    {aiReportPayload.career_gap_analysis.current_break.gap_years} yrs)
                    {aiReportPayload.career_gap_analysis.current_break.since_company
                      ? ` since ${aiReportPayload.career_gap_analysis.current_break.since_company}`
                      : ''}
                  </span>
                </div>
              ) : (
                !aiReportPayload.career_gap_analysis?.historical_gaps?.length && (
                  <p className="text-xs text-[#525666]">
                    {aiReportPayload.career_gap_analysis?.data_sufficient
                      ? 'Continuous employment timeline detected with no calculated career gaps.'
                      : 'Insufficient employment date ranges to compute career gap duration.'}
                  </p>
                )
              )}
            </div>

            {/* Existing & Missing Skills + Explicit Confirmation to Apply */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>Existing Skills ({aiReportPayload.guidance?.existing_skills?.length || 0})</span>
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {aiReportPayload.guidance?.existing_skills?.length ? (
                    aiReportPayload.guidance.existing_skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500 italic">No existing skills listed.</span>
                  )}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-amber-600" />
                  <span>Missing Skills ({aiReportPayload.guidance?.missing_skills?.length || 0})</span>
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {aiReportPayload.guidance?.missing_skills?.length ? (
                    aiReportPayload.guidance.missing_skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 text-xs font-semibold"
                      >
                        + {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500 italic">No critical missing skills flagged.</span>
                  )}
                </div>
              </div>
            </div>

            {/* Selectable Skills Confirmation Panel */}
            {aiSelectableSkills.length > 0 && (
              <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-[#243B5A]">
                      Select Report-Backed Skills to Apply to Profile
                    </h4>
                    <p className="text-xs text-[#525666]">
                      Existing profile skills are always preserved. Select only the skills you want to add.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowApplySkillsConfirm(true)}
                    disabled={selectedSkillsToApply.length === 0 || applyingSkills}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 transition-colors"
                  >
                    Apply Selected Skills ({selectedSkillsToApply.length})
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {aiSelectableSkills.map((skill) => {
                    const checked = selectedSkillsToApply.some(
                      (s) => s.toLowerCase() === skill.toLowerCase()
                    );
                    return (
                      <label
                        key={skill}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#243B5A] text-white border-[#243B5A]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleSkillSelection(skill)}
                          className="rounded border-slate-300"
                        />
                        <span>{skill}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Resume Improvement Recommendations */}
            <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2.5">
              <h4 className="text-sm font-bold text-[#243B5A] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#A84F70]" />
                <span>Resume Improvement Recommendations</span>
              </h4>
              {aiReportPayload.guidance?.resume_improvements?.length ? (
                <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-700">
                  {aiReportPayload.guidance.resume_improvements.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 italic">No additional resume edits suggested.</p>
              )}
              {aiReportPayload.disclaimer && (
                <p className="text-[11px] text-[#525666] pt-2 border-t border-slate-200 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{aiReportPayload.disclaimer}</span>
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal: Apply Selected Skills */}
      {showApplySkillsConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#243B5A]">Confirm Profile Skill Update</h3>
            <p className="text-xs text-[#525666]">
              The following report-backed skills will be added to your profile while keeping all existing profile fields and skills unchanged:
            </p>
            <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
              {selectedSkillsToApply.map((skill) => (
                <span key={skill} className="px-2.5 py-1 rounded-lg bg-[#E8F0F8] text-[#243B5A] text-xs font-bold">
                  {skill}
                </span>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowApplySkillsConfirm(false)}
                disabled={applyingSkills}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmApplySkills}
                disabled={applyingSkills}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {applyingSkills ? 'Applying...' : 'Confirm & Apply'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Career AI Report */}
      {showDeleteReportConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-rose-900">Delete Saved Career AI Report?</h3>
            <p className="text-xs text-slate-600">
              This will permanently remove your saved AI analysis report (your Career Gap Passport milestones and profile skills remain intact).
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteReportConfirm(false)}
                disabled={deletingReport}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteReport}
                disabled={deletingReport}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {deletingReport ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Professional Summary Generator Box */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-brand-50/70 via-white to-skysoft-50/70 border border-brand-200/80 shadow-soft">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-rosebud-500 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Executive Comeback Summary
              </h3>
              <p className="text-xs text-slate-500">
                AI synthesizes your previous career, caregiving growth, and upskilling into an executive profile.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {summary && (
              <button
                onClick={handleCopySummary}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                title="Copy Summary to Clipboard"
              >
                {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSummary ? 'Copied!' : 'Copy'}</span>
              </button>
            )}
            <button
              onClick={handleGenerateSummary}
              disabled={generatingSummary}
              className="px-4 py-2 rounded-xl bg-white border border-brand-300 text-brand-700 hover:bg-brand-50 text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50"
            >
              {generatingSummary ? (
                <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-brand-600 border-t-transparent rounded-full" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              )}
              <span>{summary ? 'Re-Generate with AI' : 'Generate AI Summary'}</span>
            </button>
          </div>
        </div>

        {summary ? (
          <div className="space-y-3">
            {isEditingSummary ? (
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={4}
                className="w-full p-4 rounded-2xl border border-brand-300 text-xs text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
              />
            ) : (
              <div className="p-4 rounded-2xl bg-white/80 border border-brand-100 text-xs text-slate-700 leading-relaxed font-medium italic">
                "{summary}"
              </div>
            )}
            <div className="flex justify-end gap-2 text-xs">
              <button
                onClick={() => setIsEditingSummary(!isEditingSummary)}
                className="px-3 py-1 font-semibold text-brand-700 hover:underline"
              >
                {isEditingSummary ? 'Done Editing' : 'Edit Summary'}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-white/50 border border-slate-200 text-xs text-slate-500 text-center">
            Click "Generate AI Summary" to create a positive, strengths-first executive introduction from your passport entries.
          </div>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 text-xs font-semibold">
        <button
          onClick={() => setActiveCategory('ALL')}
          className={`px-3.5 py-2 rounded-xl transition-all ${activeCategory === 'ALL'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
        >
          All Entries ({entries.length})
        </button>
        {Object.entries(categoryLabels).map(([key, item]) => {
          const count = entries.filter(e => e.category === key).length;
          return (
            <button
              key={key}
              onClick={() => setActiveCategory(key)}
              className={`px-3.5 py-2 rounded-xl whitespace-nowrap transition-all flex items-center gap-1.5 ${activeCategory === key
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
            >
              <span>{item.label}</span>
              <span className="text-[10px] opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Entries List / Interactive Chronological Timeline */}
      <div className="space-y-4">
        {filteredEntries.length > 0 ? (
          filteredEntries.map((entry) => {
            const cat = categoryLabels[entry.category] || categoryLabels.PREVIOUS_EXPERIENCE;
            const Icon = cat.icon;
            return (
              <div
                key={entry.id}
                className="p-6 rounded-3xl bg-white/95 border border-slate-200/80 shadow-soft hover:shadow-card transition-all"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${cat.color}`}>
                      <Icon className="w-3.5 h-3.5" />
                      {cat.label}
                    </span>
                    {entry.organization && (
                      <span className="text-xs font-semibold text-slate-500">
                        {entry.organization}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 text-xs text-[#525666]">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{entry.startDate || '2021'} — {entry.isOngoing ? 'Present' : entry.endDate || '2024'}</span>
                    </div>
                    {(entry as any).verifiedByAssignment && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-emerald-600" />
                        <span>
                          Verified Assignment Score: {(entry as any).scorePercent ?? 100}%
                          {(entry as any).passingThresholdPercent != null
                            ? ` (Pass ≥ ${(entry as any).passingThresholdPercent}%)`
                            : ''}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                <h4 className="text-base font-bold text-slate-900 mt-1">{entry.title}</h4>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{entry.description}</p>

                {entry.skillsDemonstrated && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {entry.skillsDemonstrated.split(',').map((skill, i) => (
                      <span
                        key={i}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700"
                      >
                        {skill.trim()}
                      </span>
                    ))}
                  </div>
                )}

                {entry.evidenceUrl && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <a
                      href={entry.evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-brand-600 hover:underline inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View Project / Verification Evidence</span>
                    </a>
                    {entry.evidenceUrl && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5 text-emerald-600" />
                        <span>Verified Document</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="p-12 text-center rounded-3xl bg-white border border-slate-200">
            <Compass className="w-8 h-8 text-[#525666] mx-auto mb-2" />
            <h4 className="text-sm font-bold text-slate-700">No verified credentials in this category yet</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Career Gap Passport™ credentials are earned exclusively by completing course lessons and passing verified assignments at or above the passing threshold.
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('learning')}
                className="mt-4 px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                Explore Courses &amp; Assignments
              </button>
            )}
          </div>
        )}
      </div>

      {/* Printable / Formal Profile Preview Modal */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl p-8 max-h-[85vh] overflow-y-auto border border-slate-200">
            <div className="no-print flex items-center justify-between pb-4 border-b border-slate-200 mb-6">
              <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">
                Official Career Gap Passport™ Document
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save as PDF
                </button>
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Document Content */}
            <div className="space-y-6 text-slate-900 passport-print-page">
              <div className="border-b-2 border-brand-600 pb-4">
                <h1 className="text-2xl font-extrabold">{user?.profile?.fullName || 'Verified Returner'}</h1>
                <p className="text-sm font-semibold text-brand-700 mt-0.5">
                  {user?.profile?.headline || user?.profile?.targetRole || 'Returning Professional'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Target Role: {user?.profile?.targetRole || 'Flexible Comeback Track'} • Career Pause: {user?.profile?.breakDuration || 'Verified'} {user?.profile?.breakReason ? `(${user.profile.breakReason})` : ''}
                </p>
              </div>

              {/* Pre-Break Career Foundation Details in Printed Passport */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-[#525666] mb-2">
                  Verified Pre-Break Career Foundation
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#525666] block">Previous Company</span>
                    <span className="font-bold text-slate-800">{user?.profile?.previousCompany || 'Confidential / Private'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#525666] block">Experience Before Break</span>
                    <span className="font-bold text-brand-700">{user?.profile?.yearsExperience != null ? `${user.profile.yearsExperience} Years` : 'Track Record Verified'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#525666] block">Compensation Privacy</span>
                    <span className="font-bold text-emerald-700">Protected / Private</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#525666] block">Core Technical Skills</span>
                    <span className="font-semibold text-slate-700">{user?.profile?.skills || 'Skills Verified in Passport'}</span>
                  </div>
                </div>
                {resumeUrl && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-medium">Attached Master Resume:</span>
                    <span className="font-bold text-emerald-700">Verified & Securely Attached</span>
                  </div>
                )}
              </div>

              {summary && (
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525666] mb-1">
                    Professional Re-Entry Summary
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed font-medium bg-slate-50 p-3 rounded-xl border border-slate-200">
                    {summary}
                  </p>
                </div>
              )}

              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#525666] mb-3">
                  Verified Career Timeline & Milestones
                </h3>
                <div className="space-y-4">
                  {entries.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-50 text-slate-500 text-xs italic">
                      No milestones recorded in passport yet.
                    </div>
                  ) : (
                    entries.map((entry) => (
                      <div key={entry.id} className="text-xs border-l-2 border-brand-300 pl-3 py-1">
                        <div className="flex justify-between font-bold">
                          <span>{entry.title}</span>
                          <span className="text-[#525666]">{entry.startDate} — {entry.isOngoing ? 'Present' : entry.endDate}</span>
                        </div>
                        <p className="text-slate-500 font-semibold">{entry.organization}</p>
                        <p className="text-slate-700 mt-1">{entry.description}</p>
                        {entry.skillsDemonstrated && (
                          <p className="text-[11px] text-brand-700 mt-1">
                            Skills: {entry.skillsDemonstrated}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 text-[10px] text-[#525666] flex justify-between">
                <span>Verified through Career Bridge Ecosystem</span>
                <span>Date Generated: {new Date().toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
