import React from 'react';
import { Check } from 'lucide-react';
import { SUPPORT_REQUIREMENT_OPTIONS } from '../../../config/onboardingOptions';

interface SupportRequirementsStepProps {
  selectedNeeds: string[];
  onToggleNeed: (id: string) => void;
}

export const SupportRequirementsStep: React.FC<SupportRequirementsStepProps> = ({
  selectedNeeds,
  onToggleNeed,
}) => {
  const mentorshipEnabled = selectedNeeds.includes('MENTORSHIP_COMMUNITY');

  const setMentorshipChoice = (participate: boolean) => {
    if (participate && !mentorshipEnabled) {
      onToggleNeed('MENTORSHIP_COMMUNITY');
    } else if (!participate && mentorshipEnabled) {
      onToggleNeed('MENTORSHIP_COMMUNITY');
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#243B5A]">
            What kind of support are you looking for?
          </h3>
          <p className="text-xs text-[#525666] mt-1">
            Select all areas that matter to you. Your dashboard and sidebar navigation will be built strictly from these selections.
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold border border-[#D58AA0]/40 shrink-0 self-start">
          {selectedNeeds.length} Selected
        </span>
      </div>

      {/* Explicit Optional Mentorship & Community Support Participation Choice */}
      <div className="p-4 rounded-2xl border border-[#D58AA0]/50 bg-[#F8E8ED]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[#243B5A]">
            Would you like to participate in Mentorship &amp; Community Support?
          </div>
          <p className="text-[11px] text-[#525666] mt-0.5">
            Optional: Enable access to women peer communities, live group chats, picture sharing, mentor requests, and mentorship applications. You can change this anytime in Settings.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 shrink-0" role="group" aria-label="Mentorship and Community participation">
          <button
            type="button"
            onClick={() => setMentorshipChoice(true)}
            aria-pressed={mentorshipEnabled}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              mentorshipEnabled
                ? 'bg-[#243B5A] text-white border-[#243B5A] shadow-xs'
                : 'bg-white text-[#243B5A] border-[#DDD5D7] hover:bg-[#FFFCFA]'
            }`}
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => setMentorshipChoice(false)}
            aria-pressed={!mentorshipEnabled}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              !mentorshipEnabled
                ? 'bg-[#A84F70] text-white border-[#A84F70] shadow-xs'
                : 'bg-white text-[#525666] border-[#DDD5D7] hover:bg-[#FFFCFA]'
            }`}
          >
            No
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SUPPORT_REQUIREMENT_OPTIONS.map((opt) => {
          const isChecked = selectedNeeds.includes(opt.id);
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onToggleNeed(opt.id)}
              className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                isChecked
                  ? 'border-[#A84F70] bg-[#F8E8ED]/40 ring-2 ring-[#D58AA0]/50 shadow-xs'
                  : 'border-[#E9E4E5] bg-white hover:border-[#D58AA0]/60 hover:bg-[#FFFCFA]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                  isChecked ? 'bg-[#A84F70] border-[#A84F70] text-white' : 'border-[#D58AA0]/60 bg-white'
                }`}
              >
                {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-[#A84F70] shrink-0" />
                    <span>{opt.title}</span>
                  </span>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-[#525666]">
                    {opt.tag}
                  </span>
                </div>
                <p className="text-[11px] text-[#555] mt-1 leading-relaxed">
                  {opt.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
