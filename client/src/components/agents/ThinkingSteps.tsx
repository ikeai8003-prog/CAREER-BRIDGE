import React from 'react';

export interface LiveStep { id: string; label: string; status: 'start' | 'done' | 'error' }

/** Present-tense labels for live agent steps (tool name -> what the user sees). */
export const STEP_LABELS: Record<string, string> = {
  get_my_profile: 'Reading your profile',
  analyze_skill_gap: 'Checking your skill gaps',
  find_matching_jobs: 'Matching jobs on CareerBridge',
  find_courses: 'Searching the course catalog',
  get_my_applications: 'Checking your applications',
  propose_career_plan: 'Drafting your 90-day plan',
  get_my_assessments: 'Reviewing your past quizzes',
  find_learning_resources: 'Searching learning resources',
  propose_skill_quiz: 'Writing your skill quiz',
  propose_learning_plan: 'Building your learning plan',
  propose_weekly_checkin: 'Planning weekly check-ins',
  get_my_finances: 'Reading your budget',
  calculate_return_to_work: 'Calculating take-home after childcare',
  plan_savings_goal: 'Working out monthly savings',
  get_matching_schemes: 'Finding schemes for you',
  propose_savings_goal: 'Drafting a savings goal',
  propose_budget_update: 'Drafting budget changes',
  get_my_reminders: 'Checking your reminders',
  get_my_saved_reports: 'Comparing earlier reports',
  propose_reminder: 'Drafting reminders',
  get_my_care_hospital: 'Checking your hospital and free times',
  propose_appointment: 'Preparing your booking',
  check_symptoms: 'Checking your symptoms safely',
  get_my_medicines: 'Checking your medicines',
  propose_medicine_schedule: 'Preparing your medicine schedule',
  get_my_recommendations: 'Checking your personal picks',
  propose_learning_path: 'Designing your learning path',
};

/**
 * Reduce raw stream events into the visible step list. "_thinking" events become
 * "Understanding your question" (first) and "Reviewing results & writing your answer" (later).
 */
export function applyStepEvent(steps: LiveStep[], ev: { id: string; tool: string; status: string }): LiveStep[] {
  const status = (ev.status === 'done' || ev.status === 'error' ? ev.status : 'start') as LiveStep['status'];
  if (ev.tool === '_thinking') {
    const thinkCount = steps.filter((s) => s.id.startsWith('think-')).length;
    const open = [...steps].reverse().find((s) => s.id.startsWith('think-') && s.status === 'start');
    if (status === 'start' && !open) {
      const label = thinkCount === 0 ? 'Understanding your question' : 'Reviewing results & writing your answer';
      return [...steps, { id: `think-${thinkCount}`, label, status: 'start' }];
    }
    if (status !== 'start' && open) return steps.map((s) => (s === open ? { ...s, status: 'done' } : s));
    return steps;
  }
  const existing = steps.find((s) => s.id === ev.id);
  if (existing) return steps.map((s) => (s.id === ev.id ? { ...s, status } : s));
  return [...steps, { id: ev.id, label: STEP_LABELS[ev.tool] || 'Working on it', status }];
}

const Spinner = () => (
  <svg className="w-4 h-4 animate-spin text-[#C3317A]" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" fill="none" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
  </svg>
);

const Check = () => (
  <svg className="w-4 h-4 text-emerald-600" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="currentColor" opacity=".12" />
    <path className="cb-check-draw" d="M7 12.5l3.2 3.2L17 9" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Live "agent is working" panel: each step appears, spins, then ticks off with a drawn check mark. */
export const ThinkingSteps: React.FC<{ steps: LiveStep[]; title?: string }> = ({ steps, title = 'Working on it' }) => (
  <div className="cb-rise max-w-[88%] sm:max-w-[75%] rounded-2xl rounded-bl-md bg-white border border-[#EADFF0] px-4 py-3 shadow-sm" role="status" aria-live="polite">
    <div className="flex items-center gap-2 mb-2">
      <span className="cb-orb" aria-hidden="true" />
      <span className="text-xs font-semibold text-[#471C6B] cb-shimmer-text">{title}</span>
    </div>
    <ol className="relative space-y-1.5 pl-1">
      {steps.map((s, i) => (
        <li key={s.id} className="cb-step-in flex items-center gap-2 text-xs" style={{ animationDelay: `${Math.min(i, 3) * 40}ms` }}>
          {s.status === 'start' ? <Spinner /> : s.status === 'done' ? <Check /> : <span className="w-4 h-4 text-amber-600">!</span>}
          <span className={s.status === 'start' ? 'text-[#243B5A] font-medium' : 'text-gray-500'}>{s.label}</span>
        </li>
      ))}
    </ol>
  </div>
);
