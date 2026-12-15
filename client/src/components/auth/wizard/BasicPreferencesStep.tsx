import React from 'react';
import { MapPin, GraduationCap, Laptop, Target, CheckCircle2 } from 'lucide-react';
import { WORK_PREFERENCE_OPTIONS } from '../../../config/onboardingOptions';
import { DynamicLocationSelector, StructuredLocationValue } from '../DynamicLocationSelector';

interface BasicPreferencesStepProps {
  location: string;
  onLocationChange: (val: string, meta?: StructuredLocationValue) => void;
  education: string;
  onEducationChange: (val: string) => void;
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
  workPreference,
  onWorkPreferenceChange,
  mainGoal,
  onMainGoalChange,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Dynamic Country -> State -> City Location */}
      <div className="space-y-2.5">
        <label className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-emerald-600" />
          <span>1. Current City / Location <span className="text-rose-500">*</span></span>
        </label>
        <DynamicLocationSelector
          value={location}
          onChange={(locMeta) => onLocationChange(locMeta.formatted, locMeta)}
        />
      </div>

      {/* 2. Highest Education (Free-text qualification input) */}
      <div className="space-y-2.5 pt-3 border-t border-[#E9E4E5]">
        <label htmlFor="highest-education-input" className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
          <GraduationCap className="w-4 h-4 text-[#A84F70]" />
          <span>2. Highest Education / Qualification <span className="text-rose-500">*</span></span>
        </label>
        <input
          id="highest-education-input"
          type="text"
          required
          value={education}
          onChange={(e) => onEducationChange(e.target.value)}
          placeholder="e.g. B.Tech Computer Science, MBA Finance, High School Diploma, M.Sc."
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]"
        />
        <p className="text-[11px] text-[#525666]">
          Enter your actual degree, diploma, or academic qualification from any education system.
        </p>
      </div>

      {/* 3. Work Preference */}
      <div className="space-y-2.5 pt-3 border-t border-[#E9E4E5]">
        <label className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
          <Laptop className="w-4 h-4 text-[#243B5A]" />
          <span>3. Work Preference <span className="text-rose-500">*</span></span>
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
