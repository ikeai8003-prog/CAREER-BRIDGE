import { DynamicSidebarItemConfig } from '../types';

export type SupportRequirementId =
  | 'HEALTHCARE_WELLNESS'
  | 'PREGNANCY_MATERNITY'
  | 'GOV_SCHEMES_BENEFITS'
  | 'CHILDCARE_SUPPORT'
  | 'MENTAL_HEALTH'
  | 'CAREER_GUIDANCE'
  | 'SKILL_DEVELOPMENT'
  | 'INTERVIEW_PREP'
  | 'JOBS_RETURNSHIPS'
  | 'MENTORSHIP_COMMUNITY';

export interface SupportModuleDefinition {
  id: SupportRequirementId;
  sectionKey: string;
  title: string;
  shortLabel: string;
  sidebarItems: DynamicSidebarItemConfig[];
  widgets: string[];
}

export const SUPPORT_MODULE_MAP: Record<SupportRequirementId, SupportModuleDefinition> = {
  PREGNANCY_MATERNITY: {
    id: 'PREGNANCY_MATERNITY',
    sectionKey: 'pregnancy_maternity',
    title: 'Pregnancy & Maternity Support',
    shortLabel: 'Pregnancy & Maternity',
    sidebarItems: [
      { id: 'pregnancy-tracker', label: 'Pregnancy & Maternity', icon: 'baby', tag: 'Care', needCode: 'PREGNANCY_MATERNITY' },
      { id: 'resources', label: 'Healthcare & Wellness', icon: 'heart-handshake', tag: 'Wellness', needCode: 'PREGNANCY_MATERNITY' },
      { id: 'healthcare-visits', label: 'My Appointments', icon: 'calendar', needCode: 'PREGNANCY_MATERNITY' },
    ],
    widgets: ['PREGNANCY_MATERNITY_WIDGET'],
  },
  HEALTHCARE_WELLNESS: {
    id: 'HEALTHCARE_WELLNESS',
    sectionKey: 'healthcare_wellness',
    title: 'Healthcare & Wellness',
    shortLabel: 'Healthcare & Wellness',
    sidebarItems: [
      { id: 'resources', label: 'Healthcare & Wellness', icon: 'heart-handshake', tag: 'Wellness', needCode: 'HEALTHCARE_WELLNESS' },
      { id: 'healthcare-visits', label: 'My Appointments', icon: 'calendar', needCode: 'HEALTHCARE_WELLNESS' },
      { id: 'pregnancy-hospitals', label: 'Partner Hospitals', icon: 'building', needCode: 'HEALTHCARE_WELLNESS' },
    ],
    widgets: ['HEALTHCARE_WELLNESS_WIDGET'],
  },
  GOV_SCHEMES_BENEFITS: {
    id: 'GOV_SCHEMES_BENEFITS',
    sectionKey: 'government_schemes',
    title: 'Government Schemes & Benefits',
    shortLabel: 'Government Schemes',
    sidebarItems: [
      { id: 'schemes', label: 'Government Schemes', icon: 'landmark', tag: 'Schemes', needCode: 'GOV_SCHEMES_BENEFITS' },
      { id: 'finance', label: 'Benefits & Eligibility', icon: 'piggy-bank', needCode: 'GOV_SCHEMES_BENEFITS' },
      { id: 'pregnancy-rights', label: 'Application Guidance', icon: 'scale', needCode: 'GOV_SCHEMES_BENEFITS' },
    ],
    widgets: ['GOV_SCHEMES_BENEFITS_WIDGET'],
  },
  CHILDCARE_SUPPORT: {
    id: 'CHILDCARE_SUPPORT',
    sectionKey: 'childcare_support',
    title: 'Childcare Support',
    shortLabel: 'Childcare Support',
    sidebarItems: [
      { id: 'childcare-creche', label: 'Childcare Support', icon: 'baby', tag: 'Creche', needCode: 'CHILDCARE_SUPPORT' },
      { id: 'maternity-family', label: 'Family Resources', icon: 'users', needCode: 'CHILDCARE_SUPPORT' },
    ],
    widgets: ['CHILDCARE_SUPPORT_WIDGET'],
  },
  MENTAL_HEALTH: {
    id: 'MENTAL_HEALTH',
    sectionKey: 'mental_health',
    title: 'Mental Health Support',
    shortLabel: 'Mental Wellness',
    sidebarItems: [
      { id: 'maternity-mental-health', label: 'Mental Wellness', icon: 'smile', tag: 'Support', needCode: 'MENTAL_HEALTH' },
      { id: 'resources', label: 'Healthcare & Wellness', icon: 'heart-handshake', needCode: 'MENTAL_HEALTH' },
    ],
    widgets: ['MENTAL_HEALTH_WIDGET'],
  },
  CAREER_GUIDANCE: {
    id: 'CAREER_GUIDANCE',
    sectionKey: 'career_guidance',
    title: 'Career Guidance',
    shortLabel: 'Career Roadmap',
    sidebarItems: [
      { id: 'passport', label: 'Career Roadmap', icon: 'compass', tag: 'Passport', needCode: 'CAREER_GUIDANCE' },
      { id: 'ai', label: 'AI Career Coach', icon: 'bot', needCode: 'CAREER_GUIDANCE' },
    ],
    widgets: ['CAREER_GUIDANCE_WIDGET'],
  },
  SKILL_DEVELOPMENT: {
    id: 'SKILL_DEVELOPMENT',
    sectionKey: 'skill_development',
    title: 'Skill Development & Learning',
    shortLabel: 'Skill Development',
    sidebarItems: [
      { id: 'learning', label: 'Skill Development', icon: 'book-open', tag: 'Courses', needCode: 'SKILL_DEVELOPMENT' },
      { id: 'skills-assessment', label: 'Skills Assessment', icon: 'activity', needCode: 'SKILL_DEVELOPMENT' },
    ],
    widgets: ['SKILL_DEVELOPMENT_WIDGET'],
  },
  INTERVIEW_PREP: {
    id: 'INTERVIEW_PREP',
    sectionKey: 'interview_prep',
    title: 'Interview Preparation',
    shortLabel: 'Interview Prep',
    sidebarItems: [
      { id: 'interview-prep', label: 'Interview Preparation', icon: 'video', tag: 'Practice', needCode: 'INTERVIEW_PREP' },
    ],
    widgets: ['INTERVIEW_PREPARATION_WIDGET'],
  },
  JOBS_RETURNSHIPS: {
    id: 'JOBS_RETURNSHIPS',
    sectionKey: 'jobs_returnships',
    title: 'Jobs & Returnships',
    shortLabel: 'Jobs & Returnships',
    sidebarItems: [
      { id: 'jobs', label: 'Jobs & Returnships', icon: 'briefcase', tag: 'Hiring', needCode: 'JOBS_RETURNSHIPS' },
      { id: 'applications', label: 'Application Tracking', icon: 'check-circle', needCode: 'JOBS_RETURNSHIPS' },
    ],
    widgets: ['JOBS_RETURNSHIPS_WIDGET'],
  },
  MENTORSHIP_COMMUNITY: {
    id: 'MENTORSHIP_COMMUNITY',
    sectionKey: 'mentorship_community',
    title: 'Mentorship & Community Support',
    shortLabel: 'Mentorship & Community',
    sidebarItems: [
      { id: 'community', label: 'Mentorship & Community', icon: 'users', tag: 'Network', needCode: 'MENTORSHIP_COMMUNITY' },
    ],
    widgets: ['MENTORSHIP_COMMUNITY_WIDGET'],
  },
};

export function normalizeNeedCode(raw: string): SupportRequirementId | null {
  const upper = raw.trim().toUpperCase().replace(/-/g, '_').replace(/ /g, '_');
  const aliasMap: Record<string, SupportRequirementId> = {
    HEALTHCARE_WELLNESS: 'HEALTHCARE_WELLNESS',
    HEALTHCARE_AND_WELLNESS: 'HEALTHCARE_WELLNESS',
    HEALTHCARE: 'HEALTHCARE_WELLNESS',
    PREGNANCY_MATERNITY: 'PREGNANCY_MATERNITY',
    PREGNANCY_MATERNITY_SUPPORT: 'PREGNANCY_MATERNITY',
    PREGNANCY_AND_MATERNITY_SUPPORT: 'PREGNANCY_MATERNITY',
    PREGNANCY: 'PREGNANCY_MATERNITY',
    GOV_SCHEMES_BENEFITS: 'GOV_SCHEMES_BENEFITS',
    GOVERNMENT_SCHEMES_BENEFITS: 'GOV_SCHEMES_BENEFITS',
    GOVERNMENT_SCHEMES_AND_BENEFITS: 'GOV_SCHEMES_BENEFITS',
    GOV_SCHEMES: 'GOV_SCHEMES_BENEFITS',
    CHILDCARE_SUPPORT: 'CHILDCARE_SUPPORT',
    CHILDCARE_AND_FAMILY: 'CHILDCARE_SUPPORT',
    CHILDCARE: 'CHILDCARE_SUPPORT',
    MENTAL_HEALTH: 'MENTAL_HEALTH',
    MENTAL_HEALTH_SUPPORT: 'MENTAL_HEALTH',
    EMOTIONAL_WELLNESS: 'MENTAL_HEALTH',
    CAREER_GUIDANCE: 'CAREER_GUIDANCE',
    CAREER_ROADMAP: 'CAREER_GUIDANCE',
    SKILL_DEVELOPMENT: 'SKILL_DEVELOPMENT',
    SKILL_DEVELOPMENT_LEARNING: 'SKILL_DEVELOPMENT',
    SKILL_DEVELOPMENT_AND_LEARNING: 'SKILL_DEVELOPMENT',
    SKILLS_LEARNING: 'SKILL_DEVELOPMENT',
    INTERVIEW_PREP: 'INTERVIEW_PREP',
    INTERVIEW_PREPARATION: 'INTERVIEW_PREP',
    JOBS_RETURNSHIPS: 'JOBS_RETURNSHIPS',
    JOBS_AND_RETURNSHIPS: 'JOBS_RETURNSHIPS',
    RETURNSHIPS: 'JOBS_RETURNSHIPS',
    MENTORSHIP_COMMUNITY: 'MENTORSHIP_COMMUNITY',
    MENTORSHIP_COMMUNITY_SUPPORT: 'MENTORSHIP_COMMUNITY',
    MENTORSHIP_AND_COMMUNITY_SUPPORT: 'MENTORSHIP_COMMUNITY',
  };
  return aliasMap[upper] || null;
}

export function buildDynamicSidebarFromNeeds(rawNeeds: string[]): DynamicSidebarItemConfig[] {
  const seenIds = new Set<string>();
  const items: DynamicSidebarItemConfig[] = [];

  const addItem = (item: DynamicSidebarItemConfig) => {
    if (!seenIds.has(item.id)) {
      seenIds.add(item.id);
      items.push(item);
    }
  };

  addItem({ id: 'dashboard', label: 'My Dashboard', icon: 'layout-dashboard', tag: 'Home' });

  for (const raw of rawNeeds) {
    const code = normalizeNeedCode(raw);
    if (!code) continue;
    const def = SUPPORT_MODULE_MAP[code];
    if (!def) continue;
    def.sidebarItems.forEach(addItem);
  }

  addItem({ id: 'profile', label: 'My Profile', icon: 'user' });
  addItem({ id: 'settings', label: 'Settings', icon: 'settings' });

  return items;
}
