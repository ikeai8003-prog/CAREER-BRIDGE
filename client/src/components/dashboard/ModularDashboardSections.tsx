import React from 'react';
import {
  Heart,
  Baby,
  Landmark,
  Smile,
  Compass,
  GraduationCap,
  Briefcase,
  Users,
  Calendar,
  CheckCircle2,
  Clock,
  Video,
  ArrowRight,
  SlidersHorizontal,
  Bell,
  Bookmark,
  Activity,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  Job,
  Course,
  JobApplication,
  Profile,
  LifeSituation,
  SupportResource,
  PersonalizedDashboardConfig,
} from '../../types';
import { LIFE_SITUATION_OPTIONS } from '../../config/onboardingOptions';

interface ModularDashboardSectionsProps {
  activeNeedsList: string[];
  hasNeed: (need: string) => boolean;
  onNavigate: (tab: string) => void;
  onOpenManageNeeds: () => void;
  onOpenRaiseTicket: () => void;
  profile?: Profile;
  readinessScore: number;
  recommendedJobs: Job[];
  recommendedCourses: Course[];
  applications?: JobApplication[];
  scheduledInterviews: JobApplication[];
  maternalPatient?: any;
  appointments?: any[];
  dietPlans?: any[];
  scanReports?: any[];
  schemes?: any[];
  schemeApplications?: any[];
  childcareResources?: SupportResource[];
  communityPosts?: any[];
  savedJobs?: any[];
  learningProgress?: any[];
  notifications?: any[];
  dashboardConfig?: PersonalizedDashboardConfig | null;
  loading?: boolean;
  currentSituation: LifeSituation;
}

interface ProgressMetric {
  id: string;
  label: string;
  percentage: number | null;
  statusText: string;
  barColor: string;
  targetTab: string;
}

interface StatCard {
  id: string;
  label: string;
  value: string | number;
  subtext: string;
  tab: string;
}

interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  timestamp: string;
  tab: string;
  isUnread?: boolean;
}

interface QuickAccessModule {
  id: string;
  title: string;
  summary: string;
  tab: string;
  icon: React.ElementType;
  accent: string;
}

const formatSituationTitle = (situation: LifeSituation, dashboardConfig?: PersonalizedDashboardConfig | null): string => {
  if (dashboardConfig?.situationTitle) return dashboardConfig.situationTitle;
  const match = LIFE_SITUATION_OPTIONS.find((opt) => opt.id === situation);
  if (match) return match.title;
  return String(situation || 'CAREER_BREAK_RETURN')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatRelativeDate = (raw?: string): string => {
  if (!raw) return 'Recent';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

export const ModularDashboardSections: React.FC<ModularDashboardSectionsProps> = ({
  activeNeedsList,
  hasNeed,
  onNavigate,
  onOpenManageNeeds,
  profile,
  readinessScore,
  recommendedCourses = [],
  applications = [],
  scheduledInterviews = [],
  maternalPatient,
  appointments = [],
  scanReports = [],
  schemes = [],
  schemeApplications = [],
  childcareResources = [],
  communityPosts = [],
  savedJobs = [],
  learningProgress = [],
  notifications = [],
  dashboardConfig,
  loading = false,
  currentSituation,
}) => {
  if (activeNeedsList.length === 0) {
    return (
      <div className="p-8 sm:p-10 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#F8E8ED] text-[#A84F70] mx-auto flex items-center justify-center border border-[#D58AA0]/30">
          <SlidersHorizontal className="w-6 h-6 text-[#A84F70]" />
        </div>
        <h3 className="font-serif text-xl font-bold text-[#243B5A]">
          Personalize Your Dashboard
        </h3>
        <p className="text-xs sm:text-sm text-[#525666] max-w-md mx-auto">
          Select your support needs to track progress, statistics, and upcoming activities here.
        </p>
        <button
          type="button"
          onClick={onOpenManageNeeds}
          className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs shadow-sm transition-all inline-flex items-center gap-2"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#D58AA0]" />
          <span>Configure My Support Needs</span>
        </button>
      </div>
    );
  }

  const firstName = profile?.fullName?.trim().split(' ')[0] || 'there';
  const situationTitle = formatSituationTitle(currentSituation, dashboardConfig);
  const unreadNotifications = notifications.filter((n: any) => !n.isRead && !n.read);

  const upcomingAppointments = appointments.filter(
    (a: any) => !['CANCELLED', 'REJECTED', 'COMPLETED'].includes(String(a.status || '').toUpperCase())
  );
  const nextAppointment = upcomingAppointments[0] || appointments[0];

  // ---------------------------------------------------------------------------
  // B. PROGRESS OVERVIEW (Strictly computed from real backend records)
  // ---------------------------------------------------------------------------
  const progressItems: ProgressMetric[] = [];

  // 1. Onboarding / Profile Completion
  const profileChecks = [
    Boolean(profile?.fullName?.trim()),
    Boolean(profile?.phone?.trim() || profile?.userId),
    Boolean(dashboardConfig?.preferences?.location || profile?.preferredLocation),
    Boolean(dashboardConfig?.preferences?.education || profile?.education),
    Boolean(dashboardConfig?.preferences?.workPreference || profile?.workPreference),
    Boolean(dashboardConfig?.isOnboardingCompleted || profile?.onboardingCompleted),
  ];
  const completedProfileCount = profileChecks.filter(Boolean).length;
  const profileCompletionPct = Math.round((completedProfileCount / profileChecks.length) * 100);

  progressItems.push({
    id: 'profile-progress',
    label: 'Onboarding & Profile',
    percentage: profileCompletionPct,
    statusText: `${completedProfileCount} of ${profileChecks.length} milestones complete`,
    barColor: 'bg-[#243B5A]',
    targetTab: 'profile',
  });

  // 2. Pregnancy Journey Progress (when applicable & backed by data)
  if (hasNeed('PREGNANCY_MATERNITY') || currentSituation === 'PREGNANT') {
    const weeks = Number(maternalPatient?.gestationalWeeks || 0);
    if (weeks > 0) {
      const pct = Math.min(100, Math.round((weeks / 40) * 100));
      progressItems.push({
        id: 'pregnancy-progress',
        label: 'Pregnancy Journey',
        percentage: pct,
        statusText: `Week ${weeks} of 40 • ${maternalPatient?.trimester || 'Active Care'}`,
        barColor: 'bg-[#A84F70]',
        targetTab: 'pregnancy-tracker',
      });
    } else {
      const regStatus = maternalPatient?.hospitalRegistrationStatus;
      progressItems.push({
        id: 'pregnancy-progress',
        label: 'Pregnancy Journey',
        percentage: null,
        statusText: regStatus && regStatus !== 'UNREGISTERED'
          ? `Hospital status: ${String(regStatus).replace(/_/g, ' ')}`
          : 'Pregnancy week not set yet',
        barColor: 'bg-[#A84F70]',
        targetTab: 'pregnancy-tracker',
      });
    }
  }

  // 3. Wellness / Clinical Adherence (when healthcare or mental health selected)
  if (hasNeed('HEALTHCARE_WELLNESS') || hasNeed('MENTAL_HEALTH')) {
    const adherence = Number(maternalPatient?.adherenceScore || 0);
    if (maternalPatient?.isEnrolled && adherence > 0) {
      progressItems.push({
        id: 'care-adherence',
        label: 'Health & Wellness Adherence',
        percentage: Math.min(100, adherence),
        statusText: `${adherence}% care plan adherence`,
        barColor: 'bg-rose-500',
        targetTab: hasNeed('MENTAL_HEALTH') ? 'maternity-mental-health' : 'resources',
      });
    } else {
      progressItems.push({
        id: 'care-adherence',
        label: 'Health & Appointments',
        percentage: null,
        statusText: upcomingAppointments.length > 0
          ? `${upcomingAppointments.length} upcoming visit${upcomingAppointments.length === 1 ? '' : 's'}`
          : 'No active care schedule yet',
        barColor: 'bg-rose-500',
        targetTab: 'healthcare-visits',
      });
    }
  }

  // 4. Learning Progress (from actual enrollments)
  if (hasNeed('SKILL_DEVELOPMENT')) {
    if (learningProgress.length > 0) {
      const totalPct = learningProgress.reduce((acc: number, e: any) => {
        if (typeof e.progressPercent === 'number') return acc + e.progressPercent;
        if (String(e.status || '').toUpperCase() === 'COMPLETED') return acc + 100;
        return acc + 25;
      }, 0);
      const avgPct = Math.min(100, Math.round(totalPct / learningProgress.length));
      progressItems.push({
        id: 'learning-progress',
        label: 'Learning Progress',
        percentage: avgPct,
        statusText: `${avgPct}% across ${learningProgress.length} enrolled course${learningProgress.length === 1 ? '' : 's'}`,
        barColor: 'bg-sky-600',
        targetTab: 'learning',
      });
    } else {
      progressItems.push({
        id: 'learning-progress',
        label: 'Learning Progress',
        percentage: null,
        statusText: `${recommendedCourses.length} courses available • 0 enrolled`,
        barColor: 'bg-sky-600',
        targetTab: 'learning',
      });
    }
  }

  // 5. Career Comeback Readiness (when career / interview / jobs selected)
  if (hasNeed('CAREER_GUIDANCE') || hasNeed('INTERVIEW_PREP') || hasNeed('JOBS_RETURNSHIPS')) {
    const safeScore = Math.max(0, Math.min(100, Number(readinessScore || 0)));
    progressItems.push({
      id: 'career-readiness',
      label: 'Career Comeback Readiness',
      percentage: safeScore,
      statusText: applications.length > 0
        ? `${applications.length} active application${applications.length === 1 ? '' : 's'}`
        : `${safeScore}% profile readiness`,
      barColor: 'bg-emerald-600',
      targetTab: 'passport',
    });
  }

  // 6. Schemes Application Tracking (when gov schemes selected & tracked)
  if (hasNeed('GOV_SCHEMES_BENEFITS')) {
    const trackedCount = schemeApplications.length;
    const approvedCount = schemeApplications.filter(
      (s: any) => String(s.status || '').toUpperCase() === 'APPROVED'
    ).length;
    progressItems.push({
      id: 'scheme-tracking',
      label: 'Government Schemes',
      percentage: trackedCount > 0 ? Math.round((approvedCount / trackedCount) * 100) : null,
      statusText: trackedCount > 0
        ? `${approvedCount} approved of ${trackedCount} tracked`
        : `${schemes.length} eligible schemes available`,
      barColor: 'bg-amber-600',
      targetTab: 'schemes',
    });
  }

  // ---------------------------------------------------------------------------
  // C. KEY STATISTICS (Compact numbers for selected needs only)
  // ---------------------------------------------------------------------------
  const statCards: StatCard[] = [];

  if (hasNeed('PREGNANCY_MATERNITY') || hasNeed('HEALTHCARE_WELLNESS')) {
    statCards.push({
      id: 'stat-appointments',
      label: 'Upcoming Appointments',
      value: upcomingAppointments.length,
      subtext: nextAppointment
        ? `Next: ${nextAppointment.appointmentDate || 'Scheduled'}`
        : 'No upcoming visits',
      tab: 'healthcare-visits',
    });
  }

  if (hasNeed('PREGNANCY_MATERNITY')) {
    statCards.push({
      id: 'stat-scans',
      label: 'Maternal Records',
      value: scanReports.length,
      subtext: maternalPatient?.gestationalWeeks ? `Week ${maternalPatient.gestationalWeeks}` : 'Scan timeline',
      tab: 'pregnancy-tracker',
    });
  }

  if (hasNeed('GOV_SCHEMES_BENEFITS')) {
    statCards.push({
      id: 'stat-schemes',
      label: 'Eligible Schemes',
      value: schemes.length,
      subtext: `${schemeApplications.length} tracked`,
      tab: 'schemes',
    });
  }

  if (hasNeed('CHILDCARE_SUPPORT')) {
    statCards.push({
      id: 'stat-childcare',
      label: 'Childcare Options',
      value: childcareResources.length,
      subtext: 'Verified directory',
      tab: 'childcare-creche',
    });
  }

  if (hasNeed('JOBS_RETURNSHIPS')) {
    statCards.push({
      id: 'stat-applications',
      label: 'Active Applications',
      value: applications.length,
      subtext: `${scheduledInterviews.length} interview${scheduledInterviews.length === 1 ? '' : 's'}`,
      tab: 'applications',
    });
    statCards.push({
      id: 'stat-saved-jobs',
      label: 'Saved Jobs',
      value: savedJobs.length,
      subtext: 'Bookmarked roles',
      tab: 'jobs',
    });
  } else if (hasNeed('CAREER_GUIDANCE') || hasNeed('INTERVIEW_PREP')) {
    statCards.push({
      id: 'stat-readiness',
      label: 'Career Readiness',
      value: `${readinessScore}%`,
      subtext: scheduledInterviews.length > 0 ? `${scheduledInterviews.length} scheduled` : 'Career Gap Passport™',
      tab: hasNeed('INTERVIEW_PREP') ? 'interview-prep' : 'passport',
    });
  }

  if (hasNeed('SKILL_DEVELOPMENT')) {
    statCards.push({
      id: 'stat-learning',
      label: 'Learning Activities',
      value: learningProgress.length,
      subtext: `${recommendedCourses.length} curated courses`,
      tab: 'learning',
    });
  }

  if (hasNeed('MENTORSHIP_COMMUNITY')) {
    statCards.push({
      id: 'stat-community',
      label: 'Community Discussions',
      value: communityPosts.length,
      subtext: 'Mentors & peer circles',
      tab: 'community',
    });
  }

  statCards.push({
    id: 'stat-notifications',
    label: 'Unread Notifications',
    value: unreadNotifications.length,
    subtext: unreadNotifications.length > 0 ? 'Updates waiting' : 'All caught up',
    tab: 'profile',
  });

  // ---------------------------------------------------------------------------
  // D. PRIORITY ACTIONS (Maximum 3-5 time-sensitive / pending items)
  // ---------------------------------------------------------------------------
  const computedActions: Array<{ id: string; label: string; tab: string; badge?: string }> = [];
  const pushAction = (id: string, label: string, tab: string, badge?: string) => {
    if (computedActions.some((a) => a.tab === tab || a.id === id)) return;
    computedActions.push({ id, label, tab, badge });
  };

  if (profileCompletionPct < 100) {
    pushAction('act-profile', 'Complete Your Profile', 'profile', `${profileCompletionPct}%`);
  }
  if ((hasNeed('HEALTHCARE_WELLNESS') || hasNeed('PREGNANCY_MATERNITY')) && upcomingAppointments.length > 0) {
    pushAction('act-appt', 'View Upcoming Appointment', 'healthcare-visits', nextAppointment?.appointmentDate);
  } else if (hasNeed('PREGNANCY_MATERNITY') && !maternalPatient?.gestationalWeeks) {
    pushAction('act-preg-setup', 'Update Pregnancy Tracker', 'pregnancy-tracker');
  } else if (hasNeed('HEALTHCARE_WELLNESS')) {
    pushAction('act-hosp', 'Find Partner Hospitals', 'pregnancy-hospitals');
  }
  if (hasNeed('GOV_SCHEMES_BENEFITS')) {
    pushAction('act-schemes', 'Explore Eligible Schemes', 'schemes', schemes.length > 0 ? `${schemes.length}` : undefined);
  }
  if (hasNeed('SKILL_DEVELOPMENT')) {
    pushAction('act-learn', learningProgress.length > 0 ? 'Continue Learning' : 'Start a Course', 'learning');
  }
  if (hasNeed('JOBS_RETURNSHIPS')) {
    pushAction(
      'act-jobs',
      applications.length > 0 ? 'Review Job Applications' : 'Browse Jobs & Returnships',
      applications.length > 0 ? 'applications' : 'jobs'
    );
  }
  if (hasNeed('INTERVIEW_PREP')) {
    pushAction('act-interview', 'Practice Mock Interview', 'interview-prep');
  }
  if (hasNeed('CHILDCARE_SUPPORT')) {
    pushAction('act-childcare', 'Explore Childcare Options', 'childcare-creche');
  }
  if (hasNeed('MENTAL_HEALTH')) {
    pushAction('act-mental', 'Open Wellness Support', 'maternity-mental-health');
  }
  if (hasNeed('CAREER_GUIDANCE')) {
    pushAction('act-passport', 'View Career Roadmap', 'passport');
  }
  if (hasNeed('MENTORSHIP_COMMUNITY')) {
    pushAction('act-community', 'Visit Mentor Community', 'community');
  }

  const priorityActions = computedActions.slice(0, 5);

  // ---------------------------------------------------------------------------
  // E. RECENT ACTIVITY (Real backend records only)
  // ---------------------------------------------------------------------------
  const recentActivities: ActivityItem[] = [];

  notifications.slice(0, 4).forEach((n: any) => {
    recentActivities.push({
      id: `notif-${n.id}`,
      title: n.title || 'Update',
      subtitle: n.category || n.type || 'Notification',
      timestamp: formatRelativeDate(n.createdAt),
      tab: n.targetTab || 'dashboard',
      isUnread: !n.isRead && !n.read,
    });
  });

  if (recentActivities.length < 5) {
    appointments.slice(0, 2).forEach((a: any) => {
      recentActivities.push({
        id: `appt-${a.id}`,
        title: `Appointment ${String(a.status || 'Scheduled').toLowerCase()}`,
        subtitle: `${a.purpose || 'Consultation'} • ${a.appointmentDate || ''}`,
        timestamp: a.appointmentTime || a.appointmentDate || 'Scheduled',
        tab: 'healthcare-visits',
      });
    });
  }

  if (recentActivities.length < 5 && hasNeed('JOBS_RETURNSHIPS')) {
    applications.slice(0, 2).forEach((app: any) => {
      recentActivities.push({
        id: `app-${app.id}`,
        title: `Application: ${app.jobTitle || app.job?.title || 'Role'}`,
        subtitle: `Status: ${String(app.status || 'APPLIED').replace(/_/g, ' ')}`,
        timestamp: formatRelativeDate(app.updatedAt || app.createdAt),
        tab: 'applications',
      });
    });
  }

  const displayActivities = recentActivities.slice(0, 5);

  // ---------------------------------------------------------------------------
  // F. QUICK ACCESS (Short 1-line summary cards -> dedicated sidebar pages)
  // ---------------------------------------------------------------------------
  const quickModules: QuickAccessModule[] = [];
  if (hasNeed('PREGNANCY_MATERNITY')) {
    quickModules.push({
      id: 'mod-pregnancy',
      title: 'Pregnancy & Maternity',
      summary: maternalPatient?.gestationalWeeks
        ? `Week ${maternalPatient.gestationalWeeks} • ${scanReports.length} scans`
        : `${appointments.length} visits • Tracker`,
      tab: 'pregnancy-tracker',
      icon: Baby,
      accent: 'bg-[#F8E8ED] text-[#A84F70]',
    });
  }
  if (hasNeed('HEALTHCARE_WELLNESS')) {
    quickModules.push({
      id: 'mod-healthcare',
      title: 'Healthcare & Visits',
      summary: `${upcomingAppointments.length} upcoming appointment${upcomingAppointments.length === 1 ? '' : 's'}`,
      tab: 'healthcare-visits',
      icon: Heart,
      accent: 'bg-rose-50 text-rose-800',
    });
  }
  if (hasNeed('GOV_SCHEMES_BENEFITS')) {
    quickModules.push({
      id: 'mod-schemes',
      title: 'Government Schemes',
      summary: `${schemes.length} schemes • ${schemeApplications.length} tracked`,
      tab: 'schemes',
      icon: Landmark,
      accent: 'bg-amber-50 text-amber-700',
    });
  }
  if (hasNeed('CHILDCARE_SUPPORT')) {
    quickModules.push({
      id: 'mod-childcare',
      title: 'Childcare Support',
      summary: `${childcareResources.length} verified listings`,
      tab: 'childcare-creche',
      icon: Baby,
      accent: 'bg-pink-50 text-[#A84F70]',
    });
  }
  if (hasNeed('MENTAL_HEALTH')) {
    quickModules.push({
      id: 'mod-mental',
      title: 'Mental Health Support',
      summary: 'Wellness check-ins & counseling',
      tab: 'maternity-mental-health',
      icon: Smile,
      accent: 'bg-purple-50 text-purple-700',
    });
  }
  if (hasNeed('CAREER_GUIDANCE')) {
    quickModules.push({
      id: 'mod-career',
      title: 'Career Roadmap',
      summary: `${readinessScore}% readiness • Passport`,
      tab: 'passport',
      icon: Compass,
      accent: 'bg-[#E8F0F8] text-[#243B5A]',
    });
  }
  if (hasNeed('SKILL_DEVELOPMENT')) {
    const avgPct =
      learningProgress.length > 0
        ? Math.round(
            learningProgress.reduce((acc: number, lp: any) => acc + Number(lp.progressPercent || 0), 0) /
              learningProgress.length
          )
        : 0;
    quickModules.push({
      id: 'mod-learning',
      title: 'Skill Development',
      summary:
        learningProgress.length > 0
          ? `${learningProgress.length} active • ${avgPct}% complete`
          : `${recommendedCourses.length} structured courses`,
      tab: 'learning',
      icon: GraduationCap,
      accent: 'bg-sky-50 text-sky-700',
    });
  }
  if (hasNeed('INTERVIEW_PREP')) {
    quickModules.push({
      id: 'mod-interview',
      title: 'Interview Preparation',
      summary: scheduledInterviews.length > 0 ? `${scheduledInterviews.length} interview scheduled` : 'Mock practice & tips',
      tab: 'interview-prep',
      icon: Video,
      accent: 'bg-indigo-50 text-indigo-700',
    });
  }
  if (hasNeed('JOBS_RETURNSHIPS')) {
    quickModules.push({
      id: 'mod-jobs',
      title: 'Jobs & Returnships',
      summary: `${applications.length} applied • ${savedJobs.length} saved`,
      tab: 'jobs',
      icon: Briefcase,
      accent: 'bg-emerald-50 text-emerald-700',
    });
  }
  if (hasNeed('MENTORSHIP_COMMUNITY')) {
    quickModules.push({
      id: 'mod-community',
      title: 'Mentorship & Community',
      summary: `${communityPosts.length} discussions`,
      tab: 'community',
      icon: Users,
      accent: 'bg-teal-50 text-teal-700',
    });
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* A. COMPACT WELCOME SECTION */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-[#243B5A] to-[#A84F70] text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold">
              <Sparkles className="w-3 h-3 text-[#F8E8ED]" />
              <span>{situationTitle}</span>
            </div>
            <h1 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-white">
              Welcome back, {firstName}
            </h1>
            <p className="text-xs sm:text-sm text-[#E8F0F8]">
              {dashboardConfig?.welcomeMessage || `Focused overview across your ${activeNeedsList.length} selected support areas.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenManageNeeds}
            className="self-start sm:self-center px-3.5 py-2 rounded-xl bg-white text-[#243B5A] hover:bg-[#F8E8ED] text-xs font-bold transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Manage Support Needs</span>
          </button>
        </div>
      </div>

      {/* B. PROGRESS OVERVIEW */}
      <section aria-label="Progress Overview" className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-[#A84F70]" />
            <span>Progress Overview</span>
          </h2>
          {loading && <span className="text-[11px] text-[#525666]">Updating...</span>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {progressItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.targetTab)}
              className="p-3.5 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#D58AA0] text-left transition-all space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#243B5A]">{item.label}</span>
                <span className="text-xs font-extrabold text-[#A84F70]">
                  {item.percentage !== null ? `${item.percentage}%` : 'Status'}
                </span>
              </div>
              {item.percentage !== null && (
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${item.barColor}`}
                    style={{ width: `${Math.max(4, Math.min(100, item.percentage))}%` }}
                  />
                </div>
              )}
              <div className="text-[11px] text-[#525666] truncate">{item.statusText}</div>
            </button>
          ))}
        </div>
      </section>

      {/* C. KEY STATISTICS */}
      <section aria-label="Key Statistics">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {statCards.slice(0, 8).map((stat) => (
            <button
              key={stat.id}
              type="button"
              onClick={() => onNavigate(stat.tab)}
              className="p-4 rounded-2xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] shadow-xs text-left transition-all"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#525666] truncate">
                {stat.label}
              </div>
              <div className="text-2xl font-extrabold text-[#243B5A] mt-1">{stat.value}</div>
              <div className="text-[11px] text-[#A84F70] font-medium mt-0.5 truncate">{stat.subtext}</div>
            </button>
          ))}
        </div>
      </section>

      {/* D. PRIORITY ACTIONS & E. RECENT ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section aria-label="Priority Actions" className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs space-y-3">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#A84F70]" />
            <span>Priority Actions</span>
          </h2>
          <div className="space-y-2">
            {priorityActions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigate(act.tab)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCFA] hover:bg-[#F8E8ED]/40 border border-[#E9E4E5] hover:border-[#D58AA0] flex items-center justify-between gap-2 text-left transition-all"
              >
                <span className="text-xs font-bold text-[#243B5A]">{act.label}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {act.badge && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
                      {act.badge}
                    </span>
                  )}
                  <ArrowRight className="w-3.5 h-3.5 text-[#A84F70]" />
                </div>
              </button>
            ))}
          </div>
        </section>

        <section aria-label="Recent Activity" className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#A84F70]" />
              <span>Recent Activity</span>
            </h2>
            {unreadNotifications.length > 0 && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
                {unreadNotifications.length} unread
              </span>
            )}
          </div>
          {displayActivities.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#FFFCFA] border border-dashed border-[#E9E4E5] text-center text-xs text-[#525666]">
              No recent activity yet. Updates from appointments, learning, or applications will appear here.
            </div>
          ) : (
            <div className="space-y-2">
              {displayActivities.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.tab)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFCFA] hover:bg-[#F8E8ED]/30 border border-[#E9E4E5] flex items-center justify-between gap-3 text-left transition-all"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#243B5A] truncate flex items-center gap-1.5">
                      {item.isUnread && <span className="w-1.5 h-1.5 rounded-full bg-[#A84F70] shrink-0" />}
                      <span className="truncate">{item.title}</span>
                    </div>
                    <div className="text-[11px] text-[#525666] truncate">{item.subtitle}</div>
                  </div>
                  <span className="text-[10px] font-semibold text-[#525666] shrink-0">{item.timestamp}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* F. QUICK ACCESS (Short summaries linking to full dedicated pages) */}
      <section aria-label="Quick Access" className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5 px-0.5">
          <FileText className="w-4 h-4 text-[#A84F70]" />
          <span>Quick Access</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate(mod.tab)}
                className="p-4 rounded-2xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] shadow-xs flex items-center justify-between gap-3 text-left transition-all group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${mod.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#243B5A] truncate">{mod.title}</div>
                    <div className="text-[11px] text-[#525666] truncate">{mod.summary}</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#525666] group-hover:text-[#A84F70] shrink-0 transition-colors" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
