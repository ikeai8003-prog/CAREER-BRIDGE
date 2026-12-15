import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Circle, Loader2, ShieldCheck, Copy, Flag, BookOpen, GraduationCap, Send, Sparkles, UserPlus, Coffee } from 'lucide-react';
import api from '../../services/api';

const ICON: Record<string, React.ElementType> = {
  JOINED: UserPlus, BREAK: Coffee, PLAN: Flag, PASSPORT: BookOpen, PATH: GraduationCap, MODULE: CheckCircle2,
  EXAM: Award, APPLIED: Send, BADGE: ShieldCheck,
};
const fmt = (v?: string | null) => (v ? new Date(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Her journey on CareerBridge from real records, the job-ready checklist, and the signed badge. */
export const PassportJourney: React.FC<{ onNavigate?: (tab: string) => void }> = ({ onNavigate }) => {
  const [j, setJ] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = () => api.getPassportJourney().then(setJ).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const getBadge = async () => {
    setBusy(true); setError(null);
    try { await api.issuePassportBadge(); await load(); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  if (!j) return error ? <p className="text-sm text-rose-700">{error}</p> : <div className="cb-skeleton h-48 rounded-2xl" />;
  const c = j.checklist;
  const badge = j.badges?.[0];
  const verifyUrl = badge ? `${window.location.origin}/verify/${badge.id}` : '';
  const steps = [
    { done: c.planSaved, label: 'Career plan saved', go: 'assistant-career' },
    { done: c.modulesTotal > 0 && c.modulesCompleted === c.modulesTotal, label: c.modulesTotal ? `Training modules passed: ${c.modulesCompleted} of ${c.modulesTotal}` : 'Start a learning path', go: 'learning-path' },
    { done: c.finalExamPassed, label: 'Final exam passed', go: 'learning-path' },
    { done: c.applications > 0, label: c.applications ? `Applied to ${c.applications} job${c.applications === 1 ? '' : 's'}` : 'Apply to a job', go: 'jobs' },
  ];

  return (
    <section className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E9E4E5] space-y-5" aria-label="My CareerBridge journey">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-[#243B5A]">My CareerBridge journey</h2>
          <p className="text-sm text-[#4F6B8A]">{j.jobReady ? `Job-ready for ${j.readyFor} since ${fmt(j.readyAt)}.` : j.rule}</p>
        </div>
        {j.jobReady && !badge && (
          <button type="button" disabled={busy} onClick={getBadge} className="min-h-[44px] px-5 rounded-full bg-[#A84F70] text-white text-sm font-semibold inline-flex items-center gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />} Get my CareerBridge badge
          </button>
        )}
      </div>
      {error && <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>}

      {badge && (
        <div className="p-4 rounded-2xl border-2 border-[#A84F70]/40 bg-gradient-to-br from-[#FFF5F8] to-white flex flex-wrap items-center gap-4 cb-pop">
          <div className="w-16 h-16 rounded-full bg-[#243B5A] text-white flex items-center justify-center shrink-0"><ShieldCheck className="w-8 h-8" /></div>
          <div className="flex-1 min-w-[200px]">
            <p className="text-xs font-bold text-[#A84F70] tracking-wide">CAREERBRIDGE VERIFIED · JOB-READY</p>
            <p className="font-bold text-[#243B5A]">{badge.payload.name} · {badge.payload.targetRole}</p>
            <p className="text-xs text-[#4F6B8A]">{badge.payload.pathTitle} · final exam {badge.payload.finalScore}/{badge.payload.finalTotal} · issued {fmt(badge.issuedAt)}</p>
            <p className="text-[11px] text-gray-500 mt-1">Digitally signed by CareerBridge. Anyone can check it at the link.</p>
          </div>
          <button type="button" onClick={() => { navigator.clipboard?.writeText(verifyUrl).then(() => setCopied(true)).catch(() => undefined); }}
            className="min-h-[40px] px-4 rounded-full border border-[#E8DDE2] text-sm font-semibold text-[#243B5A] inline-flex items-center gap-1.5">
            <Copy className="w-4 h-4" /> {copied ? 'Link copied' : 'Copy verify link'}
          </button>
        </div>
      )}

      <div>
        <p className="text-sm font-semibold text-[#243B5A] mb-2">Ready for work</p>
        <ul className="grid sm:grid-cols-2 gap-2">
          {steps.map((s) => (
            <li key={s.label}>
              <button type="button" onClick={() => !s.done && onNavigate?.(s.go)} className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9E4E5] flex items-center gap-2 text-left text-sm">
                {s.done ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <Circle className="w-5 h-5 text-[#C9B6BF] shrink-0" />}
                <span className={s.done ? 'text-[#243B5A]' : 'text-[#4F6B8A]'}>{s.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="text-sm font-semibold text-[#243B5A] mb-2 flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-[#A84F70]" /> Timeline</p>
        {j.events.length === 0 ? <p className="text-sm text-[#4F6B8A]">Your steps on CareerBridge will appear here.</p> : (
          <ol className="relative border-l-2 border-[#F1E7EB] ml-2 space-y-3">
            {j.events.map((e: any, i: number) => {
              const Icon = ICON[e.type] || Circle;
              return (
                <li key={i} className="ml-4">
                  <span className="absolute -left-[11px] mt-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#F1E7EB] flex items-center justify-center"><Icon className="w-3 h-3 text-[#A84F70]" /></span>
                  <p className="text-sm font-semibold text-[#243B5A]">{e.title}</p>
                  <p className="text-xs text-[#4F6B8A]">{[fmt(e.at), e.detail].filter(Boolean).join(' · ')}</p>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
};
