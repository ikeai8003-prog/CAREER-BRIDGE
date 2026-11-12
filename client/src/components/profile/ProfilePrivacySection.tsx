import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Eye,
  Briefcase,
  UserCheck,
  FileText,
  Heart,
  Check,
  AlertCircle,
  Key,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

interface ProfilePrivacySectionProps {
  onOpenRaiseTicket?: () => void;
}

export const ProfilePrivacySection: React.FC<ProfilePrivacySectionProps> = ({ onOpenRaiseTicket }) => {
  const { user, updateProfileState } = useAuth();
  const profile = user?.profile;
  const [profileVisibility, setProfileVisibility] = useState<'PUBLIC' | 'EMPLOYERS_ONLY' | 'PRIVATE'>(
    profile?.profileVisibility || 'EMPLOYERS_ONLY'
  );
  const [visibilitySaved, setVisibilitySaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUpdateVisibility = async (newVisibility: 'PUBLIC' | 'EMPLOYERS_ONLY' | 'PRIVATE') => {
    setProfileVisibility(newVisibility);
    setSaving(true);
    try {
      await api.updateProfile({ profileVisibility: newVisibility });
      updateProfileState({ profileVisibility: newVisibility });
      setVisibilitySaved(true);
      setTimeout(() => setVisibilitySaved(false), 3000);
    } catch (err) {
      console.error('Failed to update visibility:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-[#E9E4E5] shadow-xs overflow-hidden">
      {/* Section Header */}
      <div className="p-6 sm:p-8 bg-gradient-to-r from-[#243B5A] to-[#1B2E46] text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-[#D58AA0]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="font-playfair text-xl sm:text-2xl font-bold text-white tracking-tight">
                Profile Privacy & Zero-Knowledge Data Protection
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#E8F0F8]/80 mt-2 max-w-2xl leading-relaxed">
              Transparent, role-based safeguards designed to protect personal healthcare, maternity leave timelines, and professional comeback milestones.
            </p>
          </div>

          {visibilitySaved && (
            <span className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 flex items-center gap-1.5 self-start sm:self-center animate-fade-in">
              <Check className="w-4 h-4 text-emerald-400" /> Visibility Updated
            </span>
          )}
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-8">
        {/* 1. Interactive Visibility Controls */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#243B5A] uppercase tracking-wider flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#D58AA0]" />
              <span>1. Manage Your Profile Visibility</span>
            </h3>
            {saving && <span className="text-[11px] text-[#777985] animate-pulse">Saving...</span>}
          </div>
          <p className="text-xs text-[#777985] mb-4">
            Control exactly how accredited corporate hiring partners discover your verified returnship profile and transferable skills.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Mode 1: Public to Verified Recruiters */}
            <div
              onClick={() => handleUpdateVisibility('PUBLIC')}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                profileVisibility === 'PUBLIC'
                  ? 'border-[#243B5A] bg-[#243B5A]/5 ring-1 ring-[#243B5A]'
                  : 'border-[#E9E4E5] bg-[#FFFCFA] hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#243B5A]">
                  <Eye className="w-4 h-4 text-[#7696B8]" />
                  <span>Public to Verified Recruiters</span>
                </div>
                <input
                  type="radio"
                  name="visibilityOption"
                  checked={profileVisibility === 'PUBLIC'}
                  onChange={() => handleUpdateVisibility('PUBLIC')}
                  className="w-4 h-4 text-[#243B5A] border-[#E9E4E5] focus:ring-[#D58AA0]"
                />
              </div>
              <p className="text-[11px] text-[#777985] leading-relaxed">
                Your professional profile, skills, and Career Gap Passport are discoverable by accredited partner companies actively hiring returners.
              </p>
            </div>

            {/* Mode 2: Direct Applications Only */}
            <div
              onClick={() => handleUpdateVisibility('EMPLOYERS_ONLY')}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                profileVisibility === 'EMPLOYERS_ONLY'
                  ? 'border-[#243B5A] bg-[#243B5A]/5 ring-1 ring-[#243B5A]'
                  : 'border-[#E9E4E5] bg-[#FFFCFA] hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#243B5A]">
                  <Briefcase className="w-4 h-4 text-[#D58AA0]" />
                  <span>Direct Applications Only</span>
                </div>
                <input
                  type="radio"
                  name="visibilityOption"
                  checked={profileVisibility === 'EMPLOYERS_ONLY'}
                  onChange={() => handleUpdateVisibility('EMPLOYERS_ONLY')}
                  className="w-4 h-4 text-[#243B5A] border-[#E9E4E5] focus:ring-[#D58AA0]"
                />
              </div>
              <p className="text-[11px] text-[#777985] leading-relaxed">
                Your profile is shared strictly with employers when you submit a returnship application. Hidden from open recruiter discovery searches.
              </p>
            </div>

            {/* Mode 3: Private / Incognito */}
            <div
              onClick={() => handleUpdateVisibility('PRIVATE')}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                profileVisibility === 'PRIVATE'
                  ? 'border-[#243B5A] bg-[#243B5A]/5 ring-1 ring-[#243B5A]'
                  : 'border-[#E9E4E5] bg-[#FFFCFA] hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#243B5A]">
                  <Lock className="w-4 h-4 text-[#A84F70]" />
                  <span>Private / Incognito</span>
                </div>
                <input
                  type="radio"
                  name="visibilityOption"
                  checked={profileVisibility === 'PRIVATE'}
                  onChange={() => handleUpdateVisibility('PRIVATE')}
                  className="w-4 h-4 text-[#243B5A] border-[#E9E4E5] focus:ring-[#D58AA0]"
                />
              </div>
              <p className="text-[11px] text-[#777985] leading-relaxed">
                Complete incognito mode. Only you and your Comeback Coach can access your career milestones and personal learning plan.
              </p>
            </div>
          </div>
        </div>

        {/* 2. Detailed Privacy Explanations (6 Core Requirements) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Item A: How personal information is protected */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#243B5A]/10 text-[#243B5A] flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">How Personal Information is Protected</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                All account credentials, mobile numbers, and personal identifiers are safeguarded with industry-standard TLS 1.3 transit encryption, salted bcrypt hashes, and encrypted database stores. Personal records are strictly protected from unauthorized scraping.
              </p>
            </div>
          </div>

          {/* Item B: Who can access profile information */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#7696B8]/15 text-[#243B5A] flex items-center justify-center shrink-0 mt-0.5">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Who Can Access Profile Information</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                Only authenticated users with verified corporate recruiter credentials or platform administrator privileges have scoped access. Access permissions are dynamically bound to your chosen profile visibility setting above.
              </p>
            </div>
          </div>

          {/* Item C: How professional information is shared with recruiters */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#D58AA0]/20 text-[#A84F70] flex items-center justify-center shrink-0 mt-0.5">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Sharing Professional Info with Recruiters</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                Recruiters receive an empowered resume view emphasizing your skills, verified Career Gap Passport achievements, and pre-break career experience. Unselected personal details remain private and excluded from employer exports.
              </p>
            </div>
          </div>

          {/* Item D: How sensitive pregnancy, maternity & financial info is protected */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#A84F70]/15 text-[#A84F70] flex items-center justify-center shrink-0 mt-0.5">
              <Heart className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Sensitive Healthcare & Maternity Protection</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                Pregnancy stage, expected delivery date, maternity leave timelines, postpartum healthcare preferences, and financial budget goals are air-gapped in a private vault. They are <strong>strictly never visible</strong> to employers or included in job application packages.
              </p>
            </div>
          </div>

          {/* Item E: How users can manage their profile visibility */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">User-Driven Visibility Management</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                You maintain real-time authority over your profile discoverability. Toggle between Public, Employers Only, and Incognito at any time with immediate effect across our entire talent search engine.
              </p>
            </div>
          </div>

          {/* Item F: How authorized administrators manage restricted changes */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center shrink-0 mt-0.5">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Admin Governance of Restricted Changes</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                To prevent fraud and maintain the integrity of verified Career Gap Passports, career journey categories (e.g., transition from Maternity Leave to Returner) require administrative approval via a formal audit-logged ticket.
              </p>
              {onOpenRaiseTicket && (
                <button
                  type="button"
                  onClick={onOpenRaiseTicket}
                  className="mt-2 text-[11px] font-bold text-[#A84F70] hover:text-[#243B5A] underline flex items-center gap-1"
                >
                  Request a Journey Category Change →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

