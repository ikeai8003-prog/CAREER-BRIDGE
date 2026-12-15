import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Job, Course, JobApplication, LifeSituation, BudgetPlan, SupportResource } from '../types';
import {
  Sparkles,
  Compass,
  Briefcase,
  BookOpen,
  HeartHandshake,
  PiggyBank,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  Award,
  ChevronRight,
  Calendar,
  AlertCircle,
  Bookmark,
  Landmark,
  Building2,
  Coins,
  Baby,
  Pill,
  Video,
  Lock,
  ShieldCheck,
  Eye,
  ExternalLink,
  Check,
  Scale,
  Smile,
  Utensils,
  Sun,
  Activity,
  PhoneCall,
  FileText,
  UserCheck,
  Shield,
  HelpCircle,
  Users,
  FileQuestion,
  Send,
  CheckCircle,
  FileCheck2,
  Laptop,
  Heart,
  MessageSquare,
  GraduationCap,
  Target,
  SlidersHorizontal,
} from 'lucide-react';
import { RaiseTicketModal } from '../components/tickets/RaiseTicketModal';
import { UserTicketsSection } from '../components/tickets/UserTicketsSection';
import { HospitalSuggestionsSection } from '../components/healthcare/HospitalSuggestionsSection';
import { ReferCandidateModal } from '../components/referrals/ReferCandidateModal';
import { MyReferralsSection } from '../components/referrals/MyReferralsSection';
import { ReportPlacementModal } from '../components/profile/ReportPlacementModal';
import { UserProfileView } from '../components/profile/UserProfileView';
import { ManageSupportNeedsModal } from '../components/dashboard/ManageSupportNeedsModal';
import { ModularDashboardSections } from '../components/dashboard/ModularDashboardSections';

interface DashboardPageProps {
  onNavigate: (tab: string) => void;
  onOpenOnboarding?: () => void;
  activeSection?: string;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenOnboarding,
  activeSection,
}) => {
  const { user, updateProfileState, dashboardConfig } = useAuth();
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);
  const [recommendedCourses, setRecommendedCourses] = useState<Course[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [budgetPlan, setBudgetPlan] = useState<BudgetPlan | null>(null);
  const [maternalPatient, setMaternalPatient] = useState<any | null>(null);
  const [childcareResources, setChildcareResources] = useState<SupportResource[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [dietPlans, setDietPlans] = useState<any[]>([]);
  const [scanReports, setScanReports] = useState<any[]>([]);
  const [schemes, setSchemes] = useState<any[]>([]);
  const [schemeApplications, setSchemeApplications] = useState<any[]>([]);
  const [communityPosts, setCommunityPosts] = useState<any[]>([]);
  const [savedJobs, setSavedJobs] = useState<any[]>([]);
  const [learningProgress, setLearningProgress] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const profile = user?.profile;
  // Calculate dynamic readiness score based on real user profile completeness
  const calculateDynamicReadiness = () => {
    if (profile?.readinessScore !== undefined && profile?.readinessScore !== null && profile.readinessScore > 0) {
      return profile.readinessScore;
    }
    let score = 0;
    if (user?.id) score += 20; // Verified account
    if (profile?.fullName && profile.fullName.trim().length > 0) score += 15;
    if (profile?.skills && profile.skills.trim().length > 0) score += 25;
    if (profile?.targetRole && profile.targetRole.trim().length > 0) score += 15;
    if (profile?.breakDuration && profile.breakDuration.trim().length > 0) score += 10;
    if (applications.length > 0) score += 15;
    return score;
  };
  const readinessScore = calculateDynamicReadiness();

  // Active Life Situation (Admin-Governed / Backend-Persisted)
  const activeSituation: LifeSituation =
    (dashboardConfig?.primarySituation as LifeSituation) ||
    (profile?.lifeSituation as LifeSituation) ||
    'CAREER_BREAK_RETURN';

  const [currentSituation, setCurrentSituation] = useState<LifeSituation>(activeSituation);
  const [isRaiseTicketOpen, setIsRaiseTicketOpen] = useState(false);
  const [isManageNeedsOpen, setIsManageNeedsOpen] = useState(false);
  const [isReferModalOpen, setIsReferModalOpen] = useState(activeSection === 'placed-refer-candidate');
  const [isReportPlacementOpen, setIsReportPlacementOpen] = useState(false);
  const [referralsRefreshTrigger, setReferralsRefreshTrigger] = useState(0);

  const isPlacedEmployee = Boolean(profile?.isPlaced);

  // her selected needs first, then the sections her life situation brings
  const rawNeeds = dashboardConfig?.effectiveNeeds || dashboardConfig?.selectedNeeds || dashboardConfig?.supportRequirements || profile?.additionalSupportRequirements || [];
  const parseNeedsList = (val: any): string[] => {
    if (!val) return [];
    if (Array.isArray(val)) return val.map((s) => String(s).toUpperCase().replace(/-/g, '_').replace(/ /g, '_'));
    const str = String(val).trim();
    if (str.startsWith('[') && str.endsWith(']')) {
      return str
        .slice(1, -1)
        .split(',')
        .map((s) => s.replace(/["']/g, '').trim().toUpperCase().replace(/-/g, '_').replace(/ /g, '_'))
        .filter(Boolean);
    }
    return str
      .split(',')
      .map((s) => s.trim().toUpperCase().replace(/-/g, '_').replace(/ /g, '_'))
      .filter(Boolean);
  };
  const activeNeedsList = parseNeedsList(rawNeeds);

  const hasNeed = (target: string) => {
    const t = target.toUpperCase();
    return activeNeedsList.some((n) => n === t || n.includes(t) || t.includes(n));
  };

  const [selectedDashboardTab, setSelectedDashboardTab] = useState<'overview' | 'tickets' | 'hospitals' | 'referrals' | 'profile'>(
    activeSection === 'profile'
      ? 'profile'
      : activeSection === 'tickets'
      ? 'tickets'
      : activeSection === 'pregnancy-hospitals'
      ? 'hospitals'
      : activeSection === 'placed-my-referrals' || activeSection === 'placed-refer-candidate'
      ? 'referrals'
      : 'overview'
  );

  useEffect(() => {
    if (dashboardConfig?.primarySituation) {
      setCurrentSituation(dashboardConfig.primarySituation as LifeSituation);
    } else if (profile?.lifeSituation) {
      setCurrentSituation(profile.lifeSituation as LifeSituation);
    }
  }, [dashboardConfig?.primarySituation, profile?.lifeSituation]);

  useEffect(() => {
    if (activeSection === 'profile') {
      setSelectedDashboardTab('profile');
    } else if (activeSection === 'tickets') {
      setSelectedDashboardTab('tickets');
    } else if (activeSection === 'pregnancy-hospitals') {
      setSelectedDashboardTab('hospitals');
    } else if (activeSection === 'placed-my-referrals') {
      setSelectedDashboardTab('referrals');
    } else if (activeSection === 'placed-refer-candidate') {
      setSelectedDashboardTab('referrals');
      setIsReferModalOpen(true);
    } else {
      setSelectedDashboardTab('overview');
      // Smooth scroll to specialized section if targeted
      const sectionTargets: Record<string, string> = {
        'pregnancy-tracker': 'antenatal-checkups-section',
        'pregnancy-wellness': 'daily-wellness-section',
        'pregnancy-rights': 'maternity-rights-section',
        'pregnancy-leave-planner': 'antenatal-checkups-section',
        'maternity-leave-planner': 'leave-planner-section',
        'maternity-postpartum': 'leave-planner-section',
        'maternity-return-planner': 'leave-planner-section',
      };
      if (activeSection && sectionTargets[activeSection]) {
        setTimeout(() => {
          const el = document.getElementById(sectionTargets[activeSection]);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }
    }
  }, [activeSection]);

  const activeNeedsKey = activeNeedsList.join(',');

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [
          jobsRes,
          coursesRes,
          appsRes,
          budgetRes,
          healthRes,
          childcareRes,
          apptRes,
          dietRes,
          scansRes,
          schemesRes,
          schemeAppsRes,
          postsRes,
          savedJobsRes,
          learningProgRes,
          notifRes,
        ] = await Promise.all([
          api.getJobs().catch(() => ({ jobs: [] })),
          api.getCourses().catch(() => ({ courses: [] })),
          api.getMyApplications().catch(() => ({ applications: [] })),
          api.getBudget().catch(() => ({ budget: null })),
          api.getHealthcareStatus().catch(() => ({ patient: null })),
          api.getResources('CHILDCARE').catch(() => ({ resources: [] })),
          api.getPatientAppointments().catch(() => ({ appointments: [] })),
          api.getPatientHospitalDietPlans().catch(() => ({ dietPlans: [] })),
          api.getScanReports().catch(() => ({ scanReports: [] })),
          api.getSchemes().catch(() => ({ schemes: [] })),
          api.getMySchemeApplications().catch(() => ({ applications: [] })),
          api.getCommunityPosts().catch(() => ({ posts: [] })),
          api.getMySavedJobs().catch(() => ({ savedJobs: [] })),
          api.getMyLearningProgress().catch(() => ({ enrollments: [] })),
          api.getNotifications({ filter: 'ALL' }).catch(() => ({ notifications: [] })),
        ]);
        const activeJobs = jobsRes.jobs || [];
        setRecommendedJobs(activeJobs.slice(0, 6));
        setRecommendedCourses(coursesRes.courses?.slice(0, 4) || []);
        setApplications(appsRes.applications || []);
        setBudgetPlan(budgetRes?.budget || null);
        setMaternalPatient(healthRes?.patient || null);
        setChildcareResources(childcareRes?.resources || []);
        setAppointments(apptRes?.appointments || []);
        setDietPlans(dietRes?.dietPlans || []);
        setScanReports(scansRes?.scanReports || []);
        setSchemes(schemesRes?.schemes || []);
        setSchemeApplications(schemeAppsRes?.applications || []);
        setCommunityPosts(postsRes?.posts || []);
        setSavedJobs(savedJobsRes?.savedJobs || []);
        setLearningProgress(learningProgRes?.enrollments || []);
        setNotifications(notifRes?.notifications || []);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [activeNeedsKey, currentSituation]);

  const displayApplications = applications;
  const scheduledInterviews = displayApplications.filter((a) => a.status === 'INTERVIEW_SCHEDULED');

  const SITUATION_META = [
    {
      id: 'PREGNANT' as LifeSituation,
      title: 'Currently Pregnant',
      shortTitle: 'Pregnant',
      desc: 'Healthcare, financial & benefits',
      icon: Baby,
    },
    {
      id: 'MATERNITY_LEAVE' as LifeSituation,
      title: 'On Maternity Leave',
      shortTitle: 'Maternity Leave',
      desc: 'Childcare, leave planning & recovery',
      icon: HeartHandshake,
    },
    {
      id: 'NEW_MOTHER' as LifeSituation,
      title: 'Recently Mother',
      shortTitle: 'Motherhood',
      desc: 'Postpartum recovery, infant wellness & creche support',
      icon: Sparkles,
    },
    {
      id: 'MATERNITY_RETURN' as LifeSituation,
      title: 'Returning After Maternity',
      shortTitle: 'Maternity Return',
      desc: 'Career restart & creche support',
      icon: Sparkles,
    },
    {
      id: 'CAREGIVER_FAMILY' as LifeSituation,
      title: 'Family & Childcare',
      shortTitle: 'Caregiver Return',
      desc: 'Transferable skills & flexible career',
      icon: Users,
    },
    {
      id: 'CAREGIVER_BREAK' as LifeSituation,
      title: 'Family Caregiver',
      shortTitle: 'Caregiver Return',
      desc: 'Transferable skills & flexible career',
      icon: Compass,
    },
    {
      id: 'CAREER_BREAK_RETURN' as LifeSituation,
      title: 'Career Break Return',
      shortTitle: 'Career Break',
      desc: 'Passport, skills, resume & returnships',
      icon: Compass,
    },
    {
      id: 'PLANNING_RETURN' as LifeSituation,
      title: 'Planning Return to Work',
      shortTitle: 'Job Readiness',
      desc: 'Interview preparation, applications & recruiter matching',
      icon: Briefcase,
    },
    {
      id: 'CURRENTLY_WORKING' as LifeSituation,
      title: 'Currently Working',
      shortTitle: 'Professional Growth',
      desc: 'Upskilling, career advancement & work-life balance',
      icon: Laptop,
    },
    {
      id: 'OTHER' as LifeSituation,
      title: 'Personalized Journey',
      shortTitle: 'General Support',
      desc: 'Customized guidance, schemes & community network',
      icon: HelpCircle,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Compact Placed Alumni Header (when applicable) */}
      {isPlacedEmployee && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-white to-[#F8E8ED]/30 border border-emerald-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <CheckCircle className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#243B5A]">
                Placed Alumni
              </span>
              <span className="text-[11px] font-semibold text-[#243B5A] bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                {profile?.placementJobTitle || 'Placed Professional'} @ {profile?.placementEmployer || 'Partner Organization'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsReferModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5 text-[#D58AA0]" />
              <span>Refer Candidate</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedDashboardTab(selectedDashboardTab === 'referrals' ? 'overview' : 'referrals')}
              className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA]"
            >
              {selectedDashboardTab === 'referrals' ? 'Overview' : 'My Referrals'}
            </button>
          </div>
        </div>
      )}

      {/* Render Dedicated User Profile & Privacy Section if active */}
      {selectedDashboardTab === 'profile' && (
        <UserProfileView
          onOpenRaiseTicket={() => setIsRaiseTicketOpen(true)}
          onOpenReportPlacement={() => setIsReportPlacementOpen(true)}
        />
      )}

      {/* Render Support Tickets Section if active */}
      {selectedDashboardTab === 'tickets' && (
        <UserTicketsSection onOpenRaiseModal={() => setIsRaiseTicketOpen(true)} />
      )}

      {/* Render Find Hospitals Section if active */}
      {selectedDashboardTab === 'hospitals' && (
        <HospitalSuggestionsSection />
      )}

      {/* Render My Referrals Section if active */}
      {selectedDashboardTab === 'referrals' && (
        <MyReferralsSection onOpenReferModal={() => setIsReferModalOpen(true)} key={referralsRefreshTrigger} />
      )}

      {selectedDashboardTab === 'overview' && (
        <>
          {/* ========================================================================= */}
          {/* PLACED EMPLOYEE DASHBOARD                                                */}
          {/* ========================================================================= */}
          {isPlacedEmployee ? (
            <div className="space-y-6 animate-fade-in">
              {/* Hero Banner */}
              <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
                <div className="relative z-10 max-w-3xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Verified Career Comeback Alumni</span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    {profile?.fullName?.split(' ')[0] || 'Alumni'}, You Are Making An Impact!
                  </h2>
                  <p className="mt-2 text-sm text-[#E8F0F8] leading-relaxed max-w-2xl">
                    Successfully placed as <strong>{profile?.placementJobTitle || 'Professional'}</strong> at{' '}
                    <strong>{profile?.placementEmployer || 'Partner Organization'}</strong>. Help other women transition from
                    career breaks by referring qualified candidates to opportunities at your company.
                  </p>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => setIsReferModalOpen(true)}
                      className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shadow-xs flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5 text-[#A84F70]" />
                      <span>Refer a Candidate Now</span>
                    </button>
                    <button
                      onClick={() => setSelectedDashboardTab('referrals')}
                      className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
                      <span>Track My Referrals</span>
                    </button>
                    <button
                      onClick={() => onNavigate('passport')}
                      className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#F8E8ED]" />
                      <span>Career Gap Passport™</span>
                    </button>
                    {hasNeed('MENTORSHIP_COMMUNITY') && (
                      <button
                        onClick={() => onNavigate('community')}
                        className="px-4 py-2 rounded-xl bg-[#A84F70] hover:bg-[#8E3E5C] text-white font-bold text-xs transition-colors flex items-center gap-1.5 shadow-xs"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Mentorship &amp; Community</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
              </div>

              {/* Placed Alumni Impact Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#525666] uppercase">Placement Status</span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-800 flex items-center justify-center font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-xl font-bold text-[#243B5A]">Verified</div>
                  <div className="text-[11px] text-emerald-700 font-semibold mt-1">Admin Approved Placement</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#525666] uppercase">Current Employer</span>
                    <div className="w-7 h-7 rounded-lg bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center font-bold">
                      <Building2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-base font-bold text-[#243B5A] truncate">{profile?.placementEmployer || 'Partner Company'}</div>
                  <div className="text-[11px] text-[#525666] font-medium mt-1 truncate">{profile?.placementJobTitle || 'Placed Professional'}</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#525666] uppercase">Alumni Giving Back</span>
                    <div className="w-7 h-7 rounded-lg bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold">
                      <Send className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-xl font-bold text-[#243B5A]">Referral Hub</div>
                  <div className="text-[11px] text-[#A84F70] font-semibold mt-1">Empower returning women</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#525666] uppercase">Community Rank</span>
                    <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-800 flex items-center justify-center font-bold">
                      <Award className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-xl font-bold text-[#243B5A]">Alumni Mentor</div>
                  <div className="text-[11px] text-amber-700 font-semibold mt-1">Inspiration & Comeback Guide</div>
                </div>
              </div>

              {/* Referrals Section within Overview */}
              <MyReferralsSection onOpenReferModal={() => setIsReferModalOpen(true)} key={referralsRefreshTrigger} />
            </div>
          ) : (
            <ModularDashboardSections
              activeNeedsList={activeNeedsList}
              hasNeed={hasNeed}
              onNavigate={onNavigate}
              onOpenManageNeeds={() => setIsManageNeedsOpen(true)}
              onOpenRaiseTicket={() => setIsRaiseTicketOpen(true)}
              profile={profile}
              readinessScore={readinessScore}
              recommendedJobs={recommendedJobs}
              recommendedCourses={recommendedCourses}
              applications={applications}
              scheduledInterviews={scheduledInterviews}
              maternalPatient={maternalPatient}
              appointments={appointments}
              dietPlans={dietPlans}
              scanReports={scanReports}
              schemes={schemes}
              schemeApplications={schemeApplications}
              childcareResources={childcareResources}
              communityPosts={communityPosts}
              savedJobs={savedJobs}
              learningProgress={learningProgress}
              notifications={notifications}
              dashboardConfig={dashboardConfig}
              loading={loading}
              currentSituation={currentSituation}
            />
          )}
        </>
      )}

      <ManageSupportNeedsModal
        isOpen={isManageNeedsOpen}
        onClose={() => setIsManageNeedsOpen(false)}
      />

      <RaiseTicketModal
        isOpen={isRaiseTicketOpen}
        onClose={() => setIsRaiseTicketOpen(false)}
        onTicketCreated={() => {
          setSelectedDashboardTab('tickets');
        }}
      />

      <ReferCandidateModal
        isOpen={isReferModalOpen}
        onClose={() => setIsReferModalOpen(false)}
        onSuccess={() => setReferralsRefreshTrigger((prev) => prev + 1)}
        defaultCompany={profile?.placementEmployer || ''}
      />

      <ReportPlacementModal
        isOpen={isReportPlacementOpen}
        onClose={() => setIsReportPlacementOpen(false)}
        onSuccess={() => {
          setSelectedDashboardTab('tickets');
        }}
      />
    </div>
  );
};
