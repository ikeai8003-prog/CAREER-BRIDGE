import React, { useEffect, useMemo, useState } from 'react';
import { X, HeartHandshake, Briefcase, PiggyBank, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { useIsMobile } from '../../hooks/useIsMobile';

type Field = { key: string; label: string; type?: 'text' | 'date' | 'number'; placeholder?: string };
type SectionId = 'health' | 'career' | 'money';

/** Fields per section. Health asks pregnancy fields only for pregnant / maternity users. */
export function sectionFields(lifeSituation?: string | null): Record<SectionId, Field[]> {
  const pregnant = lifeSituation === 'PREGNANT';
  const maternity = lifeSituation === 'MATERNITY_LEAVE' || lifeSituation === 'MATERNITY_RETURN';
  return {
    health: [
      ...(pregnant ? [{ key: 'expectedDeliveryDate', label: 'Expected due date', type: 'date' as const }] : []),
      ...(pregnant || maternity ? [{ key: 'preferredHospitalName', label: 'Preferred hospital', placeholder: 'e.g. Cloudnine, Bengaluru' }] : []),
      ...(maternity ? [{ key: 'expectedReturnDate', label: 'Planned return-to-work date', type: 'date' as const }] : []),
      { key: 'childcarePreference', label: 'Childcare preference', placeholder: 'e.g. Creche near office, family support' },
    ],
    career: [
      { key: 'previousRole', label: 'Previous role', placeholder: 'e.g. QA Analyst' },
      { key: 'skills', label: 'Your skills (comma separated)', placeholder: 'e.g. SQL, Excel, Testing' },
      { key: 'targetRole', label: 'Role you want next', placeholder: 'e.g. Data Analyst' },
      { key: 'breakDuration', label: 'Career break length', placeholder: 'e.g. 2 years' },
      { key: 'preferredLocation', label: 'Preferred location', placeholder: 'e.g. Pune, Remote' },
    ],
    money: [
      { key: 'income', label: 'Expected monthly income', type: 'number', placeholder: 'e.g. 60000' },
      { key: 'expenses', label: 'Monthly household expenses', type: 'number', placeholder: 'e.g. 35000' },
    ],
  };
}

/** Completion % from profile fields + whether a budget exists (pure, unit-tested). */
export function profileCompletion(profile: any, hasBudget: boolean) {
  const f = sectionFields(profile?.lifeSituation);
  const filled = (k: string) => !!String(profile?.[k] ?? '').trim();
  const sec = {
    health: f.health.filter((x) => filled(x.key)).length / f.health.length,
    career: f.career.filter((x) => filled(x.key)).length / f.career.length,
    money: hasBudget ? 1 : 0,
  };
  const total = f.health.length + f.career.length + 1;
  const done = f.health.filter((x) => filled(x.key)).length + f.career.filter((x) => filled(x.key)).length + (hasBudget ? 1 : 0);
  return { percent: Math.round((done / total) * 100), sections: sec };
}

const META: Record<SectionId, { title: string; why: string; icon: React.ElementType }> = {
  health: { title: 'Health & family', why: 'Personalises your journey, hospital suggestions and reminders.', icon: HeartHandshake },
  career: { title: 'Career', why: 'Lets your Career Mentor match jobs, test skills and plan learning.', icon: Briefcase },
  money: { title: 'Money (optional)', why: 'Creates your first budget so the Finance Planner can help right away.', icon: PiggyBank },
};

export const ProfileCompletionPanel: React.FC<{ open: boolean; onClose: () => void; onDone?: () => void }> = ({ open, onClose, onDone }) => {
  const { user, refreshUser } = useAuth();
  const mobile = useIsMobile();
  const profile = user?.profile as any;
  const fields = useMemo(() => sectionFields(profile?.lifeSituation), [profile?.lifeSituation]);
  const [hasBudget, setHasBudget] = useState(false);
  const [section, setSection] = useState<SectionId>('career');
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api.getBudget().then((r: any) => setHasBudget(!!r?.budget)).catch(() => setHasBudget(false));
    const init: Record<string, string> = {};
    [...fields.health, ...fields.career].forEach((x) => { init[x.key] = String(profile?.[x.key] ?? ''); });
    setForm(init);
    setError(null);
    setSection(profile?.lifeSituation === 'PREGNANT' || profile?.lifeSituation === 'MATERNITY_LEAVE' ? 'health' : 'career');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !user) return null;
  const { percent, sections } = profileCompletion(profile, hasBudget);

  const save = async () => {
    setSaving(true); setError(null);
    try {
      if (section === 'money') {
        const income = Number(form.income || 0), expenses = Number(form.expenses || 0);
        if (income <= 0) throw new Error('Please enter your expected monthly income.');
        // first budget: total expenses go to "other" until the user splits them on the Money page
        await api.saveBudget({ expectedReturnSalary: income, otherExpenses: Math.max(0, expenses) });
        setHasBudget(true);
      } else {
        const payload: Record<string, string | null> = {};
        fields[section].forEach((x) => { payload[x.key] = form[x.key]?.trim() || null; });
        await api.updateProfile(payload);
        await refreshUser();
      }
      const next: SectionId | null = section === 'health' ? 'career' : section === 'career' ? 'money' : null;
      if (next) setSection(next); else { onDone?.(); onClose(); }
    } catch (e: any) {
      setError(e.message || 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const R = 22, C = 2 * Math.PI * R;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Complete your profile">
      <div className="absolute inset-0 bg-black/30 cb-fade-in" onClick={onClose} />
      <div className={mobile
        ? 'absolute inset-x-0 bottom-0 max-h-[90vh] overflow-y-auto bg-white rounded-t-3xl shadow-2xl cb-sheet-up'
        : 'absolute right-0 top-0 h-full w-[420px] max-w-full overflow-y-auto bg-white shadow-2xl cb-panel-in'}
        style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
        <div className="sticky top-0 bg-white/95 backdrop-blur px-5 pt-5 pb-3 border-b border-[#F1E7EB] flex items-center gap-4">
          <svg width="56" height="56" viewBox="0 0 56 56" aria-label={`Profile ${percent}% complete`}>
            <circle cx="28" cy="28" r={R} fill="none" stroke="#F3E8F0" strokeWidth="6" />
            <circle cx="28" cy="28" r={R} fill="none" stroke="url(#cbRing)" strokeWidth="6" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - percent / 100)} transform="rotate(-90 28 28)"
              style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)' }} />
            <defs><linearGradient id="cbRing"><stop stopColor="#471C6B" /><stop offset="1" stopColor="#C3317A" /></linearGradient></defs>
            <text x="28" y="32" textAnchor="middle" fontSize="13" fontWeight="700" fill="#471C6B">{percent}%</text>
          </svg>
          <div className="flex-1">
            <h2 className="font-bold text-[#243B5A]">Complete your profile</h2>
            <p className="text-xs text-[#4F6B8A]">Your assistants use this to help you. Skip anything you like.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded-lg text-gray-500 hover:bg-gray-100"><X className="w-5 h-5" /></button>
        </div>

        <div className="px-5 pt-4 flex gap-2">
          {(Object.keys(META) as SectionId[]).map((id) => {
            const Icon = META[id].icon;
            const done = sections[id] >= 1;
            return (
              <button key={id} type="button" onClick={() => setSection(id)}
                className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-xl border text-[11px] font-semibold transition ${section === id ? 'border-[#C3317A] bg-[#FFF5F9] text-[#471C6B]' : 'border-[#EEE4EA] text-[#4F6B8A]'}`}>
                {done ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <Icon className="w-5 h-5" />}
                {META[id].title.replace(' (optional)', '')}
              </button>
            );
          })}
        </div>

        <div className="px-5 pt-4 space-y-3 cb-rise" key={section}>
          <p className="text-xs text-[#4F6B8A]">{META[section].why}</p>
          {section === 'money' && hasBudget && (
            <p className="text-sm text-emerald-700 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> You already have a budget. Edit it on the Money page.</p>
          )}
          {!(section === 'money' && hasBudget) && fields[section].map((x) => (
            <label key={x.key} className="block">
              <span className="block text-xs font-semibold text-[#243B5A] mb-1">{x.label}</span>
              <input type={x.type || 'text'} value={form[x.key] || ''} placeholder={x.placeholder}
                min={x.type === 'number' ? 0 : undefined}
                onChange={(e) => setForm((f) => ({ ...f, [x.key]: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E8DDE2] text-sm focus:outline-none focus:ring-2 focus:ring-[#C3317A]/30" />
            </label>
          ))}
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex gap-2 pt-1">
            {!(section === 'money' && hasBudget) && (
              <button type="button" onClick={save} disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-gradient-to-r from-[#471C6B] to-[#C3317A] text-white text-sm font-semibold disabled:opacity-60">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save &amp; continue
              </button>
            )}
            <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-full border border-[#E8DDE2] text-sm text-[#4F6B8A]">Later</button>
          </div>
        </div>
      </div>
    </div>
  );
};
