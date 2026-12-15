import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, ChevronRight, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { profileCompletion } from '../profile/ProfileCompletionPanel';
import { HomeChecklistContext, type ChecklistStep } from './homeChecklist';

const safeGet = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeSet = (key: string, v: string) => { try { localStorage.setItem(key, v); } catch { /* ignore */ } };

interface Props {
  onNavigate: (tab: string) => void;
  /** Opens the "Complete your profile" side panel. */
  onOpenProfile?: () => void;
  /** Existing life-stage dashboard, shown on demand so nothing is lost. */
  children?: React.ReactNode;
}

type Step = ChecklistStep;

export const HomeOverview: React.FC<Props> = ({ onNavigate, onOpenProfile, children }) => {
  const { user, dashboardConfig } = useAuth();
  const uid = user?.id || 'anon';
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [claimed, setClaimed] = useState(false);
  const [tourStep, setTourStep] = useState<number>(() => (safeGet(`cb_tour_done_${uid}`) ? -1 : 0));

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      api.getPassport(), api.getBudget(), api.getMyLearningProgress(), api.getMyApplications(),
      api.getPatientAppointments(),
    ]).then(([pp, bd, lp, ap, av]) => {
      if (!alive) return;
      const ok = <T,>(r: PromiseSettledResult<T>) => (r.status === 'fulfilled' ? r.value : null);
      const p = user?.profile;
      const pct = profileCompletion(p, !!ok(bd)?.budget).percent;
      const has = (route: string) => (dashboardConfig?.modules || []).some((m) => m.id === route);
      setSteps([
        { id: 'profile', label: `Complete your profile (${pct}%)`, tab: 'profile', done: pct >= 80 },
        ...(has('resources') ? [{ id: 'care', label: 'Book your first appointment', tab: 'resources', done: (ok(av)?.appointments?.length || 0) > 0 }] : []),
        ...(has('passport') ? [{ id: 'passport', label: 'Add your first Career Gap Passport entry', tab: 'passport', done: (ok(pp)?.entries?.length || 0) > 0 }] : []),
        ...(has('finance') ? [{ id: 'budget', label: 'Set up your monthly budget', tab: 'finance', done: !!ok(bd)?.budget }] : []),
        ...(has('learning') ? [{ id: 'learn', label: 'Enroll in a course', tab: 'learning', done: (ok(lp)?.enrollments?.length || 0) > 0 }] : []),
        ...(has('jobs') ? [{ id: 'apply', label: 'Explore jobs and apply to one', tab: 'jobs', done: (ok(ap)?.applications?.length || 0) > 0 }] : []),
      ]);
    });
    return () => { alive = false; };
  }, [user?.id, user?.profile, dashboardConfig?.modules]);

  const endTour = () => {
    setTourStep(-1);
    safeSet(`cb_tour_done_${uid}`, '1');
    window.dispatchEvent(new Event('cb:tour-done'));   // lets the profile panel open next, never on top of the tour
  };

  const openStep = useCallback((s: Step) => (s.id === 'profile' && onOpenProfile ? onOpenProfile() : onNavigate(s.tab)), [onNavigate, onOpenProfile]);
  const claim = useCallback((c: boolean) => setClaimed(c), []);
  const ctx = useMemo(() => ({ steps: steps || [], open: openStep, claim }), [steps, openStep, claim]);

  const doneCount = steps?.filter((s) => s.done).length || 0;
  const firstName = (user?.profile?.fullName || user?.email || '').split(/[ @]/)[0];

  const tour = [
    { title: `Welcome${firstName ? `, ${firstName}` : ''}!`, body: 'One account for your health, family, career and money. Your home page is built around your situation.' },
    { title: 'My Journey and Explore', body: 'My Journey has the services chosen for you. Explore has everything else, whenever you need it.' },
    { title: 'Start with the checklist', body: 'Each step takes you to the right screen. You can change your support any time.' },
  ];

  return (
    <HomeChecklistContext.Provider value={ctx}>
    <div className="space-y-6">
      {children}

      {/* One short, relevant checklist (real data; disappears when complete).
          Hidden here when the dashboard already shows it under "What to do next". */}
      {!claimed && steps && doneCount < steps.length && (
        <section className="bg-white rounded-2xl border border-[#E8DDE2] p-4 sm:p-5" aria-label="Getting started">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-bold text-[#243B5A]">Getting started</h2>
            <span className="text-sm text-[#4F6B8A]">{doneCount} of {steps.length} done</span>
          </div>
          <ul>
            {steps.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => openStep(s)}
                  className="w-full min-h-[44px] flex items-center gap-3 px-2 rounded-xl hover:bg-[#FFF5F8] text-left">
                  {s.done ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <Circle className="w-5 h-5 text-[#C9B6BF] shrink-0" />}
                  <span className={`flex-1 text-sm ${s.done ? 'line-through text-gray-500' : 'text-[#292D35]'}`}>{s.label}</span>
                  {!s.done && <ChevronRight className="w-4 h-4 text-[#4F6B8A]" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tourStep >= 0 && tourStep < tour.length && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 relative">
            <button type="button" onClick={endTour} aria-label="Skip tour" className="absolute top-3 right-3 p-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            <p className="text-xs text-[#A84F70] font-semibold mb-1">Step {tourStep + 1} of {tour.length}</p>
            <h3 className="text-xl font-bold text-[#243B5A]">{tour[tourStep].title}</h3>
            <p className="text-[#4F6B8A] mt-2">{tour[tourStep].body}</p>
            <div className="flex justify-between mt-6">
              <button type="button" onClick={endTour} className="text-sm text-[#4F6B8A]">Skip</button>
              <button type="button"
                onClick={() => (tourStep + 1 >= tour.length ? endTour() : setTourStep(tourStep + 1))}
                className="px-5 py-2 rounded-full bg-[#243B5A] text-white text-sm font-semibold">
                {tourStep + 1 >= tour.length ? 'Get started' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </HomeChecklistContext.Provider>
  );
};
