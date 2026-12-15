import React, { useEffect, useState } from 'react';
import { Sparkles, BookOpen, ExternalLink, Loader2, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';

/** Courses and resources ranked from her own data, each with the reason it was picked. */
export const PickedForYou: React.FC<{ onEnrolled?: () => void }> = ({ onEnrolled }) => {
  const [courses, setCourses] = useState<any[] | null>(null);
  const [resources, setResources] = useState<any[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getRecommendedCourses().then((r) => setCourses(r.courses || [])).catch(() => setCourses([]));
    api.getRecommendedResources().then((r) => setResources(r.resources || [])).catch(() => setResources([]));
  }, []);

  const enroll = async (id: string) => {
    setBusy(id); setError(null);
    try { await api.enrollCourse(id); setDone((d) => ({ ...d, [id]: true })); onEnrolled?.(); }
    catch (e: any) { setError(e.message); } finally { setBusy(null); }
  };

  if (courses === null) return <div className="cb-skeleton h-28 rounded-2xl" />;
  if (courses.length === 0 && resources.length === 0) return null;

  return (
    <section className="p-5 rounded-2xl bg-white border border-[#E9E4E5] space-y-3" aria-label="Picked for you">
      <h2 className="font-bold text-[#243B5A] flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#A84F70]" /> Picked for you</h2>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {courses.map((c) => (
          <div key={c.id} className="p-4 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <BookOpen className="w-4 h-4 mt-0.5 text-[#A84F70] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#243B5A]">{c.title}</p>
                <p className="text-[11px] text-[#525666]">{[c.provider, c.duration, c.difficulty?.toLowerCase()].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <ul className="text-xs text-[#4F6B8A] space-y-0.5">
              {(c.reasons || []).slice(0, 3).map((r: string) => <li key={r}>• {r}</li>)}
            </ul>
            <button type="button" disabled={busy === c.id || done[c.id]} onClick={() => enroll(c.id)}
              className="self-start mt-auto min-h-[36px] px-4 rounded-full bg-[#243B5A] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-70">
              {busy === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : done[c.id] ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
              {done[c.id] ? 'Enrolled' : 'Enroll'}
            </button>
          </div>
        ))}
      </div>
      {resources.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[#243B5A] mb-1">Helpful resources</p>
          <ul className="space-y-1">
            {resources.map((r) => (
              <li key={r.id} className="text-xs text-[#4F6B8A] flex items-center gap-2">
                {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#243B5A] inline-flex items-center gap-1 hover:underline">{r.title}<ExternalLink className="w-3 h-3" /></a>
                  : <span className="font-semibold text-[#243B5A]">{r.title}</span>}
                <span className="truncate">· {(r.reasons || [])[0]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
