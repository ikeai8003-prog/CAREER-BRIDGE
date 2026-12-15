import React from 'react';

export interface HospitalTab { id: string; label: string; render: () => React.ReactNode }

/** One sidebar item with sub-sections as tabs (e.g. Care Management = Medications | Diet & Nutrition | Maternity Services). */
export const HospitalTabsPage: React.FC<{ title: string; tabs: HospitalTab[]; activeId: string; onNavigate: (id: string) => void }> =
  ({ title, tabs, activeId, onNavigate }) => {
    const active = tabs.find((t) => t.id === activeId) || tabs[0];
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-2xl font-bold text-[#243B5A]">{title}</h1>
        <div role="tablist" aria-label={title} className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
          {tabs.map((t) => (
            <button key={t.id} role="tab" type="button" aria-selected={t.id === active.id} onClick={() => onNavigate(t.id)}
              className={`min-h-[44px] px-4 rounded-full text-sm font-semibold whitespace-nowrap border transition-colors ${
                t.id === active.id ? 'bg-[#243B5A] text-white border-[#243B5A]' : 'bg-white text-[#4F6B8A] border-[#E8DDE2] hover:bg-[#F8E8ED]'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" key={active.id} className="cb-step-in">{active.render()}</div>
      </div>
    );
  };
