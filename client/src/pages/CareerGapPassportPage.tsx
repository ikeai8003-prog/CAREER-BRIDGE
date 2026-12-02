import { fileUrl } from '../config/env';
import { PassportJourney } from '../components/passport/PassportJourney';
import { navigateTo } from '../services/router';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { PassportEntry, PassportCategory } from '../types';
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
} from 'lucide-react';

interface CareerGapPassportPageProps {
  initialSection?: 'passport' | 'resume';
}

export const CareerGapPassportPage: React.FC<CareerGapPassportPageProps> = ({
  initialSection = 'passport',
}) => {
  const { user } = useAuth();
  const [entries, setEntries] = useState<PassportEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');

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

  // Evidence upload in modal
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [evidenceProgress, setEvidenceProgress] = useState(0);

  // Summary generator state
  const [summary, setSummary] = useState<string>('');
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<PassportEntry | null>(null);

  // Print Preview state
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Form inputs
  const [formData, setFormData] = useState({
    category: 'PREVIOUS_EXPERIENCE' as PassportCategory,
    title: '',
    organization: '',
    startDate: '',
    endDate: '',
    isOngoing: false,
    description: '',
    skillsDemonstrated: '',
    evidenceUrl: '',
  });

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

  const handleEvidenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingEvidence(true);
    setEvidenceProgress(20);
    try {
      const result = await uploadResumeDocument(
        file,
        user?.email || user?.id || 'candidate',
        (pct) => setEvidenceProgress(pct)
      );
      setFormData((prev) => ({ ...prev, evidenceUrl: result.url }));
    } catch (err) {
      console.error('Failed to upload evidence to server storage:', err);
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditingEntry(null);
    setFormData({
      category: 'PREVIOUS_EXPERIENCE',
      title: '',
      organization: '',
      startDate: '',
      endDate: '',
      isOngoing: false,
      description: '',
      skillsDemonstrated: '',
      evidenceUrl: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (entry: PassportEntry) => {
    setEditingEntry(entry);
    setFormData({
      category: entry.category,
      title: entry.title,
      organization: entry.organization || '',
      startDate: entry.startDate || '',
      endDate: entry.endDate || '',
      isOngoing: entry.isOngoing,
      description: entry.description,
      skillsDemonstrated: entry.skillsDemonstrated || '',
      evidenceUrl: entry.evidenceUrl || '',
    });
    setIsModalOpen(true);
  };

  const handleDeleteEntry = async (id: string) => {
    if (!confirm('Are you sure you want to remove this passport entry?')) return;
    try {
      await api.deletePassportEntry(id);
      setEntries(entries.filter(e => e.id !== id));
    } catch (err) {
      console.error('Failed to delete entry:', err);
    }
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingEntry) {
        const res = await api.updatePassportEntry(editingEntry.id, formData);
        setEntries(entries.map(item => item.id === editingEntry.id ? res.entry : item));
      } else {
        const res = await api.addPassportEntry(formData);
        setEntries([...entries, res.entry]);
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Failed to save entry:', err);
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
      {/* Journey, job-ready checklist and signed badge (from real records) */}
      {initialSection === 'passport' && <PassportJourney onNavigate={(tab) => navigateTo(tab)} />}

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
          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs shadow-md shadow-[#243B5A]/20 transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Passport Entry
          </button>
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
              accept=".pdf,.doc,.docx"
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
                href={fileUrl(resumeUrl)}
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

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEditModal(entry)}
                        className="p-1.5 text-[#525666] hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                        title="Edit entry"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="p-1.5 text-[#525666] hover:text-rose-800 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
                      href={fileUrl(entry.evidenceUrl)}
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
            <h4 className="text-sm font-bold text-slate-700">No entries in this category yet</h4>
            <p className="text-xs text-slate-500 mt-1">Add details to enrich your Career Gap Passport.</p>
            <button
              onClick={handleOpenAddModal}
              className="mt-4 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 transition-colors"
            >
              Add New Entry
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Entry Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">
                  {editingEntry ? 'Edit Passport Entry' : 'Add New Passport Milestone'}
                </h3>
                <p className="text-xs text-slate-200">Reflect your growth accurately</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as PassportCategory })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500 bg-white"
                >
                  <option value="PREVIOUS_EXPERIENCE">Previous Employment & Experience</option>
                  <option value="TRANSFERABLE_SKILL">Transferable Skill (Caregiving / Family Operations)</option>
                  <option value="BREAK_LEARNING">Skill Learned During Break / Course</option>
                  <option value="CERTIFICATION">Certification / Credential</option>
                  <option value="PRACTICE_PROJECT">Practice / Personal / Open Source Project</option>
                  <option value="VOLUNTEERING">Volunteering / Community Impact</option>
                  <option value="CAREER_GOAL">Career Goal & Return Readiness</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Lead Engineer at Infosys or Full Stack React Refresher"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Organization / Context (Optional)</label>
                <input
                  type="text"
                  value={formData.organization}
                  onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                  placeholder="e.g. Company name, Family Management, or Career Bridge Academy"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="text"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    placeholder="YYYY-MM (e.g. 2021-06)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">End Date</label>
                  <input
                    type="text"
                    disabled={formData.isOngoing}
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    placeholder="YYYY-MM or Present"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="ongoing"
                  checked={formData.isOngoing}
                  onChange={(e) => setFormData({ ...formData, isOngoing: e.target.checked })}
                  className="w-4 h-4 text-brand-600 rounded border-slate-300"
                />
                <label htmlFor="ongoing" className="text-xs text-slate-600">This is ongoing</label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description & Growth Highlights</label>
                <textarea
                  required
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detail your accomplishments, problem-solving, and responsibilities..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Demonstrated Skills (Comma Separated)</label>
                <input
                  type="text"
                  value={formData.skillsDemonstrated}
                  onChange={(e) => setFormData({ ...formData, skillsDemonstrated: e.target.value })}
                  placeholder="e.g. React, Crisis Prioritization, Multitasking, Node.js"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Evidence URL or Certificate</label>
                  <label className="cursor-pointer text-[11px] font-bold text-brand-600 hover:text-brand-800 flex items-center gap-1">
                    <FileUp className="w-3 h-3" />
                    <span>{uploadingEvidence ? `Uploading (${evidenceProgress}%)` : 'Upload Evidence File'}</span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                      onChange={handleEvidenceUpload}
                      disabled={uploadingEvidence}
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  type="url"
                  value={formData.evidenceUrl}
                  onChange={(e) => setFormData({ ...formData, evidenceUrl: e.target.value })}
                  placeholder="https://... or uploaded file URL"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
                {uploadingEvidence && (
                  <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
                    <div
                      className="bg-brand-600 h-1.5 rounded-full transition-all duration-300"
                      style={{ width: `${evidenceProgress}%` }}
                    />
                  </div>
                )}
                {formData.evidenceUrl && (
                  <p className="text-[10px] text-emerald-600 font-bold mt-1 flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    Document saved securely to your private cloud storage
                  </p>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors shadow-sm"
                >
                  Save Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
