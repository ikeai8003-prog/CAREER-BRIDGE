import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Bot, HeartPulse, X } from 'lucide-react';
import { getHubForTab } from '../../config/hubs';
import { useIsMobile } from '../../hooks/useIsMobile';

const AssistantPage = lazy(() => import('../../pages/AssistantPage').then((m) => ({ default: m.AssistantPage })));

/** Each module has its own assistant. */
export const MODULE_AGENTS: Record<string, { agent: string; tab: string; label: string; icon: React.ElementType }> = {
  health: { agent: 'report', tab: 'assistant-report', label: 'Health Assistant', icon: HeartPulse },
  career: { agent: 'career', tab: 'assistant-career', label: 'Career Mentor', icon: Bot },
  learn: { agent: 'career', tab: 'assistant-career', label: 'Career Mentor', icon: Bot },
};

/**
 * Floating "Ask <assistant>" button inside a module. Opens the module's assistant in a side panel (desktop)
 * or bottom sheet (phone) without leaving the current page. Hidden on the assistant's own full-page tab.
 */
export const AgentLauncher: React.FC<{ activeTab: string }> = ({ activeTab }) => {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const hub = getHubForTab(activeTab, mobile);
  const cfg = hub ? MODULE_AGENTS[hub.id] : undefined;

  useEffect(() => { setOpen(false); }, [activeTab]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!cfg || activeTab === cfg.tab) return null;
  const Icon = cfg.icon;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="cb-agent-fab fixed right-4 z-40 inline-flex items-center justify-center gap-2 w-14 h-14 lg:w-auto lg:h-auto lg:pl-3 lg:pr-4 lg:py-3 rounded-full text-white text-sm font-semibold shadow-lg
                     bg-gradient-to-r from-[#471C6B] to-[#C3317A] bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-6"
          aria-label={`Ask ${cfg.label}`}
        >
          <Icon className="w-6 h-6 lg:w-5 lg:h-5" /> <span className="hidden lg:inline">Ask {cfg.label}</span>
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={cfg.label}>
          <div className="absolute inset-0 bg-black/30 cb-fade-in" onClick={() => setOpen(false)} />
          <div className={mobile
            ? 'absolute inset-x-0 bottom-0 h-[88vh] bg-white rounded-t-3xl shadow-2xl cb-sheet-up flex flex-col'
            : 'absolute right-0 top-0 h-full w-[460px] max-w-full bg-white shadow-2xl cb-panel-in flex flex-col'}
          >
            <div className="flex items-center justify-between px-4 pt-3 pb-1">
              {mobile ? <span className="mx-auto w-10 h-1.5 rounded-full bg-gray-300" /> : <span />}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 absolute right-2 top-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 px-3 pb-3" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
              <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading assistant…</div>}>
                <AssistantPage key={cfg.agent} agent={cfg.agent} embedded />
              </Suspense>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
