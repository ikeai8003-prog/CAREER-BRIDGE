import React from 'react';
import { Edit3, CheckCircle2, ShieldCheck } from 'lucide-react';
import {
  LIFE_SITUATION_OPTIONS,
  SUPPORT_REQUIREMENT_OPTIONS,
  EDUCATION_OPTIONS,
  LANGUAGE_OPTIONS,
  WORK_PREFERENCE_OPTIONS,
} from '../../../config/onboardingOptions';
import { LifeSituation } from '../../../types';

interface SignupReviewStepProps {
  accountInfo: { fullName: string; phone?: string | null; email?: string | null };
  lifeSituation: LifeSituation;
  selectedNeeds: string[];
  location: string;
  education: string;
  preferredLanguage: string;
  workPreference: string;
  mainGoal: string;
  privacyAccepted: boolean;
  onPrivacyChange: (checked: boolean) => void;
  termsAccepted: boolean;
  onTermsChange: (checked: boolean) => void;
  onEditStep: (step: number) => void;
}

export const SignupReviewStep: React.FC<SignupReviewStepProps> = ({
  accountInfo,
  lifeSituation,
  selectedNeeds,
  location,
  education,
  preferredLanguage,
  workPreference,
  mainGoal,
  privacyAccepted,
  onPrivacyChange,
  termsAccepted,
  onTermsChange,
  onEditStep,
}) => {
  const sitMeta = LIFE_SITUATION_OPTIONS.find((s) => s.id === lifeSituation);
  const eduMeta = EDUCATION_OPTIONS.find((e) => e.id === education);
  const langMeta = LANGUAGE_OPTIONS.find((l) => l.id === preferredLanguage);
  const workMeta = WORK_PREFERENCE_OPTIONS.find((w) => w.id === workPreference);

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        <span>
          Review your details before completing registration. Click <strong>Edit</strong> on any section to adjust your choices.
        </span>
      </div>

      {/* Account Information */}
      <div className="p-4 rounded-2xl border border-[#E9E4E5] bg-white space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Account Information</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#243B5A]">
          <div><span className="text-[#525666]">Name:</span> <strong>{accountInfo.fullName}</strong></div>
          <div><span className="text-[#525666]">Mobile:</span> <strong>{accountInfo.phone || 'Verified'}</strong></div>
          <div><span className="text-[#525666]">Email:</span> <strong>{accountInfo.email || 'Not provided'}</strong></div>
        </div>
      </div>

      {/* Life Situation */}
      <div className="p-4 rounded-2xl border border-[#E9E4E5] bg-white space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Current Life Situation
          </span>
          <button
            type="button"
            onClick={() => onEditStep(2)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#A84F70] hover:underline"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        </div>
        {sitMeta && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-xs font-bold text-[#243B5A]">{sitMeta.title}</div>
            <p className="text-[11px] text-[#555] mt-0.5 leading-relaxed">{sitMeta.description}</p>
          </div>
        )}
      </div>

      {/* Support Requirements */}
      <div className="p-4 rounded-2xl border border-[#E9E4E5] bg-white space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Selected Support Requirements ({selectedNeeds.length})
          </span>
          <button
            type="button"
            onClick={() => onEditStep(3)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#A84F70] hover:underline"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        </div>
        <div className="space-y-1.5">
          {selectedNeeds.map((id) => {
            const opt = SUPPORT_REQUIREMENT_OPTIONS.find((o) => o.id === id);
            if (!opt) return null;
            return (
              <div key={id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{opt.title}</span>
                </div>
                <p className="text-[11px] text-[#555] pl-5 leading-relaxed">{opt.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Basic Preferences */}
      <div className="p-4 rounded-2xl border border-[#E9E4E5] bg-white space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Profile Preferences
          </span>
          <button
            type="button"
            onClick={() => onEditStep(4)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#A84F70] hover:underline"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Location</span>
            <span className="font-semibold text-[#243B5A]">{location || 'Not specified'}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Highest Education</span>
            <span className="font-semibold text-[#243B5A]">{eduMeta?.title || education}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Preferred Language</span>
            <span className="font-semibold text-[#243B5A]">{langMeta?.name || preferredLanguage}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Work Preference</span>
            <span className="font-semibold text-[#243B5A]">{workMeta?.title || workPreference}</span>
          </div>
        </div>
        {mainGoal.trim() && (
          <div className="p-2.5 rounded-xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 text-xs text-[#243B5A]">
            <strong>Main Goal:</strong> {mainGoal.trim()}
          </div>
        )}
      </div>

      {/* Privacy Policy & Terms Acceptance */}
      <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5">
        <div className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#A84F70]" />
          <span>Consent & Legal Agreements</span>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#243B5A] cursor-pointer">
          <input
            type="checkbox"
            checked={privacyAccepted}
            onChange={(e) => onPrivacyChange(e.target.checked)}
            className="mt-0.5 rounded border-[#D58AA0] text-[#243B5A] focus:ring-[#243B5A]"
          />
          <span>
            I accept the <strong>Privacy Policy</strong> and consent to CareerBridge storing my onboarding selections securely to personalize my experience.
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-xs text-[#243B5A] cursor-pointer">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => onTermsChange(e.target.checked)}
            className="mt-0.5 rounded border-[#D58AA0] text-[#243B5A] focus:ring-[#243B5A]"
          />
          <span>
            I accept the <strong>Terms and Conditions</strong> governing CareerBridge platform usage.
          </span>
        </label>
      </div>
    </div>
  );
};
