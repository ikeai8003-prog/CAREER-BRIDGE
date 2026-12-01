import React from 'react';
import {
  LayoutDashboard,
  Compass,
  Bot,
  Briefcase,
  BookOpen,
  HeartHandshake,
  PiggyBank,
  Users,
  Building2,
  Landmark,
  CheckCircle2,
  Calendar,
  Settings,
  User as UserIcon,
  Baby,
  Activity,
  Smile,
  Scale,
  Video,
  Sparkles,
} from 'lucide-react';
import { DynamicSidebarItemConfig } from '../../types';

const ICON_MAP: Record<string, React.ElementType> = {
  'layout-dashboard': LayoutDashboard,
  compass: Compass,
  bot: Bot,
  briefcase: Briefcase,
  'book-open': BookOpen,
  'heart-handshake': HeartHandshake,
  'piggy-bank': PiggyBank,
  users: Users,
  building: Building2,
  landmark: Landmark,
  'check-circle': CheckCircle2,
  calendar: Calendar,
  settings: Settings,
  user: UserIcon,
  baby: Baby,
  activity: Activity,
  smile: Smile,
  scale: Scale,
  video: Video,
};

interface DynamicSidebarProps {
  items: DynamicSidebarItemConfig[];
  isCollapsed: boolean;
  isItemActive: (id: string) => boolean;
  onSelect: (id: string) => void;
  sectionTitle?: string;
}

export const DynamicSidebar: React.FC<DynamicSidebarProps> = ({
  items,
  isCollapsed,
  isItemActive,
  onSelect,
  sectionTitle = 'Your Personalized Modules',
}) => {
  return (
    <div className="space-y-1">
      {!isCollapsed && (
        <div className="px-3 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-[#525666] flex items-center justify-between">
          <span className="flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#A84F70]" />
            <span>{sectionTitle}</span>
          </span>
          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#F8E8ED] text-[#A84F70] uppercase">
            MEMBER
          </span>
        </div>
      )}

      {items.map((item) => {
        const Icon = ICON_MAP[item.icon] || LayoutDashboard;
        const isActive = isItemActive(item.id);

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            title={item.label}
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
            } rounded-xl text-xs font-semibold transition-all relative ${
              isActive
                ? 'bg-[#F8E8ED] text-[#243B5A] shadow-xs font-bold border-l-4 border-[#A84F70]'
                : 'text-[#243B5A] hover:text-[#1B2E46] hover:bg-[#F8E8ED]/50'
            }`}
          >
            <div className="flex items-center gap-2.5 truncate">
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#A84F70]' : 'text-[#46617E]'
                }`}
              />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </div>

            {!isCollapsed && item.tag && (
              <span
                className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded-full uppercase tracking-wider shrink-0 ${
                  isActive
                    ? 'bg-[#A84F70] text-white'
                    : item.id === 'schemes'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/60'
                    : item.id === 'resources' || item.id === 'pregnancy-tracker'
                    ? 'bg-[#F8E8ED] text-[#8E3E5C] border border-[#D58AA0]/40'
                    : 'bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/40'
                }`}
              >
                {item.tag}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
