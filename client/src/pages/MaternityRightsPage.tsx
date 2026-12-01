import React, { useState } from 'react';
import {
  CheckCircle2,
  FileQuestion,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { RaiseTicketModal } from '../components/tickets/RaiseTicketModal';

interface MaternityRightsPageProps {
  onNavigate: (tab: string) => void;
}

const STATUTORY_RIGHTS = [
  {
    title: '26 Weeks Paid Maternity Leave',
    detail:
      'Under the Maternity Benefit (Amendment) Act, 2017, eligible women employees are entitled to 26 weeks of paid leave (up to 8 weeks before expected delivery and the remainder post-delivery) for the first two children.',
    badge: 'Section 5 • Statutory Entitlement',
  },
  {
    title: 'Protection Against Dismissal or Pay Reduction',
    detail:
      'Employers cannot dismiss, discharge, or reduce pay/service conditions solely on account of pregnancy or absence during statutory maternity leave.',
    badge: 'Section 12 • Job Security',
  },
  {
    title: 'Work From Home & Light-Duty Accommodations',
    detail:
      'Where the nature of work permits, employers may mutually agree to work-from-home arrangements beyond the leave period, and pregnant employees can request exemption from arduous work before leave begins.',
    badge: 'Section 5(5) • Flexible Work',
  },
  {
    title: 'Mandatory Creche & Nursing Breaks',
    detail:
      'Establishments with 50 or more employees must provide creche facilities within a prescribed distance and allow four creche visits per day, in addition to two paid nursing breaks until the child reaches 15 months.',
    badge: 'Section 11A • Workplace Care',
  },
];

const CHECKLIST_ITEMS = [
  'Confirm minimum 80 working days in the 12 months preceding expected delivery date',
  'Submit written maternity leave notice (Form 6 / HR portal) with expected delivery certificate',
  'Request written confirmation of 26-week paid leave schedule and medical bonus eligibility',
  'Confirm continuity of health insurance, variable bonus, and appraisal protection during leave',
];

export const MaternityRightsPage: React.FC<MaternityRightsPageProps> = ({
  onNavigate,
}) => {
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [isRaiseTicketOpen, setIsRaiseTicketOpen] = useState(false);

  const toggleItem = (idx: number) => {
    setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Scale className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Maternity Rights & Legal Protections</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Maternity Benefit Act 2017 & Workplace Rights
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8] max-w-2xl">
              Understand your paid leave entitlements, job protection guarantees, and flexible accommodation rights.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('pregnancy-leave-planner')}
              className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all"
            >
              Open Leave Planner
            </button>
            <button
              type="button"
              onClick={() => setIsRaiseTicketOpen(true)}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5"
            >
              <FileQuestion className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Request HR / Legal Guidance</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {STATUTORY_RIGHTS.map((right) => (
            <div
              key={right.title}
              className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#A84F70] mb-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{right.badge}</span>
                </div>
                <h2 className="text-base font-bold text-[#243B5A]">{right.title}</h2>
                <p className="text-xs text-[#525666] mt-2 leading-relaxed">{right.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Documentation & HR Checklist
          </h2>
          <p className="text-xs text-[#525666]">
            Track key workplace steps before starting your maternity leave.
          </p>
          <div className="space-y-2.5">
            {CHECKLIST_ITEMS.map((item, idx) => (
              <label
                key={item}
                className={`p-3 rounded-2xl border flex items-start gap-2.5 cursor-pointer text-xs transition-colors ${
                  checkedItems[idx]
                    ? 'bg-emerald-50/50 border-emerald-200 text-[#243B5A]'
                    : 'bg-[#FFFCFA] border-[#E9E4E5] text-[#292D35]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(checkedItems[idx])}
                  onChange={() => toggleItem(idx)}
                  className="mt-0.5 rounded border-[#E9E4E5] text-[#243B5A]"
                />
                <span>{item}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('schemes')}
            className="w-full py-2.5 rounded-xl bg-[#F8E8ED] text-[#A84F70] font-bold text-xs hover:bg-[#D58AA0]/20 transition-colors"
          >
            View PMMVY & Govt Benefits
          </button>
        </div>
      </div>

      <RaiseTicketModal
        isOpen={isRaiseTicketOpen}
        onClose={() => setIsRaiseTicketOpen(false)}
        onTicketCreated={() => onNavigate('tickets')}
      />
    </div>
  );
};

