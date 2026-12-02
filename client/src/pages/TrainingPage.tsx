import React, { useCallback, useEffect, useState } from 'react';
import { GraduationCap, Lock, CheckCircle2, PlayCircle, Loader2, BookOpen, Award, ArrowLeft, RotateCcw } from 'lucide-react';
import api from '../services/api';

type Mode =
  | { kind: 'list' }
  | { kind: 'lesson'; module: any; lesson: any }
  | { kind: 'exam'; title: string; attemptId: string; questions: { question: string; options: string[] }[]; passPercent: number; afterModule?: any }
  | { kind: 'result'; title: string; result: any; questions: { question: string; options: string[] }[]; answers: number[]; afterModule?: any };

/** Her learning paths: lesson per module, module quiz, then the final exam. Grading happens on the server. */
export const TrainingPage: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const [paths, setPaths] = useState<any[] | null>(null);
  const [passPercent, setPassPercent] = useState(70);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);

  const load = useCallback(() => {
    api.getTrainingPaths().then((r) => { setPaths(r.paths); setPassPercent(r.passPercent); }).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setError(null);
    try { await fn(); } catch (e: any) { setError(e.message); } finally { setBusy(null); }
  };

  const openLesson = (m: any) => run(`lesson-${m.id}`, async () => {
    const r = await api.getModuleLesson(m.id);
    setMode({ kind: 'lesson', module: m, lesson: r.lesson });
    load();
  });
  const startQuiz = (m: any) => run(`quiz-${m.id}`, async () => {
    const r = await api.startModuleQuiz(m.id);
    setAnswers(new Array(r.questions.length).fill(-1));
    setMode({ kind: 'exam', title: `Quiz: ${m.title}`, attemptId: r.attemptId, questions: r.questions, passPercent: r.passPercent, afterModule: m });
  });
  const startFinal = (p: any) => run(`final-${p.id}`, async () => {
    const r = await api.startFinalExam(p.id);
    setAnswers(new Array(r.questions.length).fill(-1));
    setMode({ kind: 'exam', title: `Final exam: ${p.title}`, attemptId: r.attemptId, questions: r.questions, passPercent: r.passPercent });
  });
  const submit = () => {
    if (mode.kind !== 'exam') return;
    if (answers.some((a) => a < 0)) { setError('Please answer every question.'); return; }
    run('submit', async () => {
      const result = await api.submitAttempt(mode.attemptId, answers);
      setMode({ kind: 'result', title: mode.title, result, questions: mode.questions, answers, afterModule: mode.afterModule });
      load();
    });
  };

  const back = (
    <button type="button" onClick={() => { setMode({ kind: 'list' }); setError(null); }} className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-semibold text-[#243B5A]">
      <ArrowLeft className="w-4 h-4" /> Back to my learning
    </button>
  );
  const err = error && <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>;

  if (mode.kind === 'lesson') {
    const l = mode.lesson;
    return (
      <div className="space-y-4 max-w-3xl">
        {back}
        <article className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E9E4E5] space-y-4 cb-step-in">
          <p className="text-xs font-semibold text-[#A84F70]">Module {mode.module.position + 1}</p>
          <h1 className="font-serif text-2xl font-bold text-[#243B5A]">{l.title}</h1>
          {(l.sections || []).map((s: any) => (
            <section key={s.heading}>
              <h2 className="font-bold text-[#243B5A] mb-1">{s.heading}</h2>
              <div className="text-sm text-[#292D35] space-y-1">{String(s.body).split('\n').map((line: string, i: number) =>
                line.trim().startsWith('- ') ? <p key={i} className="pl-3">• {line.trim().slice(2)}</p> : line.trim() ? <p key={i}>{line}</p> : null)}</div>
            </section>
          ))}
          {l.keyTerms?.length > 0 && (
            <section className="p-4 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <h2 className="font-bold text-[#243B5A] mb-2">Key terms</h2>
              <dl className="text-sm space-y-1">{l.keyTerms.map((t: any) => <div key={t.term}><dt className="inline font-semibold">{t.term}: </dt><dd className="inline text-[#4F6B8A]">{t.meaning}</dd></div>)}</dl>
            </section>
          )}
          {l.tryThis && <p className="text-sm p-3 rounded-xl bg-[#F8E8ED]/50"><strong>Try this: </strong>{l.tryThis}</p>}
        </article>
        {err}
        <button type="button" disabled={busy !== null} onClick={() => startQuiz(mode.module)}
          className="min-h-[44px] px-5 rounded-full bg-[#243B5A] text-white text-sm font-semibold inline-flex items-center gap-2">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlayCircle className="w-4 h-4" />} Take the module quiz
        </button>
      </div>
    );
  }

  if (mode.kind === 'exam') {
    return (
      <div className="space-y-4 max-w-3xl">
        {back}
        <h1 className="font-serif text-2xl font-bold text-[#243B5A]">{mode.title}</h1>
        <p className="text-sm text-[#4F6B8A]">{mode.questions.length} questions · pass mark {mode.passPercent}% · one submit per attempt</p>
        <ol className="space-y-4">
          {mode.questions.map((q, i) => (
            <li key={i} className="p-4 rounded-2xl bg-white border border-[#E9E4E5]">
              <p className="text-sm font-semibold text-[#243B5A] mb-2">{i + 1}. {q.question}</p>
              <div className="space-y-1.5" role="radiogroup" aria-label={`Question ${i + 1}`}>
                {q.options.map((o, j) => (
                  <label key={j} className={`flex items-start gap-2 min-h-[40px] px-3 py-2 rounded-xl border text-sm cursor-pointer ${answers[i] === j ? 'border-[#243B5A] bg-[#F8E8ED]/40' : 'border-[#E9E4E5]'}`}>
                    <input type="radio" name={`q${i}`} checked={answers[i] === j} onChange={() => setAnswers((a) => a.map((v, k) => (k === i ? j : v)))} className="mt-0.5" />
                    <span>{o}</span>
                  </label>
                ))}
              </div>
            </li>
          ))}
        </ol>
        {err}
        <button type="button" disabled={busy === 'submit'} onClick={submit}
          className="min-h-[44px] px-6 rounded-full bg-[#243B5A] text-white text-sm font-semibold inline-flex items-center gap-2">
          {busy === 'submit' && <Loader2 className="w-4 h-4 animate-spin" />} Submit answers
        </button>
      </div>
    );
  }

  if (mode.kind === 'result') {
    const r = mode.result;
    return (
      <div className="space-y-4 max-w-3xl">
        {back}
        <div className={`p-5 rounded-2xl border cb-pop ${r.passed ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
          <p className="text-sm font-semibold">{mode.title}</p>
          <p className="text-2xl font-bold text-[#243B5A] mt-1">{r.score} / {r.total} · {r.passed ? 'Passed' : 'Not passed yet'}</p>
          <p className="text-sm text-[#4F6B8A]">{r.passed ? (mode.afterModule ? 'Well done. The next module is now open.' : 'Congratulations, you completed this learning path.')
            : `You need ${r.passPercent}%. Read the lesson again and retry with new questions.`}</p>
        </div>
        <ol className="space-y-3">
          {mode.questions.map((q, i) => (
            <li key={i} className="p-4 rounded-2xl bg-white border border-[#E9E4E5] text-sm">
              <p className="font-semibold text-[#243B5A]">{i + 1}. {q.question}</p>
              <p className={r.review[i].correct ? 'text-emerald-700' : 'text-rose-700'}>
                Your answer: {q.options[mode.answers[i]]} {r.review[i].correct ? '✓' : `✗ · Correct: ${q.options[r.review[i].answerIndex]}`}
              </p>
              {r.review[i].explanation && <p className="text-[#4F6B8A]">{r.review[i].explanation}</p>}
            </li>
          ))}
        </ol>
        {!r.passed && mode.afterModule && (
          <button type="button" onClick={() => startQuiz(mode.afterModule)} className="min-h-[44px] px-5 rounded-full bg-[#243B5A] text-white text-sm font-semibold inline-flex items-center gap-2">
            <RotateCcw className="w-4 h-4" /> Retry with new questions
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#243B5A] flex items-center gap-2"><GraduationCap className="w-6 h-6 text-[#A84F70]" /> My learning paths</h1>
          <p className="text-sm text-[#4F6B8A]">Learn step by step: read each lesson, pass its quiz ({passPercent}%), then take the final exam.</p>
        </div>
        <button type="button" onClick={() => onNavigate('assistant-career')} className="min-h-[44px] px-4 rounded-full border border-[#E8DDE2] text-sm font-semibold text-[#243B5A]">
          Ask the Career assistant for a new path
        </button>
      </header>
      {err}
      {paths === null ? <div className="cb-skeleton h-40 rounded-2xl" /> : paths.length === 0 ? (
        <div className="p-6 rounded-2xl bg-white border border-dashed border-[#E9E4E5] text-center text-sm text-[#4F6B8A]">
          No learning path yet. Ask the Career assistant: "Train me from scratch for my target role", then press Start learning path.
        </div>
      ) : paths.map((p) => {
        const total = p.modules.length, done = p.completedModules;
        const allDone = done === total;
        return (
          <section key={p.id} className="p-5 rounded-2xl bg-white border border-[#E9E4E5] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-[#243B5A]">{p.title}</h2>
                <p className="text-xs text-[#4F6B8A]">For {p.targetRole} · {done} of {total} modules done</p>
              </div>
              {p.status === 'COMPLETED' && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                  <Award className="w-3.5 h-3.5" /> Passed final exam {p.finalScore}/{p.finalTotal}
                </span>
              )}
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-[#A84F70] transition-all duration-500" style={{ width: `${Math.round((done / total) * 100)}%` }} /></div>
            <ol className="divide-y divide-[#F1E7EB]">
              {p.modules.map((m: any) => (
                <li key={m.id} className="py-3 flex flex-wrap items-center gap-3">
                  <span className="shrink-0">{m.status === 'COMPLETED' ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : m.status === 'LOCKED' ? <Lock className="w-5 h-5 text-gray-400" /> : <BookOpen className="w-5 h-5 text-[#A84F70]" />}</span>
                  <div className="flex-1 min-w-[160px]">
                    <p className={`text-sm font-semibold ${m.status === 'LOCKED' ? 'text-gray-500' : 'text-[#243B5A]'}`}>{m.position + 1}. {m.title}</p>
                    <p className="text-xs text-[#4F6B8A]">{m.objectives.join(' · ')}{m.bestScore != null ? ` · best quiz ${m.bestScore}/${m.bestTotal}` : ''}</p>
                  </div>
                  {m.status !== 'LOCKED' && (
                    <button type="button" disabled={busy !== null} onClick={() => openLesson(m)}
                      className="min-h-[40px] px-4 rounded-full bg-[#243B5A] text-white text-xs font-semibold inline-flex items-center gap-1.5">
                      {busy === `lesson-${m.id}` ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Writing your lesson…</> : m.status === 'COMPLETED' ? 'Review lesson' : 'Start lesson'}
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {p.status !== 'COMPLETED' && (
              <button type="button" disabled={!allDone || busy !== null} onClick={() => startFinal(p)}
                className="min-h-[44px] px-5 rounded-full bg-[#A84F70] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50">
                {busy === `final-${p.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                {allDone ? 'Take the final exam' : `Final exam unlocks after all ${total} modules`}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
};
