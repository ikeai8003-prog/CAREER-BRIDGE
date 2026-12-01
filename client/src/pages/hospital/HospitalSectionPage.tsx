import React from 'react';
import { Building2, ShieldCheck } from 'lucide-react';

interface HospitalSectionPageProps {
  title: string;
  description: string;
  phaseLabel: string;
  onNavigate: (tab: string) => void;
}

export const HospitalSectionPage: React.FC<HospitalSectionPageProps> = ({
  title,
  description,
  phaseLabel,
  onNavigate,
}) => {
  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-3">
            <Building2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
            <span>Hospital Portal • {phaseLabel}</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold">{title}</h1>
          <p className="text-xs text-[#E8F0F8] mt-1 max-w-2xl">{description}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('hospital')}
          className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] shrink-0"
        >
          Back to Hospital Dashboard
        </button>
      </div>

      <div className="p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex items-start gap-4">
        <div className="w-11 h-11 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-[#243B5A]">{title} Module Ready</h2>
          <p className="text-xs text-[#525666] leading-relaxed">
            This dedicated Hospital Portal route is active and isolated to authenticated hospital staff. Full interactive workflows and database tables for this module will be enabled in {phaseLabel}.
          </p>
        </div>
      </div>
    </div>
  );
};

