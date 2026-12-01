import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  Heart,
  Baby,
  Landmark,
  HeartHandshake,
  Smile,
  Compass,
  GraduationCap,
  Laptop,
  Briefcase,
  Users,
  Sparkles,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { EDUCATION_OPTIONS, LANGUAGE_OPTIONS } from '../../config/onboardingOptions';

interface ManageSupportNeedsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (updatedConfig: any) => void;
}

interface SupportOption {
  code: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  tag: string;
}

const SUPPORT_OPTIONS: SupportOption[] = [
  {
    code: 'HEALTHCARE_WELLNESS',
    title: 'Healthcare & Wellness',
    description: 'Healthcare resources, wellness guidance, clinical appointments, and doctor consultations.',
    icon: Heart,
    tag: 'Clinical Care',
  },
  {
    code: 'PREGNANCY_MATERNITY',
    title: 'Pregnancy & Maternity Support',
    description: 'Pregnancy trimester tracker, antenatal scans, doctor diet plans, and maternity support.',
    icon: Baby,
    tag: 'Maternal Health',
  },
  {
    code: 'GOV_SCHEMES_BENEFITS',
    title: 'Government Schemes & Benefits',
    description: 'PMMVY (₹5,000 grant), JSY, Ayushman Bharat, Maternity Benefit Act, and subsidy eligibility.',
    icon: Landmark,
    tag: 'Welfare & Rights',
  },
  {
    code: 'CHILDCARE_SUPPORT',
    title: 'Childcare Support',
    description: 'Verified daycare directory, corporate creche locator, baby care, and family support.',
    icon: HeartHandshake,
    tag: 'Family Care',
  },
  {
    code: 'MENTAL_HEALTH',
    title: 'Mental Health Support',
    description: 'Confidential counseling, stress management, postpartum support circles, and self-care.',
    icon: Smile,
    tag: 'Emotional Health',
  },
  {
    code: 'CAREER_GUIDANCE',
    title: 'Career Guidance',
    description: 'Career Gap Passport™, career roadmap, coach matching, and transferable leadership skills.',
    icon: Compass,
    tag: 'Comeback Roadmap',
  },
  {
    code: 'SKILL_DEVELOPMENT',
    title: 'Skill Development & Learning',
    description: 'Curated technical courses, modern cloud and GenAI refreshers, and industry certifications.',
    icon: GraduationCap,
    tag: 'Learning Tracks',
  },
  {
    code: 'INTERVIEW_PREP',
    title: 'Interview Preparation',
    description: 'AI mock interview practice, career gap explanation stories, and salary negotiation drills.',
    icon: Laptop,
    tag: 'Job Readiness',
  },
  {
    code: 'JOBS_RETURNSHIPS',
    title: 'Jobs & Returnships',
    description: 'Vetted women-friendly returnships, flexible hybrid roles, and application pipeline tracking.',
    icon: Briefcase,
    tag: 'Opportunities',
  },
  {
    code: 'MENTORSHIP_COMMUNITY',
    title: 'Mentorship & Community Support',
    description: '1-on-1 mentor discovery, peer circles, leadership AMAs, and inspirational comeback stories.',
    icon: Users,
    tag: 'Community',
  },
];

const LIFE_SITUATIONS = [
  { code: 'PREGNANT', title: 'Currently Pregnant' },
  { code: 'MATERNITY_LEAVE', title: 'On Maternity Leave' },
  { code: 'NEW_MOTHER', title: 'Recently Became a Mother' },
  { code: 'CAREGIVER_FAMILY', title: 'Taking Care of Children / Family' },
  { code: 'CAREER_BREAK_RETURN', title: 'On a Career Break' },
  { code: 'PLANNING_RETURN', title: 'Planning to Return to Work' },
  { code: 'CURRENTLY_WORKING', title: 'Currently Working' },
  { code: 'OTHER', title: 'Other' },
];

export const ManageSupportNeedsModal: React.FC<ManageSupportNeedsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const { user, dashboardConfig, refreshDashboard, refreshUser } = useAuth();

  const [situation, setSituation] = useState<string>('CAREER_BREAK_RETURN');
  const [selectedNeeds, setSelectedNeeds] = useState<string[]>([]);
  const [location, setLocation] = useState<string>('');
  const [education, setEducation] = useState<string>('UNDERGRADUATE');
  const [language, setLanguage] = useState<string>('en');
  const [workPreference, setWorkPreference] = useState<string>('HYBRID');
  const [mainGoal, setMainGoal] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const rawSituation =
      dashboardConfig?.lifeSituation ||
      dashboardConfig?.primarySituation ||
      user?.profile?.lifeSituation ||
      'CAREER_BREAK_RETURN';
    setSituation(rawSituation);
    setLocation(dashboardConfig?.preferences?.location || user?.profile?.preferredLocation || '');
    setEducation(dashboardConfig?.preferences?.education || user?.profile?.education || 'UNDERGRADUATE');
    setLanguage(dashboardConfig?.preferences?.language || user?.profile?.preferredLanguage || 'en');
    setWorkPreference(dashboardConfig?.preferences?.workPreference || user?.profile?.workPreference || 'HYBRID');
    setMainGoal(dashboardConfig?.preferences?.mainGoal || user?.profile?.careerGoals || '');

    const needs =
      dashboardConfig?.selectedNeeds ||
      dashboardConfig?.supportRequirements ||
      [];
    if (Array.isArray(needs) && needs.length > 0) {
      setSelectedNeeds(needs);
    } else if (typeof user?.profile?.additionalSupportRequirements === 'string') {
      const str = user.profile.additionalSupportRequirements.trim();
      if (str.startsWith('[') && str.endsWith(']')) {
        setSelectedNeeds(
          str
            .slice(1, -1)
            .split(',')
            .map((s) => s.replace(/["']/g, '').trim())
            .filter(Boolean)
        );
      } else {
        setSelectedNeeds([]);
      }
    } else {
      setSelectedNeeds([]);
    }
  }, [dashboardConfig, user?.profile?.lifeSituation, user?.profile?.additionalSupportRequirements, user?.profile?.preferredLocation, user?.profile?.workPreference, user?.profile?.careerGoals, isOpen]);

  if (!isOpen) return null;

  const toggleNeed = (code: string) => {
    setSelectedNeeds((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const updated = await api.updateDashboardPreferences({
        lifeSituation: situation,
        selectedNeeds,
        location: location.trim(),
        education,
        language,
        workPreference,
        mainGoal: mainGoal.trim(),
      });

      await refreshUser();
      await refreshDashboard();
      if (onSaved) {
        onSaved(updated);
      }
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update support needs. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-[#E9E4E5] max-w-3xl w-full max-h-[90vh] flex flex-col my-8">
        {/* Modal Header */}
        <div className="p-6 border-b border-[#E9E4E5] flex items-start justify-between bg-gradient-to-r from-[#FFFCFA] to-[#F8E8ED]/30 rounded-t-3xl">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold mb-2">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Dynamic Dashboard Configuration</span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-[#243B5A]">Manage My Support Needs</h2>
            <p className="text-xs text-[#525666] mt-1 leading-relaxed">
              Your CareerBridge dashboard only displays sections corresponding to your selected needs. Update your preferences below to tailor your dashboard anytime.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#525666] hover:text-[#243B5A] hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Current Life Situation */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#243B5A] mb-2">
              Current Life Situation (Context)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LIFE_SITUATIONS.map((sit) => {
                const isSelected = situation === sit.code;
                return (
                  <button
                    key={sit.code}
                    type="button"
                    onClick={() => setSituation(sit.code)}
                    className={`p-2.5 rounded-2xl border text-left text-xs font-semibold transition-all ${
                      isSelected
                        ? 'border-[#D58AA0] bg-[#F8E8ED] text-[#A84F70] shadow-xs ring-1 ring-[#D58AA0]'
                        : 'border-[#E9E4E5] bg-white text-[#243B5A] hover:bg-[#FFFCFA]'
                    }`}
                  >
                    <div className="line-clamp-2">{sit.title}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Support Requirements Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#243B5A]">
                Selected Support Requirements ({selectedNeeds.length} active)
              </label>
              <span className="text-[11px] text-[#525666]">
                Sections will appear on your dashboard only when checked.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SUPPORT_OPTIONS.map((opt) => {
                const isChecked = selectedNeeds.includes(opt.code);
                const IconComponent = opt.icon;

                return (
                  <div
                    key={opt.code}
                    onClick={() => toggleNeed(opt.code)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 select-none ${
                      isChecked
                        ? 'border-[#D58AA0] bg-[#F8E8ED]/40 ring-1 ring-[#D58AA0]/50 shadow-xs'
                        : 'border-[#E9E4E5] bg-white hover:border-slate-300 hover:bg-[#FFFCFA]'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border transition-all ${
                        isChecked
                          ? 'bg-[#A84F70] border-[#A84F70] text-white'
                          : 'border-[#D58AA0]/60 bg-white'
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
                          <IconComponent className="w-3.5 h-3.5 text-[#A84F70]" />
                          <span>{opt.title}</span>
                        </span>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-[#525666]">
                          {opt.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#525666] leading-relaxed">
                        {opt.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Personalization Preferences */}
          <div className="pt-4 border-t border-[#E9E4E5] space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#243B5A]">
              Location, Education, Language, Work Preference & Goal
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#525666] mb-1">
                  Current City / Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Bangalore, Hyderabad"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#525666] mb-1">
                  Work Mode Preference
                </label>
                <select
                  value={workPreference}
                  onChange={(e) => setWorkPreference(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
                >
                  <option value="HYBRID">Hybrid</option>
                  <option value="REMOTE">Remote</option>
                  <option value="ONSITE">Office</option>
                  <option value="FLEXIBLE">Not Applicable / Flexible</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#525666] mb-1">
                  Highest Education
                </label>
                <select
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
                >
                  {EDUCATION_OPTIONS.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#525666] mb-1">
                  Preferred Language
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.name} ({lang.nativeName})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#525666] mb-1">
                Main Goal
              </label>
              <input
                type="text"
                value={mainGoal}
                onChange={(e) => setMainGoal(e.target.value)}
                placeholder="e.g. Return to tech product management with flexible hours"
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
              />
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-6 border-t border-[#E9E4E5] flex items-center justify-between bg-slate-50 rounded-b-3xl">
          <div className="text-xs text-[#525666] font-semibold">
            {selectedNeeds.length === 0 ? (
              <span className="text-amber-600 font-bold">Please select at least 1 support need.</span>
            ) : (
              <span>{selectedNeeds.length} section{selectedNeeds.length > 1 ? 's' : ''} will be displayed on your dashboard.</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl border border-[#E9E4E5] bg-white hover:bg-slate-100 text-xs font-bold text-[#243B5A] transition-all"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || selectedNeeds.length === 0}
              className="px-5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSaving ? (
                <span>Saving Preferences...</span>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Save & Update Dashboard</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
