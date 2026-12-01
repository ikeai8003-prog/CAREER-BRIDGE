import React from 'react';
import { MapPin, GraduationCap, Globe, Laptop, Target, CheckCircle2 } from 'lucide-react';
import {
  EDUCATION_OPTIONS,
  LANGUAGE_OPTIONS,
  WORK_PREFERENCE_OPTIONS,
  INDIAN_CITY_SUGGESTIONS,
} from '../../../config/onboardingOptions';

interface BasicPreferencesStepProps {
  location: string;
  onLocationChange: (val: string) => void;
  education: string;
  onEducationChange: (val: string) => void;
  preferredLanguage: string;
  onPreferredLanguageChange: (val: string) => void;
  workPreference: string;
  onWorkPreferenceChange: (val: string) => void;
  mainGoal: string;
  onMainGoalChange: (val: string) => void;
}

export const BasicPreferencesStep: React.FC<BasicPreferencesStepProps> = ({
  location,
  onLocationChange,
  education,
  onEducationChange,
  preferredLanguage,
  onPreferredLanguageChange,
  workPreference,
  onWorkPreferenceChange,
  mainGoal,
  onMainGoalChange,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Current City / Location */}
      <div className="space-y-2.5">
        <label className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-emerald-600" />
          <span>1. Current City / Location <span className="text-rose-500">*</span></span>
        </label>
        <input
          type="text"
          required
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="e.g. Bengaluru, Hyderabad, Mumbai, Pune"
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]"
        />
        <div className="flex flex-wrap gap-1.5">
          {INDIAN_CITY_SUGGESTIONS.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => onLocationChange(city)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-colors ${
                location === city
                  ? 'bg-[#243B5A] text-white border-[#243B5A]'
                  : 'bg-[#FFFCFA] text-[#525666] border-[#E9E4E5] hover:border-[#D58AA0]'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Highest Education */}
      <div className="space-y-2.5 pt-3 border-t border-[#E9E4E5]">
        <label className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
          <GraduationCap className="w-4 h-4 text-[#A84F70]" />
          <span>2. Highest Education <span className="text-rose-500">*</span></span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {EDUCATION_OPTIONS.map((opt) => {
            const selected = education === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onEducationChange(opt.id)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  selected
                    ? 'border-[#A84F70] bg-[#F8E8ED]/40 ring-1 ring-[#D58AA0]'
                    : 'border-[#E9E4E5] bg-white hover:bg-[#FFFCFA]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#243B5A]">{opt.title}</span>
                  {selected && <CheckCircle2 className="w-3.5 h-3.5 text-[#A84F70]" />}
                </div>
                <p className="text-[11px] text-[#555] mt-0.5 leading-relaxed">{opt.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Preferred Language */}
      <div className="space-y-2.5 pt-3 border-t border-[#E9E4E5]">
        <label className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
          <Globe className="w-4 h-4 text-[#46617E]" />
          <span>3. Preferred Language <span className="text-rose-500">*</span></span>
        </label>
        <div className="grid grid-cols-1 gap-2.5">
          {LANGUAGE_OPTIONS.map((lang) => {
            const selected = preferredLanguage === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => onPreferredLanguageChange(lang.id)}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  selected
                    ? 'border-[#243B5A] bg-[#E8F0F8]/50 ring-1 ring-[#243B5A]'
                    : 'border-[#E9E4E5] bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#243B5A]">
                    {lang.name} ({lang.nativeName})
                  </span>
                  {selected && <CheckCircle2 className="w-3.5 h-3.5 text-[#243B5A]" />}
                </div>
                <p className="text-[11px] text-[#555] mt-0.5 leading-relaxed">{lang.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Work Preference */}
      <div className="space-y-2.5 pt-3 border-t border-[#E9E4E5]">
        <label className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
          <Laptop className="w-4 h-4 text-[#243B5A]" />
          <span>4. Work Preference <span className="text-rose-500">*</span></span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {WORK_PREFERENCE_OPTIONS.map((opt) => {
            const selected = workPreference === opt.id;
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onWorkPreferenceChange(opt.id)}
                className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                  selected
                    ? 'border-[#A84F70] bg-[#F8E8ED]/40 ring-1 ring-[#D58AA0]'
                    : 'border-[#E9E4E5] bg-white hover:bg-[#FFFCFA]'
                }`}
              >
                <Icon className="w-4 h-4 text-[#A84F70] mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#243B5A]">{opt.title}</span>
                    {selected && <CheckCircle2 className="w-3.5 h-3.5 text-[#A84F70]" />}
                  </div>
                  <p className="text-[11px] text-[#555] mt-0.5 leading-relaxed">{opt.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Main Goal (Optional) */}
      <div className="space-y-2 pt-3 border-t border-[#E9E4E5]">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
            <Target className="w-4 h-4 text-[#A84F70]" />
            <span>5. What is the main thing you want to achieve with CareerBridge?</span>
          </label>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            Optional
          </span>
        </div>
        <textarea
          rows={2}
          value={mainGoal}
          onChange={(e) => onMainGoalChange(e.target.value)}
          placeholder="Optional: e.g. Restart my career in product engineering with hybrid flexibility, or track maternity benefits."
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]"
        />
      </div>
    </div>
  );
};
