import React, { useState } from 'react';
import { LayoutDashboard, Search, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ICON_MAP } from '../components/dashboard/DynamicSidebar';
import { DynamicSidebarItemConfig } from '../types';

interface ModulesPageProps {
  mode: 'journey' | 'explore';
  onNavigate: (tab: string) => void;
  onManageNeeds: () => void;
}

/** "My Journey" = modules allocated to this woman. "Explore" = everything, so nothing is ever walled off. */
export const ModulesPage: React.FC<ModulesPageProps> = ({ mode, onNavigate, onManageNeeds }) => {
  const { dashboardConfig } = useAuth();
  const [query, setQuery] = useState('');
  const mine = dashboardConfig?.modules || [];
  const mineIds = new Set(mine.map((m) => m.id));
  const source = mode === 'journey' ? mine : dashboardConfig?.allModules || [];
  const q = query.trim().toLowerCase();
  const list = q ? source.filter((m) => `${m.label} ${m.description || ''}`.toLowerCase().includes(q)) : source;
  const groups = list.reduce<Record<string, DynamicSidebarItemConfig[]>>((acc, m) => {
    (acc[m.group || 'Other'] ||= []).push(m);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#243B5A]">{mode === 'journey' ? 'My Journey' : 'Explore'}</h1>
          <p className="text-sm text-[#4F6B8A] mt-1">
            {mode === 'journey'
              ? `Chosen for you: ${dashboardConfig?.situationTitle || 'your situation'} and the support you asked for.`
              : 'Every service in Career Bridge. Open anything, any time.'}
          </p>
        </div>
        {mode === 'journey' ? (
          <button type="button" onClick={onManageNeeds}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-full border border-[#E8DDE2] bg-white text-sm font-semibold text-[#243B5A]">
            <SlidersHorizontal className="w-4 h-4" /> Change my support
          </button>
        ) : (
          <label className="w-full sm:w-72 flex items-center gap-2 px-4 rounded-full border border-[#E8DDE2] bg-white">
            <Search className="w-4 h-4 text-[#4F6B8A]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search services" aria-label="Search services"
              className="flex-1 min-h-[44px] bg-transparent text-base outline-none" />
          </label>
        )}
      </header>

      {!dashboardConfig && <div className="cb-skeleton h-40" aria-hidden="true" />}
      {dashboardConfig && list.length === 0 && (
        <p className="bg-white border border-[#E8DDE2] rounded-2xl p-6 text-sm text-[#4F6B8A]">
          {q ? `Nothing matches "${query}".` : 'Tell us what support you need and your services will appear here.'}
        </p>
      )}

      {Object.entries(groups).map(([group, items]) => (
        <section key={group}>
          <h2 className="font-bold text-[#243B5A] mb-3">{group}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((m) => {
              const Icon = ICON_MAP[m.icon] || LayoutDashboard;
              return (
                <button key={m.id} type="button" onClick={() => onNavigate(m.id)}
                  className="flex items-start gap-3 text-left bg-white border border-[#E8DDE2] rounded-2xl p-4 hover:border-[#A84F70]/50">
                  <span className="p-2 rounded-xl bg-[#F8E8ED] text-[#A84F70]"><Icon className="w-5 h-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="font-semibold text-[#243B5A]">{m.label}</span>
                      {mode === 'explore' && mineIds.has(m.id) && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#8E3E5C]">Yours</span>
                      )}
                    </span>
                    {m.description && <span className="block text-sm text-[#4F6B8A] mt-0.5">{m.description}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
