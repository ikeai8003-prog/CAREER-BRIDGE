import React from 'react';
import { Bot, HeartPulse, ArrowRight } from 'lucide-react';

const AGENTS = [
  { tab: 'assistant-career', icon: Bot, name: 'Career Mentor', module: 'Career',
    what: 'Evaluates your skills, builds a learning plan from our courses, suggests matching jobs, practises interviews and checks in weekly.' },
  { tab: 'assistant-report', icon: HeartPulse, name: 'Health Assistant', module: 'Health & Family',
    what: 'Reads lab reports (PDF or photo), explains results in simple words, and sets medicine, test and visit reminders.' },
];

/** Desktop "AI Mentor" hub: one place that explains the three assistants. Each one lives inside its own module. */
export const AgentsOverviewPage: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => (
  <div className="space-y-5">
    <header>
      <h1 className="text-2xl font-bold text-[#243B5A]">Your AI assistants</h1>
      <p className="text-sm text-[#4F6B8A] mt-1">
        Each assistant works inside its module and uses your profile. They only suggest; nothing is saved until you approve it.
      </p>
    </header>
    <div className="grid gap-4 md:grid-cols-3">
      {AGENTS.map(({ tab, icon: Icon, name, module, what }, i) => (
        <button key={tab} type="button" onClick={() => onNavigate(tab)}
          className="cb-rise text-left bg-white rounded-2xl border border-[#E8DDE2] p-5 hover:shadow-md hover:-translate-y-0.5 transition"
          style={{ animationDelay: `${i * 70}ms` }}>
          <span className="inline-flex p-2.5 rounded-xl bg-gradient-to-br from-[#471C6B] to-[#C3317A] text-white"><Icon className="w-5 h-5" /></span>
          <p className="mt-3 font-bold text-[#243B5A]">{name}</p>
          <p className="text-[11px] uppercase tracking-wide font-semibold text-[#C3317A]">in {module}</p>
          <p className="text-sm text-[#4F6B8A] mt-2">{what}</p>
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#471C6B]">Open <ArrowRight className="w-4 h-4" /></span>
        </button>
      ))}
    </div>
    <p className="text-xs text-gray-500">Powered by NVIDIA models. Guidance only: not medical, legal or financial advice.</p>
  </div>
);
