import React from 'react';
import { Bell, Compass, Home, Map as MapIcon, User as UserIcon } from 'lucide-react';
import { canonicalTab } from '../../config/hubs';
import { DynamicSidebarItemConfig } from '../../types';

/** Opens the notifications drawer (owned by the navbar) from anywhere. */
export const OPEN_NOTIFICATIONS_EVENT = 'cb:open-notifications';

interface ModuleTabsProps {
  activeTab: string;
  modules: DynamicSidebarItemConfig[];
  onNavigate: (tab: string) => void;
}

/** Phones: scrollable tabs for the other modules in the same area. Desktop uses the sidebar, so this is hidden. */
export const ModuleTabs: React.FC<ModuleTabsProps> = ({ activeTab, modules, onNavigate }) => {
  const current = canonicalTab(activeTab);
  const group = modules.find((m) => m.id === current)?.group;
  const siblings = group ? modules.filter((m) => m.group === group) : [];
  if (siblings.length < 2) return null;

  return (
    <nav aria-label={group || 'Modules'} className="lg:hidden mb-5 -mx-1 overflow-x-auto no-scrollbar">
      <div className="flex gap-2 px-1 min-w-max">
        {siblings.map((m) => {
          const active = m.id === current;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onNavigate(m.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[44px] px-4 rounded-full text-sm font-semibold whitespace-nowrap border transition-colors ${
                active ? 'bg-[#243B5A] text-white border-[#243B5A]' : 'bg-white text-[#4F6B8A] border-[#E8DDE2] hover:bg-[#F8E8ED]'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

const BOTTOM_ITEMS = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'my-journey', label: 'My Journey', icon: MapIcon },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'notifications', label: 'Alerts', icon: Bell, ariaLabel: 'Notifications' },
  { id: 'profile', label: 'Profile', icon: UserIcon },
] as const;

/** Which bottom tab owns the current page. */
export function bottomTabFor(activeTab: string, modules: DynamicSidebarItemConfig[]): string {
  const t = canonicalTab(activeTab);
  if (BOTTOM_ITEMS.some((i) => i.id === t)) return t;
  if (t === 'tickets') return 'profile';
  return modules.some((m) => m.id === t) ? 'my-journey' : 'explore';
}

/** Fixed bottom bar for phones / the Android app (the sidebar replaces it on lg+). */
export const MobileBottomNav: React.FC<ModuleTabsProps> = ({ activeTab, modules, onNavigate }) => {
  const active = bottomTabFor(activeTab, modules);
  return (
    <nav
      aria-label="Main"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E8DDE2]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-5">
        {BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          const on = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={'ariaLabel' in item ? item.ariaLabel : undefined}
              aria-current={on ? 'page' : undefined}
              onClick={() => (item.id === 'notifications'
                ? window.dispatchEvent(new Event(OPEN_NOTIFICATIONS_EVENT))
                : onNavigate(item.id))}
              className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${on ? 'text-[#A84F70]' : 'text-[#4F6B8A]'}`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
