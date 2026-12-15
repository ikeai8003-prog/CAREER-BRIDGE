import React, { useEffect, useRef, useState } from 'react';
import { navigateTo } from '../services/router';
import { Formatted } from '../components/common/Formatted';
import { firstOccurrence } from '../utils/localTime';
import { Bot, Send, RotateCcw, CheckCircle2, Loader2, AlertCircle, Wrench, Paperclip, Camera, ShieldAlert } from 'lucide-react';
import api from '../services/api';
import { ThinkingSteps, applyStepEvent, LiveStep } from '../components/agents/ThinkingSteps';
import { ReportScanning } from '../components/agents/ReportScanning';
import { refreshReminderNotifications, requestReminderPermission } from '../native/reminderNotifications';

interface ResumeAnalysis {
  advice: { roadmap: { phase: string; actions: string[] }[]; roles: string[]; summary: string };
  gaps: { currentBreak?: { months: number } | null };
}
type Msg = { role: 'user' | 'assistant'; content: string; proposals?: Proposal[]; tools?: string[]; report?: Report; resume?: ResumeAnalysis };
interface ReportTest { name: string; value: string; unit?: string | null; reference?: string | null; status: 'LOW' | 'NORMAL' | 'HIGH' | 'UNKNOWN' }
interface Report {
  reportType: string; reportDate?: string | null; labName?: string | null; advice?: string | null; source?: string;
  tests: ReportTest[]; abnormalCount: number; needsPromptAttention: boolean;
}
interface Proposal {
  type: string;
  title?: string; goal?: string; phases?: { name: string; actions: string[] }[];   // career plan
  targetAmount?: number; targetDate?: string | null; reason?: string;              // savings goal
  changes?: Record<string, number>; previous?: Record<string, number> | null;      // budget update
  reminderType?: string; firstDueLocal?: string; repeat?: string; notes?: string;   // reminder
  targetRole?: string; modules?: { title: string; objectives: string[] }[];   // learning path
  name?: string; doseText?: string; times?: string[]; startDate?: string; endDate?: string | null; source?: string; instructions?: string;   // medicine
  hospitalId?: string; hospitalName?: string; doctorName?: string; appointmentDate?: string; appointmentTime?: string; purpose?: string; visitType?: string;   // appointment
  quizId?: string; skill?: string; questions?: { question: string; options: string[] }[];  // skill quiz
  courses?: { courseId: string; title: string; reason?: string }[];                // learning plan
}

const BUDGET_LABELS: Record<string, string> = {
  expectedReturnSalary: 'Monthly salary', otherIncome: 'Other income', childcareExpense: 'Childcare',
  housingExpense: 'Housing', transportExpense: 'Transport', healthcareExpense: 'Healthcare',
  otherExpenses: 'Other expenses', targetSavings: 'Savings target',
};

const AGENTS: Record<string, { title: string; intro: string; starters: string[] }> = {
  career: {
    title: 'Career Mentor',
    intro: 'Upload your resume (📎) for a full career analysis and 90-day plan, or ask me anything: skill check, learning plan, matching jobs, mock interview. I remember our past chats.',
    starters: [
      'Test my skills for my target role',
      'Build my learning plan',
      'Which jobs here match my profile?',
      'Start a mock interview',
    ],
  },
  report: {
    title: 'Health Reports',
    intro: 'Upload a lab report (PDF or photo). I will read it, highlight results outside the normal range in simple words, and suggest reminders from the advice. I am not a doctor; always discuss results with yours.',
    starters: [
      'What do my latest results mean?',
      'Compare with my previous report',
      'Remind me to take my iron tablet daily at 2 PM',
      'What questions should I ask my doctor?',
    ],
  },
};

const STATUS_STYLE: Record<string, string> = {
  LOW: 'bg-amber-100 text-amber-800', HIGH: 'bg-rose-100 text-rose-800',
  NORMAL: 'bg-emerald-100 text-emerald-800', UNKNOWN: 'bg-gray-100 text-gray-600',
};
const REPEAT_LABEL: Record<string, string> = { NONE: 'Once', DAILY: 'Every day', WEEKLY: 'Every week' };
const fmtLocal = (v?: string) => {
  if (!v) return '';
  const d = new Date(v);
  return isNaN(d.getTime()) ? v : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

/** Short haptic tick on Android (WebView supports navigator.vibrate); silently ignored elsewhere. */
const vibrate = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };

const TOOL_LABELS: Record<string, string> = {
  get_my_profile: 'Read your profile',
  analyze_skill_gap: 'Skill gap analysis',
  find_matching_jobs: 'Matched jobs',
  find_courses: 'Searched courses',
  get_my_applications: 'Checked applications',
  propose_career_plan: 'Drafted a plan',
  get_my_finances: 'Read your budget',
  calculate_return_to_work: 'Return-to-work calculation',
  plan_savings_goal: 'Savings calculation',
  get_matching_schemes: 'Matched schemes',
  get_my_reminders: 'Checked reminders',
  get_my_saved_reports: 'Checked saved reports',
  propose_reminder: 'Drafted a reminder',
  get_my_care_hospital: 'Checked your hospital and free times',
  propose_appointment: 'Drafted a booking',
  check_symptoms: 'Checked your symptoms',
  get_my_medicines: 'Checked your medicines',
  propose_medicine_schedule: 'Drafted a medicine schedule',
  safety_check: 'Safety check',
  get_my_recommendations: 'Checked your personal picks',
  propose_learning_path: 'Designed a learning path',
  get_my_assessments: 'Checked past quizzes',
  find_learning_resources: 'Searched resources',
  propose_skill_quiz: 'Created a quiz',
  propose_learning_plan: 'Drafted a learning plan',
  propose_weekly_checkin: 'Drafted a check-in',
};


/** Interactive skill quiz. Answers are graded on the server against a key the browser never sees. */
const QuizCard: React.FC<{ p: Proposal }> = ({ p }) => {
  const qs = p.questions || [];
  const [ans, setAns] = useState<(number | null)[]>(() => qs.map(() => null));
  const [res, setRes] = useState<Awaited<ReturnType<typeof api.gradeCareerQuiz>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setErr(null);
    try { setRes(await api.gradeCareerQuiz(p.quizId || '', ans.map((a) => a ?? 0))); }
    catch (e: any) { setErr(e.message || 'Could not grade the quiz.'); }
    finally { setBusy(false); }
  };
  const pct = res ? Math.round((res.score / res.total) * 100) : 0;
  return (
    <div className="mt-3 p-3 rounded-xl bg-white border border-[#471C6B]/25 cb-rise">
      <p className="text-[10px] uppercase tracking-wide font-semibold text-[#471C6B]">Skill check · {p.skill}</p>
      {res && (
        <div className="flex items-center gap-3 mt-2 p-2 rounded-lg bg-[#F8F2FB]">
          <svg width="52" height="52" viewBox="0 0 52 52" className="shrink-0" aria-label={`${pct}%`}>
            <circle cx="26" cy="26" r="21" fill="none" stroke="#EADFF0" strokeWidth="5" />
            <circle cx="26" cy="26" r="21" fill="none" stroke={pct >= 80 ? '#059669' : pct >= 50 ? '#C3317A' : '#D97706'} strokeWidth="5"
              strokeLinecap="round" transform="rotate(-90 26 26)" strokeDasharray={2 * Math.PI * 21}
              className="cb-ring-fill" style={{ ['--cb-ring-target' as any]: `${2 * Math.PI * 21 * (1 - pct / 100)}` }} />
            <text x="26" y="30" textAnchor="middle" fontSize="12" fontWeight="700" fill="#471C6B">{res.score}/{res.total}</text>
          </svg>
          <span className="text-xs text-[#4F6B8A]">{res.level} · {pct}%. Saved to your skills. Ask me to build a learning plan for what you missed.</span>
        </div>
      )}
      <ol className="mt-2 space-y-3">
        {qs.map((q, qi) => {
          const r = res?.results[qi];
          return (
            <li key={qi} className="text-xs">
              <p className="font-semibold text-[#243B5A]">{qi + 1}. {q.question}</p>
              <div className="mt-1 grid gap-1">
                {q.options.map((o, oi) => {
                  const picked = ans[qi] === oi;
                  const tone = r ? (oi === r.correctAnswer ? 'border-emerald-400 bg-emerald-50' : picked ? 'border-rose-300 bg-rose-50' : 'border-[#EEE4EA]')
                    : picked ? 'border-[#C3317A] bg-[#FFF5F9]' : 'border-[#EEE4EA] hover:bg-[#FBF7FA]';
                  return (
                    <button key={oi} type="button" disabled={!!res} onClick={() => setAns((a) => a.map((x, k) => (k === qi ? oi : x)))}
                      className={`text-left px-2.5 py-1.5 rounded-lg border transition ${tone}`}>{o}</button>
                  );
                })}
              </div>
              {r && r.explanation && <p className="mt-1 text-[#4F6B8A]">{r.correct ? '✓ ' : '✗ '}{r.explanation}</p>}
            </li>
          );
        })}
      </ol>
      {!res && (
        <button type="button" onClick={submit} disabled={busy || ans.some((a) => a === null)}
          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#471C6B] text-white disabled:opacity-50">
          {busy ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Grading…</> : 'Submit answers'}
        </button>
      )}
      {err && <p className="text-xs text-rose-600 mt-1">{err}</p>}
    </div>
  );
};

export const AssistantPage: React.FC<{ agent?: string; embedded?: boolean }> = ({ agent = 'career', embedded = false }) => {
  const cfg = AGENTS[agent] || AGENTS.career;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, 'saving' | 'saved' | 'error'>>({});
  const [saveErr, setSaveErr] = useState<Record<string, string>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [consent, setConsent] = useState(false);
  const isReport = agent === 'report';
  const isResume = agent === 'career';
  const canUpload = isReport || isResume;
  const [steps, setSteps] = useState<LiveStep[]>([]);
  const [scanFile, setScanFile] = useState<File | null>(null);

  useEffect(() => {
    api.agentHistory(agent)
      .then((r) => setMessages(r.messages || []))
      .catch((e) => setError(e.message));
  }, [agent]);

  // follow the conversation, including each new live step while the agent works
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy, steps.length, scanFile]);

  const send = async (text: string) => {
    const msg = text.trim();
    if (!msg || busy) return;
    setInput('');
    setError(null);
    setMessages((m) => [...m, { role: 'user', content: msg }]);
    setBusy(true);
    setSteps([]);
    try {
      let r;
      try {
        // live steps ("Reading your profile ✓ → Matching jobs …") via Server-Sent Events
        r = await api.agentStream(agent, msg, (ev) => setSteps((st) => applyStepEvent(st, ev)));
      } catch (e: any) {
        // streaming unsupported or interrupted before any answer -> normal request (same agent, same memory)
        if (e?.status && e.status !== 0 && e.status !== 404) throw e;
        r = await api.agentChat(agent, msg);
      }
      setMessages((m) => [...m, { role: 'assistant', content: r.reply, proposals: r.proposals, tools: r.toolsUsed }]);
      vibrate(12);
    } catch (e: any) {
      const busyProvider = e?.status === 502 || /AI provider error|Bad Gateway|Upstream/i.test(e?.message || '');
      setError(busyProvider ? 'The AI service is busy right now. Please try again in a moment.' : (e.message || 'The AI mentor is unavailable right now.'));
    } finally {
      setBusy(false);
      setSteps([]);
    }
  };

  const upload = async (file?: File | null) => {
    if (!file || busy) return;
    if (!consent) { setError(isReport ? 'Please tick the box to confirm you understand this is not medical advice.' : 'Please tick the box to confirm how your resume is used.'); return; }
    setError(null);
    setMessages((m) => [...m, { role: 'user', content: `📄 Uploaded ${file.name}` }]);
    setBusy(true);
    setScanFile(file);
    try {
      if (isResume) {
        const r = await api.analyzeResume(file, consent);
        setMessages((m) => [...m, { role: 'assistant', content: r.reply, resume: { advice: r.advice, gaps: r.gaps } }]);
      } else {
        const r = await api.analyzeReport(file, consent);
        setMessages((m) => [...m, { role: 'assistant', content: r.reply, proposals: r.proposals, tools: r.toolsUsed, report: r.report }]);
      }
    } catch (e: any) {
      setError(e.message || (isResume ? 'Could not analyse the resume.' : 'Could not analyse the report.'));
    } finally {
      setBusy(false);
      setScanFile(null);
      if (fileRef.current) fileRef.current.value = '';
      if (cameraRef.current) cameraRef.current.value = '';
    }
  };

  const saveReport = async (key: string, rep: Report, summary: string) => {
    setSaved((s) => ({ ...s, [key]: 'saving' }));
    try {
      await api.saveHealthReport({
        title: rep.reportType, reportDate: rep.reportDate, labName: rep.labName, source: rep.source,
        tests: rep.tests, advice: rep.advice, summary,
      });
      setSaved((s) => ({ ...s, [key]: 'saved' }));
      vibrate(20);
    } catch {
      setSaved((s) => ({ ...s, [key]: 'error' }));
    }
  };

  const reset = async () => {
    if (!window.confirm('Clear this conversation? The mentor will forget it.')) return;
    try { await api.agentReset(agent); setMessages([]); setError(null); } catch (e: any) { setError(e.message); }
  };

  // User-approved saves go through the normal authenticated APIs (the agent itself never writes).
  const saveProposal = async (key: string, p: Proposal) => {
    setSaved((s) => ({ ...s, [key]: 'saving' }));
    try {
      if (p.type === 'propose_career_plan') {
        const description = [p.goal, ...(p.phases || []).map((ph) => `${ph.name}:\n- ${ph.actions.join('\n- ')}`)]
          .filter(Boolean).join('\n\n');
        await api.addPassportEntry({ category: 'CAREER_GOAL', title: p.title, description });
      } else if (p.type === 'propose_reminder' || p.type === 'propose_weekly_checkin') {
        const due = new Date(p.firstDueLocal || '');   // 'YYYY-MM-DDTHH:MM' is parsed as the user's local time
        if (isNaN(due.getTime())) throw new Error('Invalid time');
        await api.createReminder({
          title: p.title, type: p.reminderType || 'OTHER', notes: p.notes, repeatRule: p.repeat || 'NONE',
          nextDueAt: due.toISOString(), source: 'REPORT',
        });
        // phone notification (Android): ask permission on this user action, then mirror reminders to the device
        await requestReminderPermission();
        refreshReminderNotifications();
      } else if (p.type === 'propose_learning_path') {
        await api.createTrainingPath({ title: p.title as string, targetRole: p.targetRole as string, modules: p.modules || [] });
      } else if (p.type === 'propose_medicine_schedule') {
        const times = p.times || [];
        await api.addMedication({
          name: p.name, doseText: p.doseText, times, startDate: p.startDate, endDate: p.endDate || undefined,
          source: p.source, instructions: p.instructions, remindAt: times.map((t) => firstOccurrence(p.startDate as string, t)),
        });
        refreshReminderNotifications();
      } else if (p.type === 'propose_appointment') {
        // Same booking call as the Appointments page; the hospital still confirms it.
        await api.bookPatientAppointment({
          hospitalId: p.hospitalId as string, appointmentDate: p.appointmentDate as string, appointmentTime: p.appointmentTime as string,
          visitType: p.visitType || 'IN_PERSON', purpose: p.purpose, notes: 'Booked with the Health assistant',
        });
      } else {
        throw new Error('Unknown proposal');
      }
      setSaved((s) => ({ ...s, [key]: 'saved' }));
      vibrate(20);
    } catch (e: any) {
      setSaved((s) => ({ ...s, [key]: 'error' }));
      setSaveErr((m) => ({ ...m, [key]: e?.message || '' }));
    }
  };

  return (
    <div className={`flex flex-col bg-white rounded-2xl border border-[#E8DDE2] overflow-hidden ${embedded ? 'h-full' : 'h-[calc(100vh-15rem)] lg:h-[calc(100vh-12rem)] min-h-[420px]'}`}>
      <header className="flex items-center gap-3 px-4 py-3 border-b border-[#F1E7EB]">
        <span className="p-2 rounded-xl bg-[#F8E8ED] text-[#A84F70]"><Bot className="w-5 h-5" /></span>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-[#243B5A]">{cfg.title}</h1>
          <p className="text-xs text-[#4F6B8A]">Guidance only, not medical advice</p>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={reset} className="p-2 rounded-lg text-[#4F6B8A] hover:bg-[#F8E8ED]" aria-label="Clear conversation" title="Clear conversation">
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && !busy && (
          <div className="text-center max-w-md mx-auto pt-4">
            <p className="text-sm text-[#4F6B8A]">{cfg.intro}</p>
            <div className="grid sm:grid-cols-2 gap-2 mt-5">
              {cfg.starters.map((s) => (
                <button key={s} type="button" onClick={() => send(s)}
                  className="text-left text-sm p-3 rounded-xl border border-[#E8DDE2] hover:bg-[#FFF5F8] text-[#243B5A]">{s}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`cb-msg-in flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[88%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-1 ${
              m.role === 'user' ? 'bg-[#243B5A] text-white rounded-br-md' : 'bg-[#FFF8FA] text-[#292D35] border border-[#F1E7EB] rounded-bl-md'}`}>
              <Formatted text={m.content} />
              {!!m.tools?.length && (
                <div className="flex flex-wrap gap-1 pt-2">
                  {m.tools.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#E8DDE2] text-[#4F6B8A]">
                      <Wrench className="w-3 h-3" />{TOOL_LABELS[t] || t}
                    </span>
                  ))}
                </div>
              )}
              {m.resume && m.resume.advice?.roadmap?.length > 0 && (() => {
                const key = `${i}-resume`;
                const st = saved[key];
                const plan = { type: 'propose_career_plan', title: `90-day comeback plan${m.resume.advice.roles?.[0] ? `: ${m.resume.advice.roles[0]}` : ''}`,
                  goal: m.resume.advice.summary, phases: m.resume.advice.roadmap.map((p) => ({ name: p.phase, actions: p.actions })) };
                return (
                  <div className="mt-3 p-3 rounded-xl bg-white border border-[#E8DDE2]">
                    <p className="text-xs font-semibold text-[#A84F70]">Your 90-day plan · not saved yet</p>
                    {m.resume.advice.roadmap.map((p) => (
                      <div key={p.phase} className="mt-2">
                        <p className="text-xs font-semibold text-[#243B5A]">{p.phase}</p>
                        <ul className="list-disc pl-5 text-xs text-[#292D35]">{p.actions.map((a) => <li key={a}>{a}</li>)}</ul>
                      </div>
                    ))}
                    <button type="button" disabled={st === 'saving' || st === 'saved'} onClick={() => saveProposal(key, plan as any)}
                      className="mt-3 min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-semibold bg-[#243B5A] text-white disabled:opacity-60">
                      {st === 'saved' ? <><CheckCircle2 className="w-3.5 h-3.5" />Saved to Passport</> : st === 'saving' ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving…</> : 'Save roadmap to Passport'}
                    </button>
                    {st === 'error' && <p className="text-xs text-rose-600 mt-1">{saveErr[key] || 'Could not save. Please try again.'}</p>}
                  </div>
                );
              })()}
              {m.report && (() => {
                const key = `${i}-report`;
                const st = saved[key];
                const rep = m.report;
                return (
                  <div className="mt-3 p-3 rounded-xl bg-white border border-[#E8DDE2]">
                    <p className="text-[10px] uppercase tracking-wide font-semibold text-[#A84F70]">
                      {rep.reportType}{rep.reportDate ? ` · ${rep.reportDate}` : ''}{rep.labName ? ` · ${rep.labName}` : ''}
                    </p>
                    {rep.needsPromptAttention && (
                      <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg p-2">
                        <ShieldAlert className="w-4 h-4 shrink-0" />Some results are far outside the range. Please contact your doctor soon.
                      </p>
                    )}
                    <div className="overflow-x-auto -mx-1 mt-2">
                      <table className="w-full text-xs min-w-[300px]">
                        <thead><tr className="text-left text-[#4F6B8A]"><th className="py-1 px-1">Test</th><th className="py-1 px-1">Result</th><th className="py-1 px-1">Range</th><th className="py-1 px-1"></th></tr></thead>
                        <tbody>
                          {rep.tests.map((t, k) => (
                            <tr key={k} className="border-t border-[#F1E7EB]">
                              <td className="py-1 px-1 text-[#243B5A] font-medium">{t.name}</td>
                              <td className="py-1 px-1 whitespace-nowrap">{t.value} {t.unit || ''}</td>
                              <td className="py-1 px-1 text-gray-500 whitespace-nowrap">{t.reference || '—'}</td>
                              <td className="py-1 px-1"><span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_STYLE[t.status] || STATUS_STYLE.UNKNOWN}`}>{t.status === 'UNKNOWN' ? '—' : t.status}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-[10px] text-gray-500 mt-2">Low/High are compared with the range printed on your report. This is not a diagnosis.</p>
                    <button type="button" disabled={st === 'saving' || st === 'saved'} onClick={() => saveReport(key, rep, m.content)}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#243B5A] text-white disabled:opacity-60">
                      {st === 'saved' ? <><CheckCircle2 className="w-3.5 h-3.5" />Saved to My Reports</> : st === 'saving' ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving…</> : 'Save report'}
                    </button>
                    {st === 'error' && <p className="text-xs text-rose-600 mt-1">Could not save. Please try again.</p>}
                  </div>
                );
              })()}
              {m.proposals?.map((p, j) => {
                const key = `${i}-${j}`;
                const st = saved[key];
                if (p.type === 'propose_skill_quiz') return <QuizCard key={key} p={p} />;
                return (
                  <div key={key} className="cb-card-in mt-3 p-3 rounded-xl bg-white border border-[#A84F70]/30">
                    <p className="text-[10px] uppercase tracking-wide font-semibold text-[#A84F70]">
                      {p.type === 'propose_savings_goal' ? 'Proposed savings goal' : p.type === 'propose_budget_update' ? 'Proposed budget changes'
                        : p.type === 'propose_reminder' ? 'Proposed reminder' : p.type === 'propose_weekly_checkin' ? 'Proposed weekly check-in'
                        : p.type === 'propose_learning_plan' ? 'Proposed learning plan' : p.type === 'propose_appointment' ? 'Proposed appointment' : p.type === 'propose_medicine_schedule' ? 'Medicine to track' : p.type === 'propose_learning_path' ? 'Learning path' : 'Proposed plan'}{st === 'saved' ? '' : ' · not saved yet'}
                    </p>
                    {p.type === 'propose_budget_update' ? (
                      <table className="w-full text-xs mt-2">
                        <tbody>
                          {Object.entries(p.changes || {}).map(([k, v]) => (
                            <tr key={k} className="border-t border-[#F1E7EB]">
                              <td className="py-1 text-[#4F6B8A]">{BUDGET_LABELS[k] || k}</td>
                              <td className="py-1 text-right text-gray-400 line-through">{p.previous?.[k] ?? '—'}</td>
                              <td className="py-1 text-right font-semibold text-[#243B5A]">{v}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="font-bold text-[#243B5A] mt-1">{p.title}</p>
                    )}
                    {p.type === 'propose_learning_plan' && (
                      <ul className="mt-1 space-y-1">
                        {(p.courses || []).map((c) => (
                          <li key={c.courseId} className="text-xs"><span className="font-semibold text-[#243B5A]">{c.title}</span>{c.reason ? <span className="text-[#4F6B8A]"> · {c.reason}</span> : null}</li>
                        ))}
                      </ul>
                    )}
                    {(p.type === 'propose_reminder' || p.type === 'propose_weekly_checkin') && (
                      <p className="text-xs text-[#292D35] mt-1">{fmtLocal(p.firstDueLocal)} · {REPEAT_LABEL[p.repeat || 'NONE']} · {(p.reminderType || 'OTHER').toLowerCase()}</p>
                    )}
                    {p.type === 'propose_reminder' && p.notes && <p className="text-xs text-[#4F6B8A] mt-1">{p.notes}</p>}
                    {p.type === 'propose_learning_path' && (
                      <div className="mt-1 text-xs text-[#292D35]">
                        <p>For <strong>{p.targetRole}</strong> · each module has a lesson and a quiz, then a final exam.</p>
                        <ol className="list-decimal pl-5 mt-1 space-y-0.5">{(p.modules || []).map((m) => <li key={m.title}><strong>{m.title}</strong>: {m.objectives.join(', ')}</li>)}</ol>
                        {st === 'saved' && <button type="button" onClick={() => navigateTo('learning-path')} className="mt-2 font-semibold text-[#A84F70] underline">Open my learning path</button>}
                      </div>
                    )}
                    {p.type === 'propose_medicine_schedule' && (
                      <p className="text-xs text-[#292D35] mt-1">
                        {p.doseText ? <><strong>{p.doseText}</strong> · </> : null}at <strong>{(p.times || []).join(', ')}</strong>
                        {p.endDate ? ` · until ${p.endDate}` : ''} · from {String(p.source || '').toLowerCase().replace(/_/g, ' ')}
                        <br /><span className="text-[11px] text-gray-500">Use medication only as directed by your prescriber.</span>
                      </p>
                    )}
                    {p.type === 'propose_appointment' && (
                      <p className="text-xs text-[#292D35] mt-1">
                        <strong>{p.appointmentDate}</strong> at <strong>{p.appointmentTime}</strong> · {p.visitType === 'VIDEO' ? 'Video call' : 'In person'}
                        {p.doctorName ? ` · ${p.doctorName}` : ''}<br />The hospital will confirm it after you book.
                      </p>
                    )}
                    {p.type === 'propose_savings_goal' && (
                      <p className="text-xs text-[#292D35] mt-1">Target: <strong>{p.targetAmount}</strong>{p.targetDate ? ` by ${p.targetDate}` : ''}</p>
                    )}
                    {(p.goal || p.reason) && <p className="text-xs text-[#4F6B8A] mt-1">{p.goal || p.reason}</p>}
                    {p.phases?.map((ph) => (
                      <div key={ph.name} className="mt-2">
                        <p className="text-xs font-semibold text-[#243B5A]">{ph.name}</p>
                        <ul className="list-disc pl-5 text-xs text-[#292D35]">{ph.actions.map((a) => <li key={a}>{a}</li>)}</ul>
                      </div>
                    ))}
                    <button type="button" disabled={st === 'saving' || st === 'saved'} onClick={() => saveProposal(key, p)}
                      className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#243B5A] text-white disabled:opacity-60">
                      {st === 'saved' ? <><CheckCircle2 className="w-3.5 h-3.5 cb-pop" />{p.type === 'propose_appointment' ? 'Requested' : 'Saved'}</>
                        : st === 'saving' ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving…</>
                        : p.type === 'propose_career_plan' ? 'Save to Passport' : p.type === 'propose_budget_update' ? 'Apply to budget' : p.type === 'propose_reminder' || p.type === 'propose_weekly_checkin' ? 'Add reminder'
                        : p.type === 'propose_learning_plan' ? 'Enroll in all' : p.type === 'propose_appointment' ? 'Book appointment' : p.type === 'propose_medicine_schedule' ? 'Save medicine' : p.type === 'propose_learning_path' ? 'Start learning path' : 'Save goal'}
                    </button>
                    {st === 'error' && <p className="text-xs text-rose-600 mt-1">Could not save. Please try again.</p>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {busy && scanFile && <ReportScanning file={scanFile} kind={isResume ? 'resume' : 'report'} />}
        {busy && !scanFile && (
          steps.length ? <ThinkingSteps steps={steps} title={`${cfg.title} is working`} /> : (
            <div className="cb-rise flex items-center gap-2 text-sm text-[#4F6B8A]">
              <span className="cb-orb" aria-hidden="true" /> <span className="cb-shimmer-text">Connecting to your {cfg.title.toLowerCase()}…</span>
            </div>
          )
        )}
        {error && (
          <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /><span>{error}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {canUpload && (
        <label className="flex items-start gap-2 px-4 pt-3 text-xs text-[#4F6B8A] border-t border-[#F1E7EB] cursor-pointer">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
          <span>{isReport ? 'I understand this is general information, not medical advice. My file is read once and not stored; only results I choose to save are kept.' : 'My resume is read once to give career advice and is not stored; only what I choose to save is kept.'}</span>
        </label>
      )}
      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className={`flex gap-2 p-3 ${canUpload ? '' : 'border-t border-[#F1E7EB]'}`}>
        {canUpload && (
          <>
            <input ref={fileRef} type="file" accept={isResume ? 'application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/jpeg,image/png,image/webp' : 'application/pdf,image/jpeg,image/png,image/webp'} className="hidden"
              onChange={(e) => upload(e.target.files?.[0])} aria-label="Upload report file" />
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden"
              onChange={(e) => upload(e.target.files?.[0])} aria-label="Take a photo of report" />
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} aria-label="Upload PDF or photo" title="Upload PDF or photo"
              className="p-2.5 rounded-full border border-[#E8DDE2] text-[#A84F70] hover:bg-[#F8E8ED] disabled:opacity-50"><Paperclip className="w-4 h-4" /></button>
            <button type="button" disabled={busy} onClick={() => cameraRef.current?.click()} aria-label="Take a photo" title="Take a photo"
              className="p-2.5 rounded-full border border-[#E8DDE2] text-[#A84F70] hover:bg-[#F8E8ED] disabled:opacity-50 sm:hidden"><Camera className="w-4 h-4" /></button>
          </>
        )}
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={4000} disabled={busy}
          placeholder={`Ask your ${cfg.title.toLowerCase()}…`} aria-label="Message"
          className="flex-1 px-4 py-2.5 rounded-full border border-[#E8DDE2] text-sm focus:outline-none focus:ring-2 focus:ring-[#A84F70]/30" />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send"
          className="p-2.5 rounded-full bg-[#A84F70] text-white disabled:opacity-50"><Send className="w-4 h-4" /></button>
      </form>
    </div>
  );
};
