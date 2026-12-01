import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  Baby,
  Calendar,
  CheckCircle2,
  Clock,
  Building2,
  ShieldCheck,
  Scale,
  Sparkles,
  HelpCircle,
  AlertCircle,
} from 'lucide-react';

interface PregnancyChildcarePlanningPageProps {
  onNavigate: (tab: string) => void;
}

interface ChecklistSection {
  category: string;
  items: string[];
}

const NEWBORN_ESSENTIALS: ChecklistSection[] = [
  {
    category: 'Clothing & Swaddles',
    items: [
      '6–8 soft organic cotton onesies (front-snap)',
      '4–6 cotton swaddle wraps & sleep sacks',
      '3–4 soft caps / mittens for scratch protection',
      'Baby-safe mild laundry detergent',
    ],
  },
  {
    category: 'Feeding & Nursing',
    items: [
      'Sterilized glass / BPA-free bottles (if formula or pumping)',
      'Silicone breast pump & milk storage bags',
      'Burp cloths & organic muslin feeding bibs',
      'Nursing pillow for ergonomic back support',
    ],
  },
  {
    category: 'Diapering & Bathing',
    items: [
      'Newborn-size soft diapers (or reusable cloth diapers)',
      'Fragrance-free water wipes & zinc oxide barrier cream',
      'Tear-free pediatric baby wash & soft hooded towels',
      'Baby nail clippers & digital rectal/axillary thermometer',
    ],
  },
  {
    category: 'Nursery & Sleep Safety',
    items: [
      'Firm mattress crib/bassinet with tight fitted sheet',
      'Zero loose blankets/pillows in sleep area (SIDS prevention)',
      'Cool-mist ultrasonic room humidifier',
      'Dimmable warm nightlight for night feeds',
    ],
  },
];

const VACCINATION_SCHEDULE = [
  { age: 'At Birth', vaccines: 'BCG, OPV-0, Hepatitis B (Birth Dose)', route: 'Intradermal / Oral / IM', notes: 'Administered before hospital discharge' },
  { age: '6 Weeks', vaccines: 'Pentavalent-1 (DTP+HepB+Hib), OPV-1, Rota-1, PCV-1', route: 'IM / Oral', notes: 'Core pediatric protective immunization' },
  { age: '10 Weeks', vaccines: 'Pentavalent-2, OPV-2, Rota-2', route: 'IM / Oral', notes: 'Second booster dose' },
  { age: '14 Weeks', vaccines: 'Pentavalent-3, OPV-3, Rota-3, PCV-2, IPV', route: 'IM / Oral', notes: 'Completes primary infant series' },
  { age: '9–12 Months', vaccines: 'MR-1 (Measles-Rubella), PCV Booster, JE-1', route: 'Subcutaneous / IM', notes: 'First-year completion milestone' },
];

export const PregnancyChildcarePlanningPage: React.FC<PregnancyChildcarePlanningPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const profile = user?.profile;

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('careerbridge_childcare_checklist');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem('careerbridge_childcare_checklist', JSON.stringify(checkedItems));
  }, [checkedItems]);

  const toggleItem = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalItems = NEWBORN_ESSENTIALS.reduce((acc, cat) => acc + cat.items.length, 0);
  const completedCount = Object.values(checkedItems).filter(Boolean).length;
  const progressPct = Math.round((completedCount / totalItems) * 100);

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
              <Users className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Childcare & Infant Readiness</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Newborn Essentials, Immunizations & Crèche Planning
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8] max-w-2xl">
              Organize your baby care essentials, follow India&apos;s National Immunization Schedule, and plan workplace crèche rights before your return.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pregnancy-rights')}
            className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
          >
            <Scale className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Crèche Legal Mandate</span>
          </button>
        </div>
      </div>

      {/* Checklist Progress */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-base font-bold text-[#243B5A]">Newborn Preparation Checklist</h3>
          <p className="text-xs text-[#525666]">
            {completedCount} of {totalItems} items prepared ({progressPct}%)
          </p>
        </div>
        <div className="w-full sm:w-64 bg-[#E9E4E5] rounded-full h-2.5 overflow-hidden">
          <div
            className="bg-gradient-to-r from-[#243B5A] to-[#A84F70] h-full rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Essentials Checklist Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {NEWBORN_ESSENTIALS.map((cat) => (
          <div key={cat.category} className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-3">
            <h4 className="font-bold text-sm text-[#243B5A] flex items-center gap-2">
              <Baby className="w-4 h-4 text-[#A84F70]" />
              <span>{cat.category}</span>
            </h4>
            <div className="space-y-2">
              {cat.items.map((item) => {
                const isChecked = !!checkedItems[item];
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleItem(item)}
                    className="w-full p-2.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-left text-xs flex items-center justify-between gap-2 transition-colors hover:border-[#D58AA0]"
                  >
                    <span className={isChecked ? 'line-through text-[#525666]' : 'text-[#243B5A] font-medium'}>
                      {item}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 ${
                        isChecked
                          ? 'bg-[#A84F70] border-[#A84F70] text-white'
                          : 'border-[#E9E4E5] bg-white'
                      }`}
                    >
                      {isChecked && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* National Immunization Schedule Table */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
        <div>
          <h3 className="font-serif text-base font-bold text-[#243B5A]">
            National Immunization Schedule (NIS) – India
          </h3>
          <p className="text-xs text-[#525666]">
            Government of India Universal Immunization Programme (UIP) infant schedule
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#243B5A]">
            <thead className="bg-[#FFFCFA] text-[#525666] font-bold border-b border-[#E9E4E5]">
              <tr>
                <th className="py-2.5 px-3">Age / Timeline</th>
                <th className="py-2.5 px-3">Vaccines</th>
                <th className="py-2.5 px-3">Route</th>
                <th className="py-2.5 px-3">Clinical Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9E4E5]">
              {VACCINATION_SCHEDULE.map((row) => (
                <tr key={row.age} className="hover:bg-[#FFFCFA]">
                  <td className="py-3 px-3 font-bold text-[#A84F70]">{row.age}</td>
                  <td className="py-3 px-3 font-semibold">{row.vaccines}</td>
                  <td className="py-3 px-3 text-[#525666]">{row.route}</td>
                  <td className="py-3 px-3 text-[11px] text-[#525666]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Statutory Crèche Rights Card */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#F8E8ED]/50 to-white border border-[#D58AA0]/40 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold border border-[#D58AA0]/30">
            <Scale className="w-3 h-3 text-[#A84F70]" />
            <span>Maternity Benefit Act 2017 • Section 11A</span>
          </div>
          <h4 className="font-serif text-base font-bold text-[#243B5A]">Mandatory Workplace Crèche Entitlement</h4>
          <p className="text-xs text-[#525666] max-w-xl">
            Establishments with 50 or more employees are legally required to provide a crèche facility within 500 meters and permit 4 visits daily, including rest intervals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('pregnancy-rights')}
          className="px-4 py-2 rounded-xl bg-[#243B5A] text-white font-bold text-xs hover:bg-[#1B2E46] transition-colors shrink-0"
        >
          View Full Legal Rights
        </button>
      </div>
    </div>
  );
};

