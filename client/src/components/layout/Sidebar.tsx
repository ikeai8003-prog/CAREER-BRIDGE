import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { LifeSituation, isHospitalRole } from '../../types';
import { navigateTo } from '../../services/router';
import { buildDynamicSidebarFromNeeds, normalizeNeedCode } from '../../config/supportMapping';
import { DynamicSidebar } from '../dashboard/DynamicSidebar';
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
  ShieldCheck,
  Landmark,
  TrendingUp,
  Database,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Search,
  FileText,
  Calendar,
  Bell,
  Settings,
  User as UserIcon,
  LogOut,
  Sparkles,
  Baby,
  Activity,
  Smile,
  Utensils,
  Scale,
  Sun,
  Award,
  Video,
  Shield,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  RefreshCw,
  FileQuestion,
  Send,
  FileCheck2,
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onOpenSettings?: () => void;
  onOpenRaiseTicket?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpenMobile,
  onCloseMobile,
  onOpenSettings,
  onOpenRaiseTicket,
}) => {
  const { user, logout, dashboardConfig } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const readiness = user?.profile?.readinessScore || 78;

  const activeSituation: LifeSituation =
    (dashboardConfig?.primarySituation as LifeSituation) ||
    (user?.profile?.lifeSituation as LifeSituation) ||
    'CAREER_BREAK_RETURN';

  const parseNeedsFromProfile = (raw?: string | null): string[] => {
    if (!raw) return [];
    const cleaned = raw.includes('|') ? raw.slice(0, raw.indexOf('|')).trim() : raw.trim();
    if (!cleaned) return [];
    if (cleaned.startsWith('[') && cleaned.endsWith(']')) {
      return cleaned.slice(1, -1).split(',').map((s) => s.replace(/["']/g, '').trim()).filter(Boolean);
    }
    return cleaned.split(',').map((s) => s.trim()).filter(Boolean);
  };

  const resolvedNeeds =
    (dashboardConfig?.selectedNeeds && dashboardConfig.selectedNeeds.length > 0
      ? dashboardConfig.selectedNeeds
      : dashboardConfig?.supportRequirements && dashboardConfig.supportRequirements.length > 0
        ? dashboardConfig.supportRequirements
        : parseNeedsFromProfile(user?.profile?.additionalSupportRequirements)) || [];

  const dynamicSidebarItems =
    user?.role === 'RETURNER' && !user?.profile?.isPlaced
      ? dashboardConfig?.sidebarItems && dashboardConfig.sidebarItems.length > 0
        ? dashboardConfig.sidebarItems
        : resolvedNeeds.length > 0
          ? buildDynamicSidebarFromNeeds(resolvedNeeds)
          : null
      : null;

  const handleSelect = (id: string) => {
    if (id === 'logout') {
      logout();
      navigateTo('landing');
      setActiveTab('landing');
      onCloseMobile();
      return;
    }
    if (id === 'settings') {
      if (onOpenSettings) onOpenSettings();
      onCloseMobile();
      return;
    }
    navigateTo(id);
    setActiveTab(id);
    onCloseMobile();
  };

  const isItemActive = (itemId: string): boolean => {
    if (activeTab === itemId) return true;
    if (itemId === 'admin' && activeTab === 'admin') return true;
    if (itemId === 'employer' && activeTab === 'employer') return true;
    if (itemId === 'dashboard' && activeTab === 'dashboard') return true;
    if (itemId === 'learning' && (activeTab === 'learning' || activeTab.startsWith('learning-'))) return true;
    if (itemId === 'jobs' && (activeTab === 'jobs' || activeTab === 'returnships')) return true;
    if (itemId === 'passport' && (activeTab === 'passport' || activeTab === 'resume-builder')) return true;
    if (itemId === 'resources' && (activeTab === 'resources' || activeTab === 'childcare-creche')) return true;
    if (itemId === 'admin-facilities' && (activeTab === 'admin-facilities' || activeTab === 'admin-healthcare')) return true;
    return false;
  };

  // 1. ADMIN SIDEBAR: Clean non-numbered labels with icons
  const adminSections = [
    {
      title: 'Platform Governance',
      items: [
        { id: 'admin', label: 'Dashboard Overview', icon: LayoutDashboard },
        { id: 'admin-tickets', label: 'Support Tickets', icon: FileQuestion, tag: 'Requests' },
        { id: 'admin-journeys', label: 'User Journeys & Audit', icon: Compass },
        { id: 'admin-users', label: 'User Management', icon: Users },
        { id: 'admin-referrals', label: 'Referral Verification', icon: CheckCircle2, tag: 'Verify' },
        { id: 'admin-recruiters', label: 'Recruiter Verification', icon: Building2, tag: 'Verify' },
        { id: 'admin-facilities', label: 'Hospital Management', icon: Building2, tag: 'Portals' },
        { id: 'admin-profile-approvals', label: 'Profile Approval Requests', icon: FileCheck2, tag: 'Review' },
        { id: 'admin-jobs', label: 'Job Management', icon: Briefcase },
        { id: 'admin-learning', label: 'Skills & Learning', icon: BookOpen },
        { id: 'admin-schemes', label: 'Government Schemes', icon: Landmark },
        { id: 'admin-community', label: 'Community Moderation', icon: Sparkles },
        { id: 'admin-analytics', label: 'Reports & Analytics', icon: TrendingUp },
        { id: 'admin-feedback', label: 'Feedback & Complaints', icon: AlertTriangle },
        { id: 'admin-settings', label: 'System Settings', icon: ShieldCheck },
        { id: 'admin-profile', label: 'My Profile', icon: UserIcon },
        { id: 'logout', label: 'Logout', icon: LogOut, isDanger: true },
      ],
    },
  ];

  // 2. RECRUITER / EMPLOYER SIDEBAR: Clean non-numbered labels
  const recruiterSections = [
    {
      title: 'Recruitment Hub',
      items: [
        { id: 'employer', label: 'Dashboard Overview', icon: LayoutDashboard },
        { id: 'employer-post-job', label: 'Post a Job', icon: Plus, tag: 'New' },
        { id: 'employer-jobs', label: 'Manage Jobs', icon: Briefcase },
        { id: 'employer-candidates', label: 'Browse Candidates', icon: Search },
        { id: 'employer-passport', label: 'Career Gap Passport', icon: Compass, tag: 'Verified' },
        { id: 'employer-applications', label: 'Applications', icon: FileText },
        { id: 'employer-shortlist', label: 'Candidate Shortlist', icon: CheckCircle2 },
        { id: 'employer-interviews', label: 'Interview Management', icon: Calendar },
        { id: 'employer-messages', label: 'Notifications', icon: Bell },
        { id: 'employer-analytics', label: 'Hiring Analytics', icon: TrendingUp },
        { id: 'employer-settings', label: 'Settings', icon: Settings },
        { id: 'logout', label: 'Logout', icon: LogOut, isDanger: true },
      ],
    },
  ];

  // 2B. HOSPITAL PORTAL SIDEBAR (12 dedicated operational pages + Settings Profile)
  const hospitalSections = [
    {
      title: 'Hospital Care Operations',
      items: [
        { id: 'hospital', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'hospital-patients', label: 'Patient Management', icon: Users },
        { id: 'hospital-appointments', label: 'Appointment Management', icon: Calendar },
        { id: 'hospital-staff', label: 'Doctors & Availability', icon: ShieldCheck },
        { id: 'hospital-medications', label: 'Medication Management', icon: Activity },
        { id: 'hospital-diet-plans', label: 'Patient Diet Plans', icon: Utensils },
        { id: 'hospital-communication', label: 'Patient Communication', icon: Send },
        { id: 'hospital-records', label: 'Patient Medical Records', icon: FileText },
        { id: 'hospital-services', label: 'Maternity Services', icon: Baby },
        { id: 'hospital-notifications', label: 'Notifications', icon: Bell },
        { id: 'hospital-analytics', label: 'Reports & Analytics', icon: TrendingUp },
        { id: 'hospital-settings', label: 'Settings', icon: Settings },
        { id: 'logout', label: 'Logout', icon: LogOut, isDanger: true },
      ],
    },
  ];

  const hasMentorshipAccess = resolvedNeeds.some(
    (n) => normalizeNeedCode(n) === 'MENTORSHIP_COMMUNITY'
  );

  // 3. PLACED EMPLOYEE SIDEBAR: Alumni Impact & Candidate Referrals (Community gated by user preference)
  const placedSections = [
    {
      title: 'Placed Alumni Hub',
      items: [
        { id: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard },
        { id: 'placed-refer-candidate', label: 'Refer a Candidate', icon: Send, tag: 'Impact' },
        { id: 'placed-my-referrals', label: 'My Submitted Referrals', icon: CheckCircle2, tag: 'Track' },
        { id: 'passport', label: 'Career Gap Passport™', icon: Compass, tag: 'Verified' },
        ...(hasMentorshipAccess
          ? [{ id: 'community', label: 'Mentorship & Community', icon: Users, tag: 'Network' }]
          : []),
        { id: 'profile', label: 'My Profile', icon: UserIcon },
        { id: 'settings', label: 'Settings', icon: Settings },
        { id: 'logout', label: 'Logout', icon: LogOut, isDanger: true },
      ],
    },
  ];

  // 4. CATEGORY 1: PREGNANT WOMEN SIDEBAR
  const pregnantSections = [
    {
      title: 'Maternal Care & Wellbeing',
      items: [
        { id: 'dashboard', label: 'Pregnancy Dashboard', icon: Baby, tag: 'Active' },
        { id: 'pregnancy-tracker', label: 'Journey Tracker', icon: Activity },
        { id: 'resources', label: 'Healthcare & Wellness', icon: HeartHandshake, tag: 'Clinics' },
        { id: 'appointments', label: 'Appointments', icon: Calendar },
        { id: 'pregnancy-wellness', label: 'Nutrition & Wellness', icon: Utensils },
        { id: 'finance', label: 'Financial Planning', icon: PiggyBank },
        { id: 'schemes', label: 'Government Schemes', icon: Landmark, tag: 'PMMVY' },
        { id: 'pregnancy-rights', label: 'Maternity Rights', icon: Scale },
        { id: 'pregnancy-mental-health', label: 'Mental Health Support', icon: Smile },
        { id: 'pregnancy-hospitals', label: 'Hospital Facilities', icon: Building2 },
        { id: 'pregnancy-leave-planner', label: 'Maternity Leave Planner', icon: Calendar },
        { id: 'pregnancy-childcare-planning', label: 'Childcare Planning', icon: Users },
        { id: 'pregnancy-postpartum-prep', label: 'Postpartum Prep', icon: Shield },
        { id: 'profile', label: 'My Profile', icon: UserIcon },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  // 5. CATEGORY 2: WOMEN ON MATERNITY LEAVE SIDEBAR
  const maternityLeaveSections = [
    {
      title: 'Leave, Recovery & Childcare',
      items: [
        { id: 'dashboard', label: 'Maternity Dashboard', icon: HeartHandshake, tag: 'Active' },
        { id: 'maternity-leave-planner', label: 'Leave Planner', icon: Calendar },
        { id: 'finance', label: 'Financial Planning', icon: PiggyBank },
        { id: 'schemes', label: 'Schemes & Benefits', icon: Landmark, tag: 'Benefits' },
        { id: 'maternity-postpartum', label: 'Postpartum Recovery', icon: Activity },
        { id: 'resources', label: 'Healthcare & Wellness', icon: HeartHandshake },
        { id: 'appointments', label: 'Appointments', icon: Calendar },
        { id: 'maternity-breastfeeding', label: 'Infant & Feeding Care', icon: Baby },
        { id: 'maternity-childcare', label: 'Childcare & Creches', icon: Building2, tag: 'Vetted' },
        { id: 'maternity-mental-health', label: 'Mental Health Support', icon: Smile },
        { id: 'maternity-family', label: 'Family Support', icon: Users },
        { id: 'maternity-return-planner', label: 'Return-to-Work Planner', icon: Compass },
        { id: 'jobs', label: 'Flexible Opportunities', icon: Briefcase, tag: 'Optional' },
        { id: 'profile', label: 'My Profile', icon: UserIcon },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  // 6. CATEGORY 3: RETURNING AFTER A CAREER BREAK SIDEBAR
  const careerBreakSections = [
    {
      title: 'Career Comeback Core',
      items: [
        { id: 'dashboard', label: 'Career Dashboard', icon: LayoutDashboard },
        { id: 'passport', label: 'Career Gap Passport™', icon: Compass, tag: 'Verified' },
        { id: 'ai', label: 'AI Career Coach', icon: Bot },
        { id: 'skills-assessment', label: 'Skills Assessment', icon: Activity },
        { id: 'learning', label: 'Skills & Learning', icon: BookOpen, tag: 'Live' },
        { id: 'resume-builder', label: 'Resume Builder', icon: FileText },
        { id: 'interview-prep', label: 'Interview Preparation', icon: Video },
        { id: 'jobs', label: 'Jobs & Returnships', icon: Briefcase, tag: 'Hiring' },
        { id: 'gap-employers', label: 'Gap-Friendly Companies', icon: Building2 },
        { id: 'applications', label: 'Application Tracking', icon: CheckCircle2 },
        { id: 'finance', label: 'Financial Planning', icon: PiggyBank },
        { id: 'schemes', label: 'Government Schemes', icon: Landmark },
        { id: 'community', label: 'Community & Mentors', icon: Users },
        { id: 'profile', label: 'My Profile', icon: UserIcon },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  // 7. CATEGORY 4: RETURNING AFTER MATERNITY LEAVE SIDEBAR
  const maternityReturnSections = [
    {
      title: 'Motherhood + Career Restart',
      items: [
        { id: 'dashboard', label: 'Career Restart Dashboard', icon: Sparkles, tag: 'Active' },
        { id: 'passport', label: 'Career Gap Passport™', icon: Compass, tag: 'Verified' },
        { id: 'ai', label: 'AI Career Coach', icon: Bot },
        { id: 'resume-builder', label: 'Resume Builder', icon: FileText },
        { id: 'learning', label: 'Skills Refresher', icon: BookOpen },
        { id: 'learning-all', label: 'Skills & Learning', icon: Award },
        { id: 'jobs', label: 'Returnship Opportunities', icon: Briefcase, tag: 'Programs' },
        { id: 'jobs-flexible', label: 'Flexible & Remote Jobs', icon: Sun },
        { id: 'interview-prep', label: 'Interview Preparation', icon: Video },
        { id: 'childcare-creche', label: 'Childcare & Creche Support', icon: Baby, tag: 'Vetted' },
        { id: 'finance', label: 'Financial Planning', icon: PiggyBank },
        { id: 'schemes', label: 'Government Schemes', icon: Landmark },
        { id: 'applications', label: 'Application Tracking', icon: CheckCircle2 },
        { id: 'community', label: 'Community & Mentors', icon: Users },
        { id: 'profile', label: 'My Profile', icon: UserIcon },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  // 8. CATEGORY 5: CAREGIVER / FAMILY BREAK SIDEBAR
  const caregiverSections = [
    {
      title: 'Caregiving & Career Relaunch',
      items: [
        { id: 'dashboard', label: 'Career Dashboard', icon: LayoutDashboard },
        { id: 'passport', label: 'Career Gap Passport™', icon: Compass, tag: 'Strengths' },
        { id: 'ai', label: 'AI Career Coach', icon: Bot },
        { id: 'skills-assessment', label: 'Skills Assessment', icon: Activity },
        { id: 'learning', label: 'Skills & Learning', icon: BookOpen },
        { id: 'resume-builder', label: 'Resume Builder', icon: FileText },
        { id: 'interview-prep', label: 'Interview Preparation', icon: Video },
        { id: 'jobs', label: 'Jobs & Returnships', icon: Briefcase, tag: 'Flexible' },
        { id: 'finance', label: 'Financial Planning', icon: PiggyBank },
        { id: 'schemes', label: 'Government Schemes', icon: Landmark },
        { id: 'community', label: 'Mentorship & Community', icon: Users },
        { id: 'profile', label: 'My Profile', icon: UserIcon },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  // Helper to map situation to section list
  const getReturnerSections = () => {
    if (user?.profile?.isPlaced) {
      return placedSections;
    }
    switch (activeSituation) {
      case 'PREGNANT':
        return pregnantSections;
      case 'MATERNITY_LEAVE':
        return maternityLeaveSections;
      case 'CAREER_BREAK_RETURN':
        return careerBreakSections;
      case 'MATERNITY_RETURN':
      case 'NEW_MOTHER':
        return maternityReturnSections;
      case 'CAREGIVER_BREAK':
      case 'CAREGIVER_FAMILY':
        return caregiverSections;
      case 'PLANNING_RETURN':
      case 'CURRENTLY_WORKING':
      case 'OTHER':
        return careerBreakSections;
      default:
        return careerBreakSections;
    }
  };

  const situationLabels: Record<LifeSituation, { title: string; subtitle: string; icon: any }> = {
    PREGNANT: { title: 'Currently Pregnant', subtitle: 'Healthcare & Maternity Benefits', icon: Baby },
    CURRENTLY_PREGNANT: { title: 'Currently Pregnant', subtitle: 'Healthcare & Maternity Benefits', icon: Baby },
    MATERNITY_LEAVE: { title: 'On Maternity Leave', subtitle: 'Recovery & Childcare Support', icon: HeartHandshake },
    CAREER_BREAK_RETURN: { title: 'Career Break Return', subtitle: 'Passport & Jobs Relaunch', icon: Briefcase },
    CAREER_BREAK: { title: 'Career Break Return', subtitle: 'Passport & Jobs Relaunch', icon: Briefcase },
    MATERNITY_RETURN: { title: 'Maternity Return', subtitle: 'Career Restart & Creche', icon: Sparkles },
    NEW_MOTHER: { title: 'Recently Mother', subtitle: 'Postpartum & Baby Care', icon: Sparkles },
    RECENTLY_BECAME_A_MOTHER: { title: 'Recently Mother', subtitle: 'Postpartum & Baby Care', icon: Sparkles },
    CAREGIVER_BREAK: { title: 'Family Caregiver', subtitle: 'Transferable Strength Comeback', icon: Compass },
    CAREGIVER_FAMILY: { title: 'Family Caregiver', subtitle: 'Transferable Strength Comeback', icon: Compass },
    CHILDCARE_FAMILY: { title: 'Family Caregiver', subtitle: 'Transferable Strength Comeback', icon: Compass },
    PLANNING_RETURN: { title: 'Planning Return', subtitle: 'Job Readiness & Reskilling', icon: Briefcase },
    RETURN_TO_WORK: { title: 'Planning Return', subtitle: 'Job Readiness & Reskilling', icon: Briefcase },
    CURRENTLY_WORKING: { title: 'Currently Working', subtitle: 'Growth, Upskilling & Balance', icon: Briefcase },
    OTHER: { title: 'Personalized Journey', subtitle: 'Custom Resources & Support', icon: Compass },
  };

  // Select the appropriate sidebar sections according to the user role and life situation
  const activeSections =
    user?.role === 'ADMIN'
      ? adminSections
      : user?.role === 'EMPLOYER'
        ? recruiterSections
        : isHospitalRole(user?.role)
          ? hospitalSections
          : getReturnerSections();

  const currentSitInfo = situationLabels[activeSituation] || situationLabels.CAREER_BREAK_RETURN;
  const CurrentSitIcon = currentSitInfo.icon;

  return (
    <>
      {/* Mobile backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed lg:sticky top-16 z-40 h-[calc(100vh-4rem)] bg-white/95 backdrop-blur-md border-r border-[#E9E4E5] p-3 flex flex-col justify-between transition-all duration-300 ease-in-out lg:translate-x-0 ${isCollapsed ? 'lg:w-20' : 'lg:w-72'
          } w-72 ${isOpenMobile ? 'translate-x-0' : '-translate-x-full'
          }`}
      >
        <div className="space-y-3 overflow-y-auto pr-1">
          {/* Sidebar Header & Expand/Collapse Toggle */}
          <div className="flex items-center justify-between pb-2 mb-1 border-b border-[#E9E4E5]/80">
            {!isCollapsed && (
              <span className="text-[11px] font-black uppercase tracking-wider text-[#243B5A] truncate">
                {user?.role === 'ADMIN'
                  ? 'Admin Portal'
                  : user?.role === 'EMPLOYER'
                    ? 'Recruiter Hub'
                    : isHospitalRole(user?.role)
                      ? 'Hospital Portal'
                      : 'Comeback Portal'}
              </span>
            )}

            {/* Desktop Expand / Collapse Button */}
            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className={`hidden lg:flex items-center justify-center p-1.5 rounded-xl text-[#525666] hover:text-[#243B5A] hover:bg-[#F8E8ED]/60 transition-colors ${isCollapsed ? 'mx-auto' : ''
                }`}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4 text-[#46617E]" />
              ) : (
                <ChevronLeft className="w-4 h-4 text-[#46617E]" />
              )}
            </button>

            {/* Mobile Close Button */}
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-xl text-[#525666] hover:text-[#243B5A] hover:bg-[#F8E8ED]/60 transition-colors"
              aria-label="Close mobile navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Career Journey Display (Admin-Governed) */}
          {user?.role === 'RETURNER' && (
            <div className="relative mb-2 pb-2 border-b border-[#E9E4E5]">
              {!isCollapsed ? (
                <>
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#525666] mb-1.5 flex items-center justify-between">
                    <span>Active Journey</span>
                    <span className="text-[9px] font-bold text-slate-700 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                      Admin Verified
                    </span>
                  </div>

                  <div className="w-full p-2.5 rounded-2xl bg-gradient-to-br from-[#F8E8ED]/80 via-white to-[#E8F0F8]/80 border border-[#D58AA0]/40 text-left transition-all shadow-2xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-white text-[#A84F70] border border-[#D58AA0]/30 flex items-center justify-center shrink-0 shadow-2xs">
                        <CurrentSitIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 truncate">
                        <div className="text-xs font-bold text-[#243B5A] truncate">
                          {currentSitInfo.title}
                        </div>
                        <div className="text-[10px] text-[#525666] truncate leading-tight">
                          {currentSitInfo.subtitle}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenRaiseTicket) onOpenRaiseTicket();
                        else setActiveTab('tickets');
                      }}
                      className="px-2.5 py-1 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-[10px] font-bold shrink-0 transition-colors shadow-2xs"
                      title="Raise a request to an administrator to update your career journey"
                    >
                      Request
                    </button>
                  </div>
                </>
              ) : (
                <div
                  className="w-10 h-10 mx-auto rounded-xl bg-gradient-to-br from-[#F8E8ED] to-[#E8F0F8] text-[#A84F70] border border-[#D58AA0]/40 flex items-center justify-center shadow-2xs cursor-pointer"
                  title={`Active Journey: ${currentSitInfo.title} (Admin Verified)`}
                  onClick={() => {
                    if (onOpenRaiseTicket) onOpenRaiseTicket();
                    else setActiveTab('tickets');
                  }}
                >
                  <CurrentSitIcon className="w-5 h-5" />
                </div>
              )}
            </div>
          )}

          {dynamicSidebarItems ? (
            <DynamicSidebar
              items={dynamicSidebarItems}
              isCollapsed={isCollapsed}
              isItemActive={isItemActive}
              onSelect={handleSelect}
            />
          ) : (
            activeSections.map((section, idx) => (
              <div key={idx} className="space-y-1">
                {!isCollapsed && (
                  <div className="px-3 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-[#525666] flex items-center justify-between">
                    <span>{section.title}</span>
                    {user && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#F8E8ED] text-[#A84F70] uppercase">
                        {user.role === 'RETURNER' ? 'MEMBER' : user.role}
                      </span>
                    )}
                  </div>
                )}

                {section.items.map((item: any) => {
                  const Icon = item.icon;
                  const isActive = isItemActive(item.id);

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      title={item.label}
                      className={`w-full flex items-center ${isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
                        } rounded-xl text-xs font-semibold transition-all relative ${item.isDanger
                          ? 'text-rose-800 hover:bg-rose-50 hover:text-rose-700'
                          : isActive
                            ? 'bg-[#F8E8ED] text-[#243B5A] shadow-xs font-bold border-l-4 border-[#A84F70]'
                            : 'text-[#243B5A] hover:text-[#1B2E46] hover:bg-[#F8E8ED]/50'
                        }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${item.isDanger
                              ? 'text-rose-700'
                              : isActive
                                ? 'text-[#A84F70]'
                                : 'text-[#46617E]'
                            }`}
                        />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </div>

                      {!isCollapsed && item.tag && (
                        <span
                          className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded-full uppercase tracking-wider shrink-0 ${isActive
                              ? 'bg-[#A84F70] text-white'
                              : item.id === 'schemes' || item.id === 'admin-learning'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/60'
                                : item.id === 'resources' || item.id === 'admin-recruiters'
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
            ))
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="space-y-2 mt-2 pt-2 border-t border-[#E9E4E5]">
          {!isCollapsed ? (
            <>
              {/* Platform Status Indicator */}
              <div className="p-2.5 rounded-2xl bg-[#E8F0F8]/50 border border-[#E9E4E5] shadow-2xs">
                <div className="flex items-center justify-between mb-0.5">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-[11px] font-bold text-[#243B5A]">Security & Platform</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Protected
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#525666] font-medium">
                  <span>Encrypted Data Privacy</span>
                  <span className="text-[#243B5A] font-semibold">Active</span>
                </div>
              </div>

              {/* Role Status or Readiness Widget */}
              {user?.role === 'RETURNER' ? (
                <div className="p-3 rounded-2xl bg-gradient-to-br from-[#F8E8ED]/60 via-white to-[#E8F0F8]/50 border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#A84F70]" />
                      <span className="text-[11px] font-bold text-[#243B5A]">
                        {dynamicSidebarItems
                          ? 'Active Focus Areas'
                          : activeSituation === 'PREGNANT'
                            ? 'Maternal Wellness'
                            : activeSituation === 'MATERNITY_LEAVE'
                              ? 'Leave & Recovery'
                              : 'Comeback Readiness'}
                      </span>
                    </div>
                    <span className="text-xs font-black text-[#243B5A]">
                      {dynamicSidebarItems
                        ? `${resolvedNeeds.length} Selected`
                        : `${readiness}%`}
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-[#E9E4E5] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#243B5A] to-[#D58AA0] rounded-full transition-all duration-500"
                      style={{
                        width: dynamicSidebarItems
                          ? `${Math.min(100, Math.max(15, resolvedNeeds.length * 10))}%`
                          : `${readiness}%`,
                      }}
                    />
                  </div>
                  <p className="text-[10px] text-[#525666] font-medium mt-1 leading-tight truncate">
                    {dynamicSidebarItems
                      ? user?.profile?.preferredLocation
                        ? `Personalized for ${user.profile.preferredLocation}`
                        : 'Tailored to your saved support selections'
                      : 'Verified profile & personalized modules active'}
                  </p>
                </div>
              ) : (
                <div className="px-3 py-2 rounded-xl bg-white border border-[#E9E4E5] flex items-center justify-between">
                  <div className="truncate">
                    <div className="text-[11px] font-bold text-[#243B5A] truncate">
                      {user?.profile?.fullName || user?.email}
                    </div>
                    <div className="text-[10px] text-[#A84F70] font-bold uppercase">{user?.role}</div>
                  </div>
                  <button
                    onClick={() => handleSelect('logout')}
                    className="p-1.5 text-[#525666] hover:text-rose-600 transition-colors"
                    title="Sign out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div
                className="w-10 h-10 rounded-xl bg-[#E8F0F8]/80 text-emerald-700 flex items-center justify-center"
                title="Security & Platform Protected"
              >
                <ShieldCheck className="w-5 h-5" />
              </div>
              <button
                type="button"
                onClick={() => handleSelect('logout')}
                className="w-10 h-10 rounded-xl hover:bg-rose-50 text-[#525666] hover:text-rose-800 flex items-center justify-center transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
