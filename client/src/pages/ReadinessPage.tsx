import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, ClipboardCheck, Clock, Flag, GraduationCap, Loader2, Maximize, ShieldAlert, Target } from 'lucide-react';
import { CodeEditor } from '../components/readiness/CodeEditor';
import { CameraPreview, SystemCheck } from '../components/readiness/SystemCheck';
import { enterFullscreen, leaveFullscreen, useExamGuards } from '../components/readiness/useExamGuards';
import { closeMedia } from '../services/proctor';
import api, { ReadinessAnswer, ReadinessMode, ReadinessPaper, ReadinessResult, ReadinessSummary } from '../services/api';

const LEVELS = ['Beginner', 'Intermediate', 'Experienced'];
const MODES: { id: ReadinessMode; label: string; text: string }[] = [
  { id: 'PRACTICE', label: 'Practice', text: 'No rules. Best for learning, or if you may be interrupted.' },
  { id: 'STANDARD', label: 'Standard', text: 'Full screen, no copy and paste. Leaving the exam 3 times ends it.' },
  { id: 'VERIFIED', label: 'Verified', text: 'Standard rules plus camera and microphone checks. Desktop or laptop only.' },
];
const modeLabel = (m: ReadinessMode) => MODES.find((x) => x.id === m)?.label || '';
const AUTOSAVE_MS = 10000;
const BANDS: Record<string, { label: string; text: string; cls: string }> = {
  READY: { label: 'Job-ready', text: 'You can start applying for this role now.', cls: 'bg-emerald-50 border-emerald-200' },
  ALMOST_READY: { label: 'Almost ready', text: 'A little practice on your weaker skills will get you there.', cls: 'bg-sky-50 border-sky-200' },
  BUILDING: { label: 'Building up', text: 'You have a base to build on. Follow a learning path, then take this again.', cls: 'bg-amber-50 border-amber-200' },
  STARTING: { label: 'Starting out', text: 'Start with the basics, one step at a time. This score is only a starting point.', cls: 'bg-amber-50 border-amber-200' },
};
const POINT_LABEL: Record<string, string> = { met: '✓ Covered', partial: '◐ Partly covered', missed: '✗ Not covered' };
const card = 'p-5 rounded-2xl bg-white border border-[#E9E4E5]';
const primary = 'min-h-[44px] px-5 rounded-full bg-[#243B5A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50';
const secondary = 'min-h-[44px] px-4 rounded-full border border-[#E8DDE2] bg-white text-sm font-semibold text-[#243B5A] inline-flex items-center justify-center gap-2 disabled:opacity-50';
const codeBox = 'mt-1 p-3 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono whitespace-pre overflow-x-auto';
const fmtDate = (d: string) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const isAnswered = (a: ReadinessAnswer, starter = '') => (typeof a === 'string' ? a.trim() !== '' && a.trim() !== starter.trim() : a !== null);

/** Timed exam: one question at a time, autosaved, submitted by itself when the time is up. */
const Exam: React.FC<{ paper: ReadinessPaper; onDone: (r: ReadinessResult) => void }> = ({ paper, onDone }) => {
  const [answers, setAnswers] = useState<ReadinessAnswer[]>(() => paper.questions.map((q, i) => paper.answers[i] ?? (q.type === 'single' ? null : q.starterCode || '')));
  const [at, setAt] = useState(0);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [left, setLeft] = useState(paper.secondsLeft);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'failed' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const state = useRef({ answers, dirty: false, sending: false, autoTried: false });
  state.current.answers = answers;

  const submitRef = useRef<() => void>(() => {});
  const guards = useExamGuards(paper, () => state.current.answers, () => submitRef.current());
  const { stop: stopGuards, resume: resumeGuards } = guards;

  const submit = useCallback(async () => {
    const s = state.current;
    if (s.sending) return;
    s.sending = true;
    stopGuards();
    setSubmitting(true); setError(null); setConfirming(false);
    try {
      onDone(await api.submitReadiness(paper.id, s.answers));
    } catch (e: any) {
      setError(e.message);
      s.sending = false;
      setSubmitting(false);
      resumeGuards();
    }
  }, [paper.id, onDone, stopGuards, resumeGuards]);
  submitRef.current = submit;

  useEffect(() => {
    const end = Date.now() + paper.secondsLeft * 1000;
    const tick = () => {
      const l = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(l);
      if (l === 0 && !state.current.autoTried) { state.current.autoTried = true; submit(); }
    };
    tick();
    const timer = setInterval(tick, 1000);
    const saver = setInterval(() => {
      const s = state.current;
      if (!s.dirty || s.sending) return;
      s.dirty = false;
      api.saveReadinessAnswers(paper.id, s.answers).then(() => setSaveState('saved')).catch(() => { s.dirty = true; setSaveState('failed'); });
    }, AUTOSAVE_MS);
    return () => { clearInterval(timer); clearInterval(saver); };
  }, [paper.id, paper.secondsLeft, submit]);

  const q = paper.questions[at];
  const total = paper.questions.length;
  const has = (i: number) => isAnswered(answers[i], paper.questions[i].starterCode);
  const answered = answers.filter((_, i) => has(i)).length;
  const set = (v: ReadinessAnswer) => { state.current.dirty = true; setAnswers((a) => a.map((x, i) => (i === at ? v : x))); };
  const locked = submitting || left === 0;

  if (submitting) {
    return (
      <div className={`${card} text-center space-y-2`} role="status">
        <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#A84F70]" />
        <p className="font-semibold text-[#243B5A]">{guards.enforced && guards.violations >= paper.maxViolations ? 'The exam has ended because of the exam rules. Scoring your saved answers…' : left === 0 ? 'Time is up. Scoring your answers…' : 'Scoring your answers…'}</p>
        <p className="text-sm text-[#4F6B8A]">The AI assessor is reading your written and coding answers. This can take up to a minute.</p>
      </div>
    );
  }

  if (guards.needsFullscreen && left > 0) {
    return (
      <div className={`${card} text-center space-y-3 max-w-3xl`} role="alert">
        <Maximize className="w-7 h-7 mx-auto text-[#A84F70]" />
        <p className="font-semibold text-[#243B5A]">{guards.warning || 'This exam runs in full screen.'}</p>
        <p className="text-sm text-[#4F6B8A]">Time left: {clock(left)}. The clock keeps running.</p>
        <button type="button" onClick={() => { guards.clearWarning(); enterFullscreen(); }} className={primary}>Continue in full screen</button>
      </div>
    );
  }

  return (
    <div className={`space-y-4 max-w-3xl ${guards.enforced ? 'select-none' : ''}`}>
      {guards.cameraOn && <CameraPreview className="fixed bottom-20 lg:bottom-4 right-4 z-30 w-32 aspect-[4/3] rounded-xl shadow-lg" />}
      {guards.warning && (
        <div role="alert" className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-900">
          <ShieldAlert className="w-5 h-5 shrink-0" /><span className="flex-1">{guards.warning}</span>
          <button type="button" onClick={guards.clearWarning} className="min-h-[40px] px-3 font-semibold underline">OK</button>
        </div>
      )}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#243B5A]">{paper.targetRole} assessment</h1>
          <p className="text-sm text-[#4F6B8A]">{answered} of {total} answered{saveState === 'saved' ? ' · saved' : saveState === 'failed' ? ' · not saved yet, retrying' : ''}{guards.enforced ? ` · warnings ${guards.violations} of ${paper.maxViolations}` : ''}</p>
        </div>
        <span role="timer" aria-label="Time left" className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold tabular-nums ${left <= 120 ? 'bg-rose-100 text-rose-800' : 'bg-[#F8E8ED] text-[#243B5A]'}`}>
          <Clock className="w-4 h-4" /> {clock(left)}
        </span>
      </header>

      <nav aria-label="Questions" className="flex flex-wrap gap-2">
        {paper.questions.map((_, i) => (
          <button key={i} type="button" onClick={() => setAt(i)} aria-current={i === at ? 'step' : undefined}
            aria-label={`Question ${i + 1}${has(i) ? ', answered' : ''}${marked.has(i) ? ', marked for review' : ''}`}
            className={`relative w-11 h-11 rounded-xl border text-sm font-semibold ${i === at ? 'ring-2 ring-[#A84F70]' : ''} ${has(i) ? 'bg-[#243B5A] text-white border-[#243B5A]' : 'bg-white text-[#243B5A] border-[#E8DDE2]'}`}>
            {i + 1}{marked.has(i) && <Flag className="w-3 h-3 absolute -top-1 -right-1 text-amber-600 fill-amber-400" />}
          </button>
        ))}
      </nav>

      <section className={`${card} space-y-3`}>
        <p className="text-xs font-semibold text-[#A84F70]">{q.skill}{q.language ? ` · ${q.language} coding task` : ''} · {q.marks} {q.marks === 1 ? 'mark' : 'marks'}</p>
        <p id="readiness-question" className="whitespace-pre-wrap font-semibold text-[#243B5A]">{at + 1}. {q.question}</p>
        {q.type === 'single' ? (
          <div className="space-y-1.5" role="radiogroup" aria-labelledby="readiness-question">
            {q.options!.map((o, j) => (
              <label key={j} className={`flex items-start gap-2 min-h-[44px] px-3 py-2.5 rounded-xl border text-sm cursor-pointer ${answers[at] === j ? 'border-[#243B5A] bg-[#F8E8ED]/40' : 'border-[#E9E4E5]'}`}>
                <input type="radio" name={`q${at}`} disabled={locked} checked={answers[at] === j} onChange={() => set(j)} className="mt-0.5" />
                <span>{o}</span>
              </label>
            ))}
          </div>
        ) : q.type === 'code' ? (
          <CodeEditor key={at} labelledBy="readiness-question" language={q.language || ''} examples={q.examples || []} value={String(answers[at] ?? '')} disabled={locked} onChange={set} />
        ) : (
          <div>
            <textarea aria-labelledby="readiness-question" rows={8} maxLength={3000} disabled={locked} value={String(answers[at] ?? '')} onChange={(e) => set(e.target.value)}
              placeholder="Write what you would do, step by step, in your own words."
              spellCheck={false} autoComplete="off"
              className="select-text w-full p-3 rounded-xl border border-[#E9E4E5] text-sm focus:outline-none focus:ring-2 focus:ring-[#A84F70]" />
            <p className="text-xs text-[#4F6B8A]">{words(String(answers[at] ?? ''))} words · aim for 60 to 150. Simple English is fine.</p>
          </div>
        )}
        <button type="button" onClick={() => setMarked((m) => { const n = new Set(m); if (!n.delete(at)) n.add(at); return n; })}
          className="min-h-[40px] text-sm font-semibold text-[#4F6B8A] inline-flex items-center gap-1.5">
          <Flag className="w-4 h-4" /> {marked.has(at) ? 'Remove review mark' : 'Mark for review'}
        </button>
      </section>

      {error && <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>}
      {confirming ? (
        <div role="alertdialog" aria-label="Submit assessment" className={`${card} space-y-3`}>
          <p className="text-sm text-[#243B5A]">{answered < total ? `${total - answered} question${total - answered === 1 ? ' is' : 's are'} not answered. ` : ''}You cannot change your answers after submitting.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={submit} className={primary}>Submit now</button>
            <button type="button" onClick={() => setConfirming(false)} className={secondary}>Keep working</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-between gap-2">
          <button type="button" disabled={at === 0} onClick={() => setAt(at - 1)} className={secondary}><ArrowLeft className="w-4 h-4" /> Previous</button>
          <div className="flex flex-wrap gap-2">
            {at < total - 1 && <button type="button" onClick={() => setAt(at + 1)} className={secondary}>Next <ArrowRight className="w-4 h-4" /></button>}
            <button type="button" onClick={() => (left === 0 ? submit() : setConfirming(true))} className={primary}>Submit assessment</button>
          </div>
        </div>
      )}
    </div>
  );
};

const Report: React.FC<{ result: ReadinessResult; onNavigate: (tab: string) => void; onBack: () => void }> = ({ result: r, onNavigate, onBack }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const band = BANDS[r.band] || BANDS.STARTING;
  const gaps = r.skills.filter((s) => s.gap);

  const buildPath = async () => {
    setBusy(true); setError(null);
    try {   // skills arrive weakest first, so the path starts where she needs it most
      await api.createTrainingPath({ title: `Get ready: ${r.targetRole}`, targetRole: r.targetRole, modules: r.skills.map((s) => ({ title: s.name, objectives: s.objectives })) });
      onNavigate('learning-path');
    } catch (e: any) { setError(e.message); setBusy(false); }
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-semibold text-[#243B5A]"><ArrowLeft className="w-4 h-4" /> All assessments</button>
      <section className={`p-5 rounded-2xl border ${band.cls}`}>
        <p className="text-sm font-semibold text-[#243B5A]">Readiness for {r.targetRole} · {r.level}</p>
        <p className="text-3xl font-bold text-[#243B5A] mt-1">{r.score}<span className="text-lg"> / 100</span> · {band.label}</p>
        <p className="text-sm text-[#4F6B8A] mt-1">{band.text}</p>
        <p className="text-xs text-[#4F6B8A] mt-2">{r.marks} of {r.maxMarks} marks · {fmtDate(r.submittedAt)}</p>
        {r.endReason === 'TIME_UP' && <p className="text-sm text-[#243B5A] mt-2">Time ran out, so your saved answers were scored.</p>}
        {r.endReason === 'VIOLATIONS' && <p className="text-sm text-[#243B5A] mt-2">The exam ended early because of the exam rules. The answers saved until then were scored.</p>}
      </section>

      {(r.integrity !== null || r.events.length > 0) && (
        <section className={`${card} space-y-2`}>
          <h2 className="font-bold text-[#243B5A]">{r.integrity !== null ? `Exam integrity: ${r.integrity} / 100` : 'Noticed during practice'}</h2>
          <p className="text-sm text-[#4F6B8A]">{modeLabel(r.mode)} mode. This is separate from your readiness score and does not lower it.</p>
          {r.events.length === 0 ? <p className="text-sm text-emerald-700">Nothing unusual was noticed.</p>
            : <ul className="text-sm space-y-1">{r.events.map((e) => <li key={e.type}>• {e.label}{e.count > 1 ? ` (${e.count} times)` : ''}</li>)}</ul>}
        </section>
      )}

      <section className={`${card} space-y-3`}>
        <h2 className="font-bold text-[#243B5A]">Your skills, weakest first</h2>
        {r.skills.map((s) => (
          <div key={s.name}>
            <div className="flex justify-between gap-2 text-sm"><span className="font-semibold text-[#243B5A]">{s.name}{s.gap && <span className="ml-2 text-xs text-amber-700">Needs practice</span>}</span><span className="tabular-nums">{s.percent}%</span></div>
            <div className="h-2 mt-1 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${s.gap ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{ width: `${s.percent}%` }} /></div>
          </div>
        ))}
        <div className="flex flex-wrap gap-2 pt-1">
          {gaps.length > 0 && r.skills.length >= 3 && (
            <button type="button" disabled={busy} onClick={buildPath} className={primary}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />} Build my learning path</button>
          )}
          {r.score >= 60 && <button type="button" onClick={() => onNavigate('jobs')} className={secondary}>See matching jobs</button>}
        </div>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      </section>

      <section className="space-y-3">
        <h2 className="font-bold text-[#243B5A]">Review your answers</h2>
        {r.review.map((q, i) => (
          <details key={i} className="p-4 rounded-2xl bg-white border border-[#E9E4E5] text-sm">
            <summary className="cursor-pointer font-semibold text-[#243B5A]">{i + 1}. {q.question} <span className={q.marks === q.maxMarks ? 'text-emerald-700' : 'text-amber-700'}>({q.marks}/{q.maxMarks})</span></summary>
            {q.type === 'single' ? (
              <div className="mt-2 space-y-1">
                <p>Your answer: {typeof q.answer === 'number' ? q.options![q.answer] : 'Not answered'}</p>
                {q.answer !== q.answerIndex && <p className="text-emerald-700">Correct answer: {q.options![q.answerIndex!]}</p>}
                {q.explanation && <p className="text-[#4F6B8A]">{q.explanation}</p>}
              </div>
            ) : (
              <div className="mt-2 space-y-2">
                {q.type === 'code' ? <pre className={codeBox}>{q.answer || 'Not answered'}</pre> : <p className="whitespace-pre-wrap">{q.answer || 'Not answered'}</p>}
                <ul className="space-y-1">{q.points?.map((p) => <li key={p.criterion}><strong>{POINT_LABEL[p.level]}:</strong> {p.criterion}</li>)}</ul>
                {q.feedback && <p className="p-3 rounded-xl bg-[#F8E8ED]/50">{q.feedback}</p>}
                {q.type === 'code' && <p className="text-[#4F6B8A]">The AI assessor read this code. It was not run.</p>}
                {q.type === 'code' && q.modelAnswer && <div className="text-[#4F6B8A]"><strong>One correct solution</strong><pre className={codeBox}>{q.modelAnswer}</pre></div>}
                {q.type !== 'code' && q.modelAnswer && <p className="text-[#4F6B8A]"><strong>Example of a good answer: </strong>{q.modelAnswer}</p>}
              </div>
            )}
          </details>
        ))}
      </section>
      <p className="text-xs text-[#4F6B8A]">The AI assessor writes the questions and scores written and coding answers, and it can make mistakes. Use this score as a guide for practice, not as a certificate.</p>
    </div>
  );
};

/** AI readiness assessment: choose a role, take the timed paper, see the score per skill, then train the gaps. */
export const ReadinessPage: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const [info, setInfo] = useState<{ minutes: number; codingMinutes: number; open: ReadinessPaper | null; history: ReadinessSummary[] } | null>(null);
  const [paper, setPaper] = useState<ReadinessPaper | null>(null);
  const [result, setResult] = useState<ReadinessResult | null>(null);
  const [role, setRole] = useState('');
  const [level, setLevel] = useState(LEVELS[0]);
  const [mode, setMode] = useState<ReadinessMode>('PRACTICE');
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.getReadiness().then((r) => { setInfo(r); setRole((v) => v || r.suggestedRole); }).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setError(null);
    try { await fn(); } catch (e: any) { setError(e.message); } finally { setBusy(null); }
  };
  // also used to resume: the server returns the unfinished paper with the time that is really left
  const start = () => run('start', async () => {
    const examMode = info?.open?.mode || mode;
    if (examMode !== 'PRACTICE') await enterFullscreen();   // the browser only allows this right after the click
    try { setPaper(await api.startReadiness(role.trim(), level, examMode, examMode === 'VERIFIED' && checked)); } catch (e) { leaveFullscreen(); throw e; }
  });
  useEffect(() => () => { closeMedia(); leaveFullscreen(); }, []);
  const done = useCallback((r: ReadinessResult) => { leaveFullscreen(); setChecked(false); setPaper(null); setResult(r); load(); }, [load]);

  if (paper) {
    const exam = <Exam key={paper.id} paper={paper} onDone={done} />;
    // strict modes cover the whole app, so the menu and the AI mentor button cannot be used during the exam
    return paper.mode === 'PRACTICE' ? exam : createPortal(
      <main className="fixed inset-0 z-[100] overflow-y-auto bg-[#FFFCFA] p-4 sm:p-8"><div className="max-w-3xl mx-auto pb-24">{exam}</div></main>, document.body);
  }
  if (result) return <Report result={result} onNavigate={onNavigate} onBack={() => setResult(null)} />;

  return (
    <div className="space-y-5 max-w-3xl">
      <header>
        <h1 className="font-serif text-2xl font-bold text-[#243B5A] flex items-center gap-2"><ClipboardCheck className="w-6 h-6 text-[#A84F70]" /> Readiness assessment</h1>
        <p className="text-sm text-[#4F6B8A]">Find out how ready you are for a job role, and what to practise next.</p>
      </header>
      {error && <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>}
      {!info ? (!error && <div className="cb-skeleton h-48 rounded-2xl" />) : info.open ? (
        <section className={`${card} space-y-3`}>
          <h2 className="font-bold text-[#243B5A]">You have an unfinished assessment</h2>
          <p className="text-sm text-[#4F6B8A]">{info.open.targetRole} · {modeLabel(info.open.mode)} mode · the clock keeps running while you are away. If time has run out, your saved answers are scored.</p>
          <button type="button" disabled={busy !== null} onClick={start} className={primary}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Continue</button>
        </section>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); start(); }} className={`${card} space-y-4`}>
          <label className="block text-sm font-semibold text-[#243B5A]">Job role
            <input value={role} onChange={(e) => setRole(e.target.value)} required minLength={2} maxLength={120} placeholder="For example: QA Tester"
              className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[#E9E4E5] text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#A84F70]" />
          </label>
          <fieldset>
            <legend className="text-sm font-semibold text-[#243B5A] mb-1">Level</legend>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <label key={l} className={`min-h-[44px] px-4 rounded-full border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer ${level === l ? 'border-[#243B5A] bg-[#F8E8ED]/60 text-[#243B5A]' : 'border-[#E8DDE2] text-[#4F6B8A]'}`}>
                  <input type="radio" name="level" checked={level === l} onChange={() => setLevel(l)} /> {l}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold text-[#243B5A] mb-1">Exam mode</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {MODES.map((m) => (
                <label key={m.id} className={`p-3 rounded-xl border text-sm cursor-pointer ${mode === m.id ? 'border-[#243B5A] bg-[#F8E8ED]/60' : 'border-[#E8DDE2]'}`}>
                  <span className="flex items-center gap-2 font-semibold text-[#243B5A]"><input type="radio" name="mode" aria-label={m.label} checked={mode === m.id} disabled={busy !== null}
                    onChange={() => { setMode(m.id); setChecked(false); closeMedia(); }} /> {m.label}</span>
                  <span className="block mt-1 text-[#4F6B8A]">{m.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {mode === 'VERIFIED' && <SystemCheck onReady={setChecked} />}
          <ul className="text-sm text-[#4F6B8A] space-y-1">
            <li>• About 10 questions in {info.minutes} minutes: multiple choice and short written answers.</li>
            <li>• Roles that need coding also get small coding tasks, with {info.codingMinutes} minutes in total.</li>
            <li>• Your answers save as you go. The assessment submits by itself when time is up.</li>
            <li>• No marks are lost for wrong answers.</li>
          </ul>
          <button type="submit" disabled={busy !== null || role.trim().length < 2 || (mode === 'VERIFIED' && !checked)} className={primary}>
            {busy === 'start' ? <><Loader2 className="w-4 h-4 animate-spin" /> Writing your questions, up to a minute…</> : <><Target className="w-4 h-4" /> Start assessment</>}
          </button>
        </form>
      )}
      {info && info.history.length > 0 && (
        <section className={`${card} space-y-2`}>
          <h2 className="font-bold text-[#243B5A]">Past assessments</h2>
          <ul className="divide-y divide-[#F1E7EB]">
            {info.history.map((h) => (
              <li key={h.id} className="py-2 flex flex-wrap items-center gap-3 text-sm">
                <span className="flex-1 min-w-[160px]"><strong className="text-[#243B5A]">{h.targetRole}</strong> <span className="text-[#4F6B8A]">{h.level} · {modeLabel(h.mode)} · {fmtDate(h.submittedAt)}</span></span>
                <span className="font-semibold tabular-nums">{h.score}/100 · {BANDS[h.band]?.label}</span>
                <button type="button" disabled={busy !== null} aria-label={`View report: ${h.targetRole}, ${fmtDate(h.submittedAt)}`} onClick={() => run(h.id, async () => setResult(await api.getReadinessResult(h.id)))} className={secondary}>
                  {busy === h.id && <Loader2 className="w-4 h-4 animate-spin" />} View report
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
