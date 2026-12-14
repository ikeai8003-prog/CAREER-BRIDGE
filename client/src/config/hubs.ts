import {
  Home, HeartHandshake, Briefcase, BookOpen, PiggyBank, Bot, LucideIcon,
} from 'lucide-react';
import { LifeSituation } from '../types';

/**
 * Unified returner navigation (Phase 1 simplification).
 * Replaces the 6 life-stage-specific sidebars with 5 hubs. Every hub tab
 * points at an EXISTING route id, so all old URLs and pages keep working.
 */
export interface HubTab { id: string; label: string; placedOnly?: boolean }
export interface Hub { id: string; label: string; icon: LucideIcon; tabs: HubTab[] }

export const RETURNER_HUBS: Hub[] = [
  {
    id: 'home', label: 'Home', icon: Home,
    tabs: [
      { id: 'dashboard', label: 'Overview' },
      { id: 'tickets', label: 'My Requests' },
      { id: 'profile', label: 'Profile' },
    ],
  },
  {
    id: 'health', label: 'Health & Family', icon: HeartHandshake,
    tabs: [
      { id: 'pregnancy-tracker', label: 'Journey' },
      { id: 'assistant-report', label: 'Health Assistant' },
      { id: 'resources', label: 'Visits & Booking' },
      { id: 'health-records', label: 'Reports & Reminders' },
      { id: 'pregnancy-wellness', label: 'Wellness' },
      { id: 'pregnancy-mental-health', label: 'Mind' },
      { id: 'pregnancy-hospitals', label: 'Hospitals' },
      { id: 'pregnancy-leave-planner', label: 'Leave Planner' },
      { id: 'pregnancy-postpartum-prep', label: 'Postpartum' },
      { id: 'pregnancy-childcare-planning', label: 'Childcare Plan' },
      { id: 'childcare-creche', label: 'Creches' },
      { id: 'pregnancy-rights', label: 'Rights' },
    ],
  },
  {
    id: 'career', label: 'Career', icon: Briefcase,
    tabs: [
      { id: 'passport', label: 'Passport' },
      { id: 'resume-builder', label: 'Resume' },
      { id: 'jobs', label: 'Jobs' },
      { id: 'applications', label: 'Applications' },
      { id: 'assistant-career', label: 'Career Mentor' },
      { id: 'community', label: 'Community' },
      { id: 'placed-refer-candidate', label: 'Refer', placedOnly: true },
      { id: 'placed-my-referrals', label: 'My Referrals', placedOnly: true },
    ],
  },
  {
    id: 'learn', label: 'Learn', icon: BookOpen,
    tabs: [
      { id: 'learning', label: 'Catalog' },
      { id: 'skills-assessment', label: 'Assessment' },
      { id: 'learning-enrolled', label: 'Enrolled' },
      { id: 'learning-saved', label: 'Saved' },
    ],
  },
  {
    id: 'money', label: 'Money', icon: PiggyBank,
    tabs: [
      { id: 'finance', label: 'Planner' },
      { id: 'schemes', label: 'Schemes' },
    ],
  },
  {
    // Desktop-only overview of the three AI assistants (each assistant also lives inside its module).
    id: 'assistant', label: 'AI Mentor', icon: Bot,
    tabs: [{ id: 'assistant', label: 'All assistants' }],
  },
];

/**
 * Phones get 4 bottom tabs: Learn merges into Career, and the AI Mentor overview is reached from Home
 * (each assistant is already inside its module). Desktop keeps all 6 hubs.
 */
export const MOBILE_HUBS: Hub[] = (() => {
  const byId = Object.fromEntries(RETURNER_HUBS.map((h) => [h.id, h]));
  return [
    byId.home,
    byId.health,
    { ...byId.career, tabs: [...byId.career.tabs, ...byId.learn.tabs] },
    byId.money,
  ];
})();

export const hubsFor = (mobile: boolean) => (mobile ? MOBILE_HUBS : RETURNER_HUBS);

/** Legacy route ids that should highlight a hub tab (aliases of the same page). */
const TAB_ALIASES: Record<string, string> = {
  'assistant-finance': 'finance',
  'learning-all': 'learning',
  'learning-catalog': 'learning',
  returnships: 'jobs',
  'jobs-flexible': 'jobs',
  'gap-employers': 'jobs',
  'my-applications': 'applications',
  'healthcare-visits': 'resources',
  'pregnancy-visits': 'resources',
  'maternal-visits': 'resources',
  'hospital-messages': 'resources',
  'maternity-leave-planner': 'pregnancy-leave-planner',
  'maternity-postpartum': 'pregnancy-postpartum-prep',
  'maternity-childcare': 'childcare-creche',
  'maternity-mental-health': 'pregnancy-mental-health',
  'maternity-breastfeeding': 'pregnancy-wellness',
  'maternity-family': 'childcare-creche',
  'maternity-return-planner': 'jobs',
  ai: 'assistant-career',
  'interview-prep': 'assistant-career',
};

export const canonicalTab = (tab: string) => TAB_ALIASES[tab] || tab;

export function getHubForTab(tab: string, mobile = false): Hub | undefined {
  const t = canonicalTab(tab);
  return hubsFor(mobile).find((h) => h.tabs.some((x) => x.id === t));
}

export function visibleTabs(hub: Hub, isPlaced: boolean): HubTab[] {
  return hub.tabs.filter((t) => !t.placedOnly || isPlaced);
}

/** Order of hubs on the Home dashboard, by life stage (nothing is hidden). */
export function hubOrderFor(situation?: LifeSituation | null): string[] {
  switch (situation) {
    case 'PREGNANT':
    case 'MATERNITY_LEAVE':
      return ['health', 'money', 'career', 'learn', 'assistant'];
    case 'MATERNITY_RETURN':
      return ['career', 'assistant', 'health', 'learn', 'money'];
    default:
      return ['career', 'assistant', 'learn', 'money', 'health'];
  }
}
