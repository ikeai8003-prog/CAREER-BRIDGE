import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { LifeSituation, CAREER_BREAK_REASONS } from '../../types';
import {
  Building2,
  Coins,
  Clock,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Briefcase,
  X,
  Baby,
  HeartHandshake,
  Compass,
  Lock,
  MapPin,
  Laptop,
  ShieldCheck,
} from 'lucide-react';

interface InitialExperienceOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleted?: () => void;
}

export const InitialExperienceOnboardingModal: React.FC<InitialExperienceOnboardingModalProps> = ({
  isOpen,
  onClose,
  onCompleted,
}) => {
  const { user, updateProfileState } = useAuth();
  const profile = user?.profile;

  const [lifeSituation, setLifeSituation] = useState<LifeSituation>(
    (profile?.lifeSituation as LifeSituation) || 'CAREER_BREAK_RETURN'
  );

  // Pregnancy fields (optional)
  const [pregnancyStage, setPregnancyStage] = useState(
    profile?.pregnancyStage || 'Second Trimester'
  );
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(
    profile?.expectedDeliveryDate || ''
  );
  const [hospitalPreference, setHospitalPreference] = useState(
    profile?.hospitalPreference || ''
  );

  // Maternity leave fields (optional)
  const [leaveStartDate, setLeaveStartDate] = useState(
    profile?.leaveStartDate || ''
  );
  const [expectedReturnDate, setExpectedReturnDate] = useState(
    profile?.expectedReturnDate || ''
  );

  // Returner professional & financial fields (all optional, user-specific)
  const [previousCompany, setPreviousCompany] = useState(profile?.previousCompany || '');
  const [previousRole, setPreviousRole] = useState(profile?.previousRole || '');
  const [previousIndustry, setPreviousIndustry] = useState(profile?.previousIndustry || '');
  const [yearsExperience, setYearsExperience] = useState(
    profile?.yearsExperience ? String(profile.yearsExperience) : ''
  );
  const [previousCTC, setPreviousCTC] = useState(profile?.previousCTC || '');
  const [expectedSalary, setExpectedSalary] = useState(profile?.careerGoals || '');
  const [breakDuration, setBreakDuration] = useState(profile?.breakDuration || '');
  const [breakReason, setBreakReason] = useState(
    profile?.breakReason?.startsWith('Other:')
      ? 'Other'
      : profile?.breakReason || 'Childcare'
  );
  const [breakReasonOther, setBreakReasonOther] = useState(
    profile?.breakReasonOther ||
      (profile?.breakReason?.startsWith('Other:')
        ? profile.breakReason.replace('Other:', '').trim()
        : '')
  );
  const [skills, setSkills] = useState(profile?.skills || '');
  const [targetRole, setTargetRole] = useState(profile?.targetRole || '');
  const [preferredLocation, setPreferredLocation] = useState(profile?.preferredLocation || '');
  const [workPreference, setWorkPreference] = useState(profile?.workPreference || 'HYBRID');
  const [uan, setUan] = useState(profile?.uan || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user || user.role !== 'RETURNER') return null;

  const handleDismiss = () => {
    if (user) {
      localStorage.setItem(`careerbridge_onboarding_done_${user.id}`, 'true');
    }
    onClose();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload: any = {
        lifeSituation,
        pregnancyStage: lifeSituation === 'PREGNANT' ? pregnancyStage : undefined,
        expectedDeliveryDate: lifeSituation === 'PREGNANT' ? expectedDeliveryDate : undefined,
        leaveStartDate: lifeSituation === 'MATERNITY_LEAVE' ? leaveStartDate : undefined,
        expectedReturnDate: lifeSituation === 'MATERNITY_LEAVE' ? expectedReturnDate : undefined,
        previousCompany: previousCompany || null,
        previousRole: previousRole || null,
        previousIndustry: previousIndustry || null,
        yearsExperience: yearsExperience ? parseInt(yearsExperience, 10) : null,
        previousCTC: previousCTC || null,
        careerGoals: expectedSalary || null,
        breakDuration: breakDuration || null,
        breakReason: breakReason === 'Other' && breakReasonOther.trim() ? `Other: ${breakReasonOther.trim()}` : (breakReason || null),
        breakReasonOther: breakReason === 'Other' ? (breakReasonOther.trim() || null) : null,
        skills: skills || null,
        targetRole: targetRole || null,
        preferredLocation: preferredLocation || null,
        workPreference: workPreference || 'HYBRID',
        uan: uan || null,
      };

      const res = await api.updateProfile(payload);

      if (user) {
        if (res.profile) updateProfileState(res.profile);
        else updateProfileState(payload);
        localStorage.setItem(`careerbridge_onboarding_done_${user.id}`, 'true');
      }

      onClose();
      if (onCompleted) onCompleted();
    } catch (err: any) {
      console.error('Failed to update initial profile:', err);
      setError(err.message || 'Failed to save your details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#E9E4E5] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-6 sm:p-7 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shrink-0 relative">
          <button
            onClick={handleDismiss}
            className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Skip / Close"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#F8E8ED]" />
            <span>Personalized Journey & Baseline</span>
          </div>

          <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-white">
            Welcome, {profile?.fullName || 'Professional'}!
          </h2>
          <p className="text-xs text-white/80 mt-1 leading-relaxed max-w-xl">
            Tell us about your current situation so Career Bridge tailors your modules, healthcare tools, learning recommendations, and returnships specifically to you. All fields are optional.
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 sm:p-7 space-y-6 overflow-y-auto flex-1">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          {/* 1. Life & Career Situation Selection */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#243B5A]">
              1. Which situation best describes your current journey?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  id: 'PREGNANT' as LifeSituation,
                  label: 'Pregnant Women',
                  desc: 'Prenatal wellness, healthcare rights & government benefits',
                  icon: Baby,
                  accent: 'text-[#D58AA0] bg-[#F8E8ED]',
                },
                {
                  id: 'MATERNITY_LEAVE' as LifeSituation,
                  label: 'Women on Maternity Leave',
                  desc: 'Maternity benefits, postpartum recovery & childcare support',
                  icon: HeartHandshake,
                  accent: 'text-[#A84F70] bg-[#F8E8ED]',
                },
                {
                  id: 'CAREER_BREAK_RETURN' as LifeSituation,
                  label: 'Women on Career Break',
                  desc: 'Career Gap Passport, transferable skills & returnships',
                  icon: Compass,
                  accent: 'text-[#243B5A] bg-[#E8F0F8]',
                },
              ].map((stage) => {
                const Icon = stage.icon;
                const isSelected = lifeSituation === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setLifeSituation(stage.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#243B5A] bg-[#F8E8ED]/30 ring-2 ring-[#243B5A]/20 shadow-xs'
                        : 'border-[#E9E4E5] bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-2">
                      <div className={`w-8 h-8 rounded-xl ${stage.accent} flex items-center justify-center shrink-0`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[#243B5A] shrink-0" />}
                    </div>
                    <div>
                      <span className={`text-xs font-bold block ${isSelected ? 'text-[#243B5A]' : 'text-slate-800'}`}>
                        {stage.label}
                      </span>
                      <p className="text-[11px] text-[#777985] mt-1 leading-snug">
                        {stage.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Situation-specific conditional fields */}
          {lifeSituation === 'PREGNANT' && (
            <div className="p-4 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/30 space-y-3">
              <span className="text-xs font-bold text-[#A84F70] flex items-center gap-1.5">
                <Baby className="w-3.5 h-3.5" />
                <span>Pregnancy & Healthcare Details (Optional & Private)</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Trimester / Stage
                  </label>
                  <select
                    value={pregnancyStage}
                    onChange={(e) => setPregnancyStage(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
                  >
                    <option value="First Trimester">First Trimester (Weeks 1-12)</option>
                    <option value="Second Trimester">Second Trimester (Weeks 13-26)</option>
                    <option value="Third Trimester">Third Trimester (Weeks 27-40)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Expected Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={expectedDeliveryDate}
                    onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
                  />
                </div>
                <div className="sm:col-span-2 p-2.5 rounded-xl bg-white/80 border border-[#E9E4E5] text-[11px] text-[#777985]">
                  🏥 Hospital selection is not required for registration. You can explore accredited maternity facilities later in your dashboard under <strong>Find Hospitals & Healthcare Facilities</strong>.
                </div>
              </div>
            </div>
          )}

          {lifeSituation === 'MATERNITY_LEAVE' && (
            <div className="p-4 rounded-2xl bg-[#E8F0F8]/40 border border-[#7696B8]/30 space-y-3">
              <span className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
                <HeartHandshake className="w-3.5 h-3.5 text-[#7696B8]" />
                <span>Maternity Leave & Return Timeline (Optional)</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Leave Started On
                  </label>
                  <input
                    type="date"
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Anticipated Return Date
                  </label>
                  <input
                    type="date"
                    value={expectedReturnDate}
                    onChange={(e) => setExpectedReturnDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3. Professional Experience & Career Baseline (For Career Break Returners Only) */}
          {lifeSituation === 'CAREER_BREAK_RETURN' && (
            <>
              <div className="space-y-4 pt-2 border-t border-[#E9E4E5]">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#243B5A]">
                      2. Pre-Pause Experience & Skills
                    </h4>
                    <p className="text-[11px] text-[#777985]">
                      Add only what you are comfortable sharing. All professional fields are optional.
                    </p>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    All Optional
                  </span>
                </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Previous Company */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#243B5A]" />
                  <span>Previous Employer / Company</span>
                </label>
                <input
                  type="text"
                  value={previousCompany}
                  onChange={(e) => setPreviousCompany(e.target.value)}
                  placeholder="e.g. Acme Corp, Infosys, Tech Startup"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Previous Role */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-[#243B5A]" />
                  <span>Previous Role / Job Title</span>
                </label>
                <input
                  type="text"
                  value={previousRole}
                  onChange={(e) => setPreviousRole(e.target.value)}
                  placeholder="e.g. Software Engineer, QA Analyst, HR Specialist"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Industry */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Industry / Domain
                </label>
                <input
                  type="text"
                  value={previousIndustry}
                  onChange={(e) => setPreviousIndustry(e.target.value)}
                  placeholder="e.g. Information Technology, Healthcare, Banking"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Years Experience */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#7696B8]" />
                  <span>Total Work Experience (Years)</span>
                </label>
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  placeholder="e.g. 4"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Break Duration */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Career Pause Duration
                </label>
                <input
                  type="text"
                  value={breakDuration}
                  onChange={(e) => setBreakDuration(e.target.value)}
                  placeholder="e.g. 2 Years, 18 Months"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Break Reason */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  What is the primary reason for your career break?
                </label>
                <select
                  value={breakReason}
                  onChange={(e) => setBreakReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A] font-medium"
                >
                  {CAREER_BREAK_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>

                {breakReason === 'Other' && (
                  <div className="mt-2 animate-fade-in">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Please specify your reason
                    </label>
                    <input
                      type="text"
                      value={breakReasonOther}
                      onChange={(e) => setBreakReasonOther(e.target.value)}
                      placeholder="e.g. Relocated to another city, sabbatical"
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Core Skills */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D58AA0]" />
                <span>Current & Prior Skills</span>
              </label>
              <input
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="e.g. React, Python, Project Management, SQL, Communication"
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
              />
            </div>
          </div>

          {/* 4. Target Return Preferences & Private Financial Details */}
          <div className="space-y-4 pt-2 border-t border-[#E9E4E5]">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#243B5A]">
                  3. Comeback Goals & Privacy Preferences
                </h4>
                <p className="text-[11px] text-[#777985]">
                  Financial details are strictly private and never exposed to recruiters.
                </p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                🔒 Private & Confidential
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Target Role */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Return Role
                </label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Full Stack Developer, Product Manager"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Work Mode */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5 text-[#243B5A]" />
                  <span>Preferred Work Mode</span>
                </label>
                <select
                  value={workPreference}
                  onChange={(e) => setWorkPreference(e.target.value as any)}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                >
                  <option value="REMOTE">Remote (Work from home)</option>
                  <option value="HYBRID">Hybrid (Flexible office days)</option>
                  <option value="ONSITE">On-Site</option>
                  <option value="FLEXIBLE">Flexible Core Hours</option>
                </select>
              </div>

              {/* Preferred Location */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Preferred Location</span>
                </label>
                <input
                  type="text"
                  value={preferredLocation}
                  onChange={(e) => setPreferredLocation(e.target.value)}
                  placeholder="e.g. Bangalore, Hyderabad, Remote"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Previous Salary / CTC (Private) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Previous Salary (Optional)</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-bold">🔒 Private</span>
                </label>
                <input
                  type="text"
                  value={previousCTC}
                  onChange={(e) => setPreviousCTC(e.target.value)}
                  placeholder="e.g. ₹10 LPA, Confidential"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Expected Salary (Private) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Expected Compensation (Optional)</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-bold">🔒 Private</span>
                </label>
                <input
                  type="text"
                  value={expectedSalary}
                  onChange={(e) => setExpectedSalary(e.target.value)}
                  placeholder="e.g. Market benchmark, Negotiable"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* EPFO UAN (Optional, Encrypted) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-500" />
                    <span>EPFO UAN (Optional)</span>
                  </span>
                  <span className="text-[10px] text-slate-400">Encrypted</span>
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={uan}
                  onChange={(e) => setUan(e.target.value.replace(/\D/g, ''))}
                  placeholder="12-digit UAN for service calculation"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] font-mono focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>
            </div>
          </div>
          </>
          )}

          {/* Privacy Note */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5 text-xs text-[#777985]">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Your privacy is our priority:</strong> Compensation, healthcare records, and personal family details are strictly private to you. Only verified career skills and return readiness are presented on your Career Gap Passport.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#E9E4E5]">
            <button
              type="button"
              onClick={handleDismiss}
              className="px-4 py-2.5 rounded-xl border border-[#E9E4E5] text-[#777985] text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              Skip for Now
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-md shadow-[#243B5A]/20 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving ? (
                <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
              ) : (
                <>
                  <span>Save & Load My Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
