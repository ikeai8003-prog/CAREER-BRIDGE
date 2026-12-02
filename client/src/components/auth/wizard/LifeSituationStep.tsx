import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { LifeSituation } from '../../../types';
import { LIFE_SITUATION_OPTIONS } from '../../../config/onboardingOptions';

interface LifeSituationStepProps {
  value: LifeSituation | '';
  onChange: (situation: LifeSituation) => void;
  pregnancyStage: string;
  onPregnancyStageChange: (val: string) => void;
  expectedDeliveryDate: string;
  onExpectedDeliveryDateChange: (val: string) => void;
  leaveStartDate: string;
  onLeaveStartDateChange: (val: string) => void;
  expectedReturnDate: string;
  onExpectedReturnDateChange: (val: string) => void;
}

export const LifeSituationStep: React.FC<LifeSituationStepProps> = ({
  value,
  onChange,
  pregnancyStage,
  onPregnancyStageChange,
  expectedDeliveryDate,
  onExpectedDeliveryDateChange,
  leaveStartDate,
  onLeaveStartDateChange,
  expectedReturnDate,
  onExpectedReturnDateChange,
}) => {
  return (
    <div className="space-y-4 animate-fade-in">
      <div>
        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#243B5A]">
          What best describes your current situation?
        </h3>
        <p className="text-xs text-[#525666] mt-1">
          Select one primary option below. Every option includes a clear description to help you choose.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {LIFE_SITUATION_OPTIONS.map((opt) => {
          const isSelected = value === opt.id;
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(opt.id)}
              className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                isSelected
                  ? 'border-[#A84F70] bg-[#F8E8ED]/40 ring-2 ring-[#D58AA0]/50 shadow-xs'
                  : 'border-[#E9E4E5] bg-white hover:border-[#D58AA0]/60 hover:bg-[#FFFCFA]'
              }`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${opt.accent}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#243B5A]">{opt.title}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-[#A84F70] shrink-0" />}
                </div>
                <p className="text-[11px] text-[#555] mt-1 leading-relaxed">
                  {opt.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {value === 'PREGNANT' && (
        <div className="p-4 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#243B5A] mb-1">
              Current Trimester / Stage (Optional)
            </label>
            <select
              value={pregnancyStage}
              onChange={(e) => onPregnancyStageChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
            >
              <option value="">Prefer not to say</option>
              <option value="First Trimester">First Trimester (Weeks 1–12)</option>
              <option value="Second Trimester">Second Trimester (Weeks 13–26)</option>
              <option value="Third Trimester">Third Trimester (Weeks 27–40)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#243B5A] mb-1">
              Expected Delivery Date (Optional)
            </label>
            <input
              type="date"
              value={expectedDeliveryDate}
              onChange={(e) => onExpectedDeliveryDateChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
            />
          </div>
        </div>
      )}

      {value === 'MATERNITY_LEAVE' && (
        <div className="p-4 rounded-2xl bg-[#E8F0F8]/40 border border-[#7696B8]/30 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#243B5A] mb-1">
              Leave Start Date (Optional)
            </label>
            <input
              type="date"
              value={leaveStartDate}
              onChange={(e) => onLeaveStartDateChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#243B5A] mb-1">
              Planned Return Date (Optional)
            </label>
            <input
              type="date"
              value={expectedReturnDate}
              onChange={(e) => onExpectedReturnDateChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
