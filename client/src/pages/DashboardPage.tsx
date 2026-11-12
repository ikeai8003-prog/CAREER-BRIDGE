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
} from 'lucide-react';
import { RaiseTicketModal } from '../components/tickets/RaiseTicketModal';
import { UserTicketsSection } from '../components/tickets/UserTicketsSection';
import { HospitalSuggestionsSection } from '../components/healthcare/HospitalSuggestionsSection';
import { ReferCandidateModal } from '../components/referrals/ReferCandidateModal';
import { MyReferralsSection } from '../components/referrals/MyReferralsSection';
import { ReportPlacementModal } from '../components/profile/ReportPlacementModal';
import { UserProfileView } from '../components/profile/UserProfileView';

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
  const { user, updateProfileState } = useAuth();
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);
  const [recommendedCourses, setRecommendedCourses] = useState<Course[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [budgetPlan, setBudgetPlan] = useState<BudgetPlan | null>(null);
  const [maternalPatient, setMaternalPatient] = useState<any | null>(null);
  const [childcareResources, setChildcareResources] = useState<SupportResource[]>([]);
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

  // Active Life Situation (Admin-Governed)
  const activeSituation: LifeSituation =
    (profile?.lifeSituation as LifeSituation) || 'CAREER_BREAK_RETURN';

  const [currentSituation, setCurrentSituation] = useState<LifeSituation>(activeSituation);
  const [isRaiseTicketOpen, setIsRaiseTicketOpen] = useState(false);
  const [isReferModalOpen, setIsReferModalOpen] = useState(activeSection === 'placed-refer-candidate');
  const [isReportPlacementOpen, setIsReportPlacementOpen] = useState(false);
  const [referralsRefreshTrigger, setReferralsRefreshTrigger] = useState(0);

  const isPlacedEmployee = Boolean(profile?.isPlaced);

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
    if (profile?.lifeSituation) {
      setCurrentSituation(profile.lifeSituation as LifeSituation);
    }
  }, [profile?.lifeSituation]);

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

  // Profile Visibility
  const [profileVisibility, setProfileVisibility] = useState<string>(
    profile?.profileVisibility || 'EMPLOYERS_ONLY'
  );
  const [visibilitySaved, setVisibilitySaved] = useState(false);

  useEffect(() => {
    if (profile?.profileVisibility) {
      setProfileVisibility(profile.profileVisibility);
    }
  }, [profile?.profileVisibility]);

  const handleUpdateVisibility = async (val: string) => {
    setProfileVisibility(val);
    try {
      await api.updateProfile({ profileVisibility: val });
      setVisibilitySaved(true);
      setTimeout(() => setVisibilitySaved(false), 3000);
    } catch {
      // non-blocking
    }
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [jobsRes, coursesRes, appsRes, budgetRes, healthRes, childcareRes] = await Promise.all([
          api.getJobs().catch(() => ({ jobs: [] })),
          api.getCourses().catch(() => ({ courses: [] })),
          api.getMyApplications().catch(() => ({ applications: [] })),
          api.getBudget().catch(() => ({ budget: null })),
          api.getHealthcareStatus().catch(() => ({ patient: null })),
          api.getResources('CHILDCARE').catch(() => ({ resources: [] })),
        ]);
        const activeJobs = jobsRes.jobs || [];
        setRecommendedJobs(activeJobs.slice(0, 4));
        setRecommendedCourses(coursesRes.courses?.slice(0, 3) || []);
        setApplications(appsRes.applications || []);
        setBudgetPlan(budgetRes?.budget || null);
        setMaternalPatient(healthRes?.patient || null);
        setChildcareResources(childcareRes?.resources || []);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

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
      id: 'CAREER_BREAK_RETURN' as LifeSituation,
      title: 'Career Break Return',
      shortTitle: 'Career Break',
      desc: 'Passport, skills, resume & returnships',
      icon: Briefcase,
    },
    {
      id: 'MATERNITY_RETURN' as LifeSituation,
      title: 'Returning After Maternity',
      shortTitle: 'Maternity Return',
      desc: 'Career restart & creche support',
      icon: Sparkles,
    },
    {
      id: 'CAREGIVER_BREAK' as LifeSituation,
      title: 'Family Caregiver',
      shortTitle: 'Caregiver Return',
      desc: 'Transferable skills & flexible career',
      icon: Compass,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* 1. Verified Career Journey & Request Controller */}
      {isPlacedEmployee ? (
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-emerald-50 via-white to-[#F8E8ED]/30 border border-emerald-200/80 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold border border-emerald-200 shadow-2xs shrink-0">
                <CheckCircle className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#243B5A]">
                    Placed Alumni Status
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Verified Placement
                  </span>
                  <span className="text-[10px] font-bold text-[#243B5A] bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                    {profile?.placementJobTitle || 'Placed Professional'} @ {profile?.placementEmployer || 'Partner Organization'}
                  </span>
                </div>
                <p className="text-[11px] text-[#777985] mt-0.5 leading-relaxed">
                  Congratulations on your comeback! As a placed alumni, you can refer talented women to open roles at your organization.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start lg:self-center flex-wrap">
              <button
                type="button"
                onClick={() => setIsReferModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5 text-[#D58AA0]" />
                <span>Refer a Candidate</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedDashboardTab(selectedDashboardTab === 'referrals' ? 'overview' : 'referrals')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                  selectedDashboardTab === 'referrals'
                    ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70]'
                    : 'bg-white border-[#E9E4E5] text-[#243B5A] hover:bg-[#FFFCFA]'
                }`}
              >
                {selectedDashboardTab === 'referrals' ? 'Back to Overview' : 'My Referrals'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDashboardTab(selectedDashboardTab === 'tickets' ? 'overview' : 'tickets')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                  selectedDashboardTab === 'tickets'
                    ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70]'
                    : 'bg-white border-[#E9E4E5] text-[#243B5A] hover:bg-[#FFFCFA]'
                }`}
              >
                {selectedDashboardTab === 'tickets' ? 'Back to Overview' : 'Support Tickets'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold border border-[#D58AA0]/30 shadow-2xs shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#A84F70]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#243B5A]">
                    Active Career Journey
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-[#243B5A] border border-slate-200">
                    Admin Verified
                  </span>
                  <span className="text-[10px] font-bold text-[#A84F70] bg-[#F8E8ED] px-2.5 py-0.5 rounded-full border border-[#D58AA0]/30">
                    {SITUATION_META.find((s) => s.id === currentSituation)?.title}
                  </span>
                </div>
                <p className="text-[11px] text-[#777985] mt-0.5 leading-relaxed">
                  Your modules and comeback tools are personalized based on this verified stage. Need to transition your journey or update profile records? Raise a request to an administrator.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start lg:self-center flex-wrap">
              {profile?.placementStatus === 'PENDING' ? (
                <span className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Placement Under Review</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsReportPlacementOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
                >
                  <FileCheck2 className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Confirm Placement</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsRaiseTicketOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
              >
                <FileQuestion className="w-3.5 h-3.5 text-[#D58AA0]" />
                <span>Raise Request</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedDashboardTab(selectedDashboardTab === 'tickets' ? 'overview' : 'tickets')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                  selectedDashboardTab === 'tickets'
                    ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70]'
                    : 'bg-white border-[#E9E4E5] text-[#243B5A] hover:bg-[#FFFCFA]'
                }`}
              >
                {selectedDashboardTab === 'tickets' ? 'Back to Overview' : 'Support Tickets'}
              </button>
              {currentSituation === 'PREGNANT' && (
                <button
                  type="button"
                  onClick={() => setSelectedDashboardTab(selectedDashboardTab === 'hospitals' ? 'overview' : 'hospitals')}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                    selectedDashboardTab === 'hospitals'
                      ? 'bg-[#E8F0F8] border-[#7696B8] text-[#243B5A]'
                      : 'bg-white border-[#E9E4E5] text-[#243B5A] hover:bg-[#FFFCFA]'
                  }`}
                >
                  {selectedDashboardTab === 'hospitals' ? 'Back to Overview' : 'Find Hospitals'}
                </button>
              )}
            </div>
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
                      <Send className="w-3.5 h-3.5 text-[#D58AA0]" />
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
                  </div>
                </div>
                <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
              </div>

              {/* Placed Alumni Impact Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#777985] uppercase">Placement Status</span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-xl font-bold text-[#243B5A]">Verified</div>
                  <div className="text-[11px] text-emerald-700 font-semibold mt-1">Admin Approved Placement</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#777985] uppercase">Current Employer</span>
                    <div className="w-7 h-7 rounded-lg bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center font-bold">
                      <Building2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-base font-bold text-[#243B5A] truncate">{profile?.placementEmployer || 'Partner Company'}</div>
                  <div className="text-[11px] text-[#777985] font-medium mt-1 truncate">{profile?.placementJobTitle || 'Placed Professional'}</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#777985] uppercase">Alumni Giving Back</span>
                    <div className="w-7 h-7 rounded-lg bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold">
                      <Send className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-xl font-bold text-[#243B5A]">Referral Hub</div>
                  <div className="text-[11px] text-[#A84F70] font-semibold mt-1">Empower returning women</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#777985] uppercase">Community Rank</span>
                    <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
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
            <>

      {/* ========================================================================= */}
      {/* 2. PREGNANT WOMEN DASHBOARD                                               */}
      {/* ========================================================================= */}
      {currentSituation === 'PREGNANT' && (
        <div className="space-y-6 animate-fade-in">
          {/* Hero Banner */}
          <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
            <div className="relative z-10 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
                <Baby className="w-3.5 h-3.5 text-[#F8E8ED]" />
                <span>Maternal Care & Wellness Space</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {profile?.fullName?.split(' ')[0] || 'Priya'}, Your Pregnancy Journey is Protected
              </h2>
              <p className="mt-2 text-sm text-[#E8F0F8] leading-relaxed max-w-2xl">
                Current Stage: <strong>{profile?.pregnancyStage || 'Second Trimester (Week 24)'}</strong> • Expected Delivery:{' '}
                <strong>{profile?.expectedDeliveryDate || 'August 15, 2026'}</strong> (~16 weeks to go).
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => setSelectedDashboardTab('hospitals')}
                  className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shadow-xs flex items-center gap-1.5"
                >
                  <Building2 className="w-3.5 h-3.5 text-[#D58AA0]" />
                  <span>Find Hospitals & Healthcare Facilities</span>
                </button>
                <button
                  onClick={() => onNavigate('schemes')}
                  className="px-4 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/30 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Landmark className="w-3.5 h-3.5 text-emerald-300" />
                  <span>PMMVY ₹5,000 Govt Benefit</span>
                </button>
                <button
                  onClick={() => onNavigate('finance')}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <PiggyBank className="w-3.5 h-3.5 text-[#F8E8ED]" />
                  <span>Delivery Expense Budget</span>
                </button>
              </div>
            </div>
            <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          </div>

          {/* Section A & B: Upcoming Clinical Appointments & Healthcare Reminders */}
          <div id="antenatal-checkups-section" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#D58AA0]" />
                    Antenatal Checkups & Clinical Reminders
                  </h3>
                  <p className="text-xs text-[#777985]">
                    {profile?.preferredHospitalName || profile?.hospitalPreference
                      ? `Preferred facility: ${profile.preferredHospitalName || profile.hospitalPreference}`
                      : 'Hospital selection is optional • Explore accredited facilities below'}
                  </p>
                </div>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  On Schedule
                </span>
              </div>

              <div className="space-y-3">
                {maternalPatient?.scanReports && maternalPatient.scanReports.length > 0 ? (
                  maternalPatient.scanReports.slice(0, 2).map((scan: any) => (
                    <div key={scan.id} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold shrink-0">
                          <Activity className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-[#243B5A]">{scan.title}</h4>
                          <p className="text-xs text-[#777985]">{scan.hospitalName} • {scan.radiologistName}</p>
                          <div className="mt-1 flex items-center gap-2 text-[10px] text-[#A84F70] font-semibold">
                            <span>🗓️ {scan.scanDate}</span>
                            <span>•</span>
                            <span>{scan.indication || 'Antenatal ultrasound evaluation'}</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        Recorded
                      </span>
                    </div>
                  ))
                ) : maternalPatient?.hospitalRegistration?.isRegistered ? (
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold shrink-0">
                        <Activity className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-[#243B5A]">Registered Care Provider</h4>
                        <p className="text-xs text-[#777985]">{maternalPatient.hospitalRegistration.hospitalName}</p>
                        <div className="mt-1 flex items-center gap-2 text-[10px] text-[#A84F70] font-semibold">
                          <span>UHID: {maternalPatient.hospitalRegistration.hospitalUHID}</span>
                          <span>•</span>
                          <span>Attending Doctor: {maternalPatient.hospitalRegistration.assignedDoctor}</span>
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      Active
                    </span>
                  </div>
                ) : (
                  <div className="p-5 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985] space-y-2">
                    <Activity className="w-6 h-6 text-[#A84F70] mx-auto opacity-60" />
                    <p className="font-bold text-[#243B5A]">No antenatal checkups or ultrasound scans logged yet</p>
                    <p>Register with an accredited maternity center to receive your clinical UHID and scan tracker.</p>
                    <button
                      onClick={() => setSelectedDashboardTab('hospitals')}
                      className="mt-1 px-3.5 py-1.5 rounded-xl bg-[#F8E8ED] text-[#A84F70] font-bold text-xs hover:bg-[#D58AA0]/20 transition-colors"
                    >
                      Browse Maternity Hospitals
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Daily Wellness Tracker */}
            <div id="daily-wellness-section" className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-[#777985] uppercase tracking-wider">
                    Daily Wellness Tracker
                  </span>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    {maternalPatient?.isEnrolled ? 'Active' : 'Unenrolled'}
                  </span>
                </div>
                <h4 className="font-playfair text-lg font-bold text-[#243B5A]">
                  {maternalPatient?.trimester || 'Maternal Health Baseline'}
                </h4>
                {maternalPatient?.dietPlan ? (
                  <div className="space-y-3 mt-4">
                    <div className="p-2.5 rounded-xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 flex items-center justify-between text-xs">
                      <span className="text-[#243B5A] font-semibold flex items-center gap-1.5">
                        <Utensils className="w-3.5 h-3.5 text-[#A84F70]" /> Hydration Logged
                      </span>
                      <span className="font-bold text-[#A84F70]">{maternalPatient.dietPlan.hydrationLogged || 0} / 8 Glasses</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#E8F0F8]/40 border border-[#7696B8]/30 flex items-center justify-between text-xs">
                      <span className="text-[#243B5A] font-semibold flex items-center gap-1.5">
                        <Pill className="w-3.5 h-3.5 text-[#243B5A]" /> Prescribed Regimen
                      </span>
                      <span className="font-bold text-emerald-700">
                        {maternalPatient.medicationSchedule?.length || 0} Active Prescriptions
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between text-xs">
                      <span className="text-[#243B5A] font-semibold flex items-center gap-1.5">
                        <Smile className="w-3.5 h-3.5 text-[#D58AA0]" /> Gestational Week
                      </span>
                      <span className="font-bold text-[#243B5A]">
                        {maternalPatient.gestationalWeeks ? `Week ${maternalPatient.gestationalWeeks}` : 'Not Specified'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985] space-y-2 mt-4">
                    <Pill className="w-6 h-6 text-[#7696B8] mx-auto opacity-60" />
                    <p className="font-bold text-[#243B5A]">No vitals or nutrition schedule recorded yet</p>
                    <p>Enroll in the Maternal Healthcare Portal to track hydration, vitamins, and clinical schedules.</p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#E9E4E5] mt-4 flex items-center justify-between text-xs">
                <span className="text-[#777985]">Emergency Obstetric Line:</span>
                <a href="tel:108" className="font-bold text-[#A84F70] hover:underline flex items-center gap-1">
                  <PhoneCall className="w-3 h-3" /> 108 / National Emergency
                </a>
              </div>
            </div>
          </div>

          {/* Section C & D: Financial Planning & Government Maternity Schemes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Financial Budgeting for Childbirth */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                    <PiggyBank className="w-4 h-4 text-emerald-600" />
                    Delivery & Hospital Expense Budget
                  </h3>
                  <p className="text-xs text-[#777985]">Personalized cost planning for hospitalization & nursery</p>
                </div>
                <button
                  onClick={() => onNavigate('finance')}
                  className="text-xs font-bold text-[#243B5A] hover:text-[#A84F70] flex items-center gap-1"
                >
                  Calculator <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {budgetPlan ? (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-[#243B5A]">Healthcare & Childcare Allocation</div>
                      <div className="text-[11px] text-[#777985]">Monthly allocation for pediatric and maternal wellness</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-extrabold text-[#243B5A]">
                        ₹{((budgetPlan.healthcareExpense || 0) + (budgetPlan.childcareExpense || 0)).toLocaleString()}
                      </div>
                      <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                        Active Budget
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-[#243B5A]">Monthly Comeback & Emergency Reserve</div>
                      <div className="text-[11px] text-[#777985]">Target savings buffer for postpartum transition</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-extrabold text-[#243B5A]">
                        ₹{(budgetPlan.targetSavings || 0).toLocaleString()}
                      </div>
                      <span className="text-[10px] text-[#7696B8] font-bold bg-[#E8F0F8] px-2 py-0.5 rounded">
                        Target Reserve
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-5 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985] space-y-2">
                  <PiggyBank className="w-6 h-6 text-emerald-600 mx-auto opacity-60" />
                  <p className="font-bold text-[#243B5A]">No delivery or comeback budget set yet</p>
                  <p>Create your custom financial plan to project hospital costs and emergency reserves.</p>
                  <button
                    onClick={() => onNavigate('finance')}
                    className="mt-1 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs hover:bg-emerald-100 transition-colors"
                  >
                    Open Financial Planner
                  </button>
                </div>
              )}
            </div>

            {/* Government Schemes */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-[#D58AA0]" />
                    Applicable Maternity Government Schemes
                  </h3>
                  <p className="text-xs text-[#777985]">Direct cash transfer & healthcare welfare</p>
                </div>
                <button
                  onClick={() => onNavigate('schemes')}
                  className="text-xs font-bold text-[#243B5A] hover:text-[#A84F70] flex items-center gap-1"
                >
                  View All <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-[#F8E8ED]/20 border border-[#D58AA0]/30 flex items-start justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#243B5A]">Pradhan Mantri Matru Vandana Yojana (PMMVY)</div>
                    <p className="text-[11px] text-[#777985] mt-0.5">
                      Direct cash transfer of ₹5,000 in DBT installments upon registration & institutional checkups.
                    </p>
                    <span className="mt-1 inline-block text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                      ✓ Eligible • Official Portal Verified
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/30 border border-[#7696B8]/30 flex items-start justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#243B5A]">Maternity Benefit Act 2017 Rights</div>
                    <p className="text-[11px] text-[#777985] mt-0.5">
                      Statutory entitlement to 26 weeks paid leave, complete protection against dismissal, and mandatory creche access.
                    </p>
                    <span className="mt-1 inline-block text-[10px] text-[#243B5A] font-bold bg-white px-2 py-0.5 rounded border border-[#E9E4E5]">
                      Statutory Workplace Protection
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section G: Optional Career Resources (If user wants to work) */}
          <div className="p-5 rounded-3xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#7696B8]" />
                <span>Optional Career Resources During Pregnancy</span>
              </h4>
              <p className="text-[11px] text-[#777985] mt-0.5">
                No job search pressure: browse remote and flexible work options only if you wish to maintain career continuity.
              </p>
            </div>
            <button
              onClick={() => onNavigate('jobs')}
              className="px-4 py-2 rounded-xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] text-[#243B5A] text-xs font-bold transition-all shrink-0"
            >
              Browse Remote Projects (Optional)
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. WOMEN ON MATERNITY LEAVE DASHBOARD                                     */}
      {/* ========================================================================= */}
      {currentSituation === 'MATERNITY_LEAVE' && (
        <div className="space-y-6 animate-fade-in">
          {/* Hero Banner */}
          <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#7696B8] text-white shadow-xl">
            <div className="relative z-10 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
                <HeartHandshake className="w-3.5 h-3.5 text-[#F8E8ED]" />
                <span>Maternity Leave & Recovery Space</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Focus on Bonding & Rest, {profile?.fullName?.split(' ')[0] || 'Friend'}
              </h2>
              <p className="mt-2 text-sm text-[#E8F0F8] leading-relaxed max-w-2xl">
                Week 12 of your 26-week statutory maternity leave completed. 14 weeks remaining to recharge, care for your baby, and plan your transition at your own pace.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => onNavigate('resources')}
                  className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shadow-xs flex items-center gap-1.5"
                >
                  <Baby className="w-3.5 h-3.5 text-[#D58AA0]" />
                  <span>Pediatrician & Vaccinations</span>
                </button>
                <button
                  onClick={() => onNavigate('finance')}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <PiggyBank className="w-3.5 h-3.5 text-[#F8E8ED]" />
                  <span>Leave Pay Tracking</span>
                </button>
                <button
                  onClick={() => onNavigate('schemes')}
                  className="px-4 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/30 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Landmark className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Creche Subsidies</span>
                </button>
              </div>
            </div>
            <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          </div>

          {/* Maternity Leave Timeline & Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#7696B8]" />
                    Maternity Leave Roadmap (26 Weeks Statutory)
                  </h3>
                  <p className="text-xs text-[#777985]">Step-by-step progress from postpartum recovery to return</p>
                </div>
                <span className="text-xs font-bold text-[#243B5A]">46% Complete</span>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/60 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <div>
                      <div className="text-xs font-bold text-[#243B5A]">Weeks 1 - 8: Postnatal Healing & Feeding Routine</div>
                      <div className="text-[10px] text-[#777985]">Completed initial recovery and 6-week maternal health checkup</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                    Done
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/40 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#A84F70]" />
                    <div>
                      <div className="text-xs font-bold text-[#243B5A]">Weeks 9 - 16: Pediatric Immunization & Sleep Routine</div>
                      <div className="text-[10px] text-[#777985]">Current Phase • DTP booster & pediatric visit scheduled</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-[#A84F70] bg-[#F8E8ED] px-2 py-0.5 rounded border border-[#D58AA0]/30">
                    Current
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-[#7696B8]" />
                    <div>
                      <div className="text-xs font-bold text-[#243B5A]">Weeks 17 - 22: Childcare & Vetted Creche Shortlisting</div>
                      <div className="text-[10px] text-[#777985]">Tour corporate creches near workplace or home</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-[#777985] bg-white px-2 py-0.5 rounded border border-[#E9E4E5]">
                    Upcoming
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Compass className="w-4 h-4 text-[#243B5A]" />
                    <div>
                      <div className="text-xs font-bold text-[#243B5A]">Weeks 23 - 26: HR Alignment & Gradual Reintegration</div>
                      <div className="text-[10px] text-[#777985]">Agree on flexible hours or hybrid return with employer</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-[#777985] bg-white px-2 py-0.5 rounded border border-[#E9E4E5]">
                    Upcoming
                  </span>
                </div>
              </div>
            </div>

            {/* Childcare & Vetted Creche Facilities */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-[#777985] uppercase tracking-wider">
                    Vetted Childcare Directory
                  </span>
                  <span className="text-xs font-bold text-[#A84F70] bg-[#F8E8ED] px-2 py-0.5 rounded-full">
                    Maternity Act Verified
                  </span>
                </div>
                <h4 className="font-playfair text-lg font-bold text-[#243B5A]">Corporate & Local Daycares</h4>
                <p className="text-xs text-[#777985] mt-1">
                  All listed centers feature live CCTV parent access, pediatric nurses, and government accreditation.
                </p>

                <div className="space-y-3 mt-4">
                  {childcareResources.length > 0 ? (
                    childcareResources.slice(0, 2).map((res) => (
                      <div key={res.id} className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#243B5A]">{res.title}</span>
                          <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                            {res.location || 'Accredited'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#777985] mt-0.5">{res.description}</div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985] text-center">
                      No registered childcare facilities listed yet. Explore verified childcare programs in Community Resources.
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-[#E9E4E5] mt-4 flex items-center justify-between text-xs">
                <span className="text-[#777985]">Need childcare assistance?</span>
                <button onClick={() => onNavigate('resources')} className="font-bold text-[#243B5A] hover:underline flex items-center gap-1">
                  View Creche List <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. RETURNING AFTER A CAREER BREAK DASHBOARD                               */}
      {/* ========================================================================= */}
      {currentSituation === 'CAREER_BREAK_RETURN' && (
        <div className="space-y-6 animate-fade-in">
          {/* Hero Banner */}
          <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
            <div className="relative z-10 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
                <Sparkles className="w-3.5 h-3.5 text-[#F8E8ED]" />
                <span>Comeback Journey • Career Relaunch Track</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Relaunching Meaningful Tech Careers
              </h2>
              <p className="mt-2 text-sm text-[#E8F0F8] leading-relaxed max-w-2xl">
                Targeting <strong>{profile?.targetRole || 'Full Stack Developer'}</strong> roles. Your Career Gap Passport™ and transferable skills are actively working for you.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => onNavigate('passport')}
                  className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shadow-xs flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5 text-[#D58AA0]" />
                  <span>Career Gap Passport™</span>
                </button>
                <button
                  onClick={() => onNavigate('jobs')}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Briefcase className="w-3.5 h-3.5 text-[#F8E8ED]" />
                  <span>Browse Returnships ({recommendedJobs.length})</span>
                </button>
                <button
                  onClick={() => onNavigate('ai')}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F8E8ED]" />
                  <span>AI Comeback Coach</span>
                </button>
              </div>
            </div>
            <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          </div>

          {/* Pre-break baseline card */}
          <div className="p-5 sm:p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
            <div className="flex-1 w-full">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40">
                  Pre-Break Foundation
                </span>
                <span className="text-xs font-semibold text-[#777985]">
                  Calibrated for returnships & salary negotiation without penalties
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-3">
                <div className="p-3 rounded-2xl bg-[#F8E8ED]/25 border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-[#243B5A]" />
                    <span>Previous Company</span>
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#243B5A] mt-1 line-clamp-1">
                    {profile?.previousCompany ? (
                      profile.previousCompany
                    ) : (
                      <span className="text-[#777985] font-normal italic">Not specified</span>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#E8F0F8]/30 border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] flex items-center gap-1">
                    <Coins className="w-3 h-3 text-emerald-600" />
                    <span>Previous CTC</span>
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#243B5A] mt-1">
                    {profile?.previousCTC ? (
                      <span className="text-emerald-700">{profile.previousCTC}</span>
                    ) : (
                      <span className="text-[#777985] font-normal italic">Private / Not set</span>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#E8F0F8]/30 border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#7696B8]" />
                    <span>Pre-Break Tenure</span>
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#243B5A] mt-1">
                    {profile?.yearsExperience != null ? (
                      `${profile.yearsExperience} Years`
                    ) : (
                      <span className="text-[#777985] font-normal italic">Not specified</span>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#F8E8ED]/25 border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#D58AA0]" />
                    <span>Core Skills</span>
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#243B5A] mt-1 line-clamp-1" title={profile?.skills || undefined}>
                    {profile?.skills ? (
                      profile.skills
                    ) : (
                      <span className="text-[#777985] font-normal italic">Add your skills</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {onOpenOnboarding && (
              <button
                onClick={onOpenOnboarding}
                className="shrink-0 px-4 py-2.5 rounded-xl border border-[#E9E4E5] hover:border-[#D58AA0] bg-white hover:bg-[#F8E8ED]/40 text-[#243B5A] text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 self-start lg:self-center"
              >
                <span>Edit Baseline</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Scheduled Interviews & Returnships */}
          {scheduledInterviews.length > 0 && (
            <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#7696B8] text-white shadow-lg border border-[#7696B8]/30">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0 border border-white/20">
                    <Video className="w-6 h-6 text-[#F8E8ED]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/40">
                        Interview Confirmed
                      </span>
                      <span className="text-xs text-white/80">{scheduledInterviews[0].interviewDate || 'Upcoming Session'}</span>
                    </div>
                    <h3 className="font-playfair text-lg font-bold text-white mt-1">
                      {scheduledInterviews[0].job.title} — {scheduledInterviews[0].job.companyName}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0">
                  {scheduledInterviews[0].interviewLink && (
                    <a
                      href={scheduledInterviews[0].interviewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Join Call</span>
                    </a>
                  )}
                  <button
                    onClick={() => onNavigate('passport')}
                    className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs"
                  >
                    View Passport
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Grid: Jobs & Pipeline */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Featured Returnships */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-[#7696B8]" />
                  Featured Returnships
                </h3>
                <button onClick={() => onNavigate('jobs')} className="text-xs font-bold text-[#243B5A] hover:text-[#A84F70] flex items-center gap-1">
                  View All ({recommendedJobs.length}) <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3">
                {recommendedJobs.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985]">
                    No returnships match your current filter yet. New opportunities are posted weekly.
                  </div>
                ) : (
                  recommendedJobs.map((job) => (
                    <div
                      key={job.id}
                      onClick={() => onNavigate('jobs')}
                      className="p-4 rounded-2xl border border-[#E9E4E5] hover:border-[#D58AA0] hover:bg-[#F8E8ED]/30 transition-all cursor-pointer group"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-[#243B5A] group-hover:text-[#A84F70] transition-colors">
                            {job.title}
                          </h4>
                          <p className="text-xs font-medium text-[#777985]">{job.companyName} • {job.location}</p>
                        </div>
                        <span className="text-[10px] bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40 font-bold px-2 py-0.5 rounded-full">
                          Returnship
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Application Pipeline */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Application Pipeline
                </h3>
                <span className="text-xs font-bold text-[#777985]">{displayApplications.length} Active</span>
              </div>

              <div className="space-y-3">
                {displayApplications.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985]">
                    No applications submitted yet. Explore jobs to start your comeback pipeline!
                  </div>
                ) : (
                  displayApplications.map((app) => (
                    <div key={app.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-[#243B5A]">{app.job.title}</h4>
                        <p className="text-xs text-[#777985]">{app.job.companyName}</p>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {app.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. RETURNING AFTER MATERNITY LEAVE DASHBOARD                              */}
      {/* ========================================================================= */}
      {currentSituation === 'MATERNITY_RETURN' && (
        <div className="space-y-6 animate-fade-in">
          {/* Hero Banner */}
          <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#7696B8] text-white shadow-xl">
            <div className="relative z-10 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
                <Sparkles className="w-3.5 h-3.5 text-[#F8E8ED]" />
                <span>Motherhood + Career Comeback: Dual Restart Track</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Relaunching With Confidence & Childcare Peace of Mind
              </h2>
              <p className="mt-2 text-sm text-[#E8F0F8] leading-relaxed max-w-2xl">
                Balancing professional growth with family care. We connect you with verified returnships offering flexible work arrangements and vetted creche subsidies.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => onNavigate('passport')}
                  className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shadow-xs flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5 text-[#D58AA0]" />
                  <span>Update Career Passport</span>
                </button>
                <button
                  onClick={() => onNavigate('jobs')}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Sun className="w-3.5 h-3.5 text-[#F8E8ED]" />
                  <span>Flexible & Hybrid Roles</span>
                </button>
                <button
                  onClick={() => onNavigate('resources')}
                  className="px-4 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/30 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Baby className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Childcare & Creche Support</span>
                </button>
              </div>
            </div>
            <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          </div>

          {/* Dual Focus Tracker: Career Progress + Childcare Readiness */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
              <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2 mb-3">
                <Briefcase className="w-4 h-4 text-[#7696B8]" />
                Career Restart Milestones
              </h3>
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#243B5A]">Career Gap Passport™ Verification</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${profile?.readinessScore ? 'text-emerald-700 bg-emerald-50' : 'text-[#777985] bg-slate-100'}`}>
                    {readinessScore}% Score
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#243B5A]">Active Returnship Applications</span>
                  <span className="text-[10px] font-bold text-[#243B5A] bg-[#E8F0F8] px-2 py-0.5 rounded">
                    {applications.length} Active
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#243B5A]">Upcoming Returnship Interviews</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${scheduledInterviews.length > 0 ? 'text-[#A84F70] bg-[#F8E8ED]' : 'text-[#777985] bg-slate-100'}`}>
                    {scheduledInterviews.length > 0 ? `${scheduledInterviews.length} Scheduled` : 'None Scheduled'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
              <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2 mb-3">
                <Baby className="w-4 h-4 text-[#D58AA0]" />
                Childcare & Creche Coordination
              </h3>
              <div className="space-y-3">
                {childcareResources.length > 0 ? (
                  childcareResources.slice(0, 2).map((c) => (
                    <div key={c.id} className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-[#243B5A]">{c.title}</div>
                        <div className="text-[10px] text-[#777985]">{c.location || 'Local Childcare'} • Maternity Act Compliant</div>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Verified</span>
                    </div>
                  ))
                ) : (
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985] text-center">
                    No childcare facilities enrolled yet. Explore community resources for subsidized daycare options.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. GENERAL CAREER BREAK / CAREGIVER DASHBOARD                             */}
      {/* ========================================================================= */}
      {currentSituation === 'CAREGIVER_BREAK' && (
        <div className="space-y-6 animate-fade-in">
          {/* Hero Banner */}
          <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#7696B8] text-white shadow-xl">
            <div className="relative z-10 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
                <Compass className="w-3.5 h-3.5 text-[#F8E8ED]" />
                <span>Caregiving As Transferable Leadership</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Your Caregiving Tenure Built Real Executive Skills
              </h2>
              <p className="mt-2 text-sm text-[#E8F0F8] leading-relaxed max-w-2xl">
                Crisis management, empathy, high-stakes multitasking, and complex logistics are transferable superpowers. Our returnship partners value your real-world leadership.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => onNavigate('passport')}
                  className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shadow-xs flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5 text-[#D58AA0]" />
                  <span>Translate Transferable Skills</span>
                </button>
                <button
                  onClick={() => onNavigate('jobs')}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Briefcase className="w-3.5 h-3.5 text-[#F8E8ED]" />
                  <span>Caregiver-Friendly Returnships</span>
                </button>
                <button
                  onClick={() => onNavigate('community')}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5 text-[#F8E8ED]" />
                  <span>Caregiver Mentorship Circle</span>
                </button>
              </div>
            </div>
            <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          </div>

          {/* Transferable Caregiving Strengths Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5 mb-1.5">
                <ShieldCheck className="w-4 h-4 text-[#A84F70]" />
                <span>Crisis & Stakeholder Management</span>
              </div>
              <p className="text-[11px] text-[#777985] leading-relaxed">
                Coordinating medical teams, negotiating treatment priorities, and remaining calm under high volatility translates to senior program management.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5 mb-1.5">
                <Coins className="w-4 h-4 text-emerald-600" />
                <span>Financial & Budget Stewardship</span>
              </div>
              <p className="text-[11px] text-[#777985] leading-relaxed">
                Managing long-term healthcare expenses, insurance claims, and household cash flow mirrors enterprise budget administration.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5 mb-1.5">
                <Clock className="w-4 h-4 text-[#7696B8]" />
                <span>Asynchronous Multitasking</span>
              </div>
              <p className="text-[11px] text-[#777985] leading-relaxed">
                Balancing complex schedules, emergency contingencies, and continuous caregiving demonstrates elite time stewardship.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. PROFILE VISIBILITY MODE (SHARED FOR ALL SITUATIONS)                     */}
      {/* ========================================================================= */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#A84F70]" />
              <h3 className="font-playfair text-base font-bold text-[#243B5A]">
                Profile Visibility Mode
              </h3>
            </div>
            <p className="text-xs text-[#777985] mt-0.5">
              Control how verified employers discover your profile. View complete data protection policies in{' '}
              <button
                type="button"
                onClick={() => setSelectedDashboardTab('profile')}
                className="text-[#A84F70] font-bold hover:underline"
              >
                My Profile →
              </button>
            </p>
          </div>
          {visibilitySaved && (
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 self-start sm:self-center animate-fade-in">
              <Check className="w-3.5 h-3.5" /> Preference Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div
            onClick={() => handleUpdateVisibility('PUBLIC')}
            className={`p-4 rounded-2xl border transition-all cursor-pointer ${
              profileVisibility === 'PUBLIC'
                ? 'border-[#243B5A] bg-[#243B5A]/5 ring-1 ring-[#243B5A]'
                : 'border-[#E9E4E5] bg-white hover:bg-[#FFFCFA]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#243B5A]">
                <Eye className="w-4 h-4 text-[#7696B8]" />
                <span>Public to Verified Recruiters</span>
              </div>
              <input
                type="radio"
                name="visibility"
                checked={profileVisibility === 'PUBLIC'}
                onChange={() => handleUpdateVisibility('PUBLIC')}
                className="w-4 h-4 text-[#243B5A] border-[#E9E4E5] focus:ring-[#D58AA0]"
              />
            </div>
            <p className="text-[11px] text-[#777985] leading-relaxed">
              Your verified resume baseline is discoverable by accredited corporate hiring partners seeking returner talent.
            </p>
          </div>

          <div
            onClick={() => handleUpdateVisibility('EMPLOYERS_ONLY')}
            className={`p-4 rounded-2xl border transition-all cursor-pointer ${
              profileVisibility === 'EMPLOYERS_ONLY'
                ? 'border-[#243B5A] bg-[#243B5A]/5 ring-1 ring-[#243B5A]'
                : 'border-[#E9E4E5] bg-white hover:bg-[#FFFCFA]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#243B5A]">
                <Briefcase className="w-4 h-4 text-[#D58AA0]" />
                <span>Direct Applications Only</span>
              </div>
              <input
                type="radio"
                name="visibility"
                checked={profileVisibility === 'EMPLOYERS_ONLY'}
                onChange={() => handleUpdateVisibility('EMPLOYERS_ONLY')}
                className="w-4 h-4 text-[#243B5A] border-[#E9E4E5] focus:ring-[#D58AA0]"
              />
            </div>
            <p className="text-[11px] text-[#777985] leading-relaxed">
              Your profile is visible strictly to employers when you submit a returnship application. Hidden from open searches.
            </p>
          </div>

          <div
            onClick={() => handleUpdateVisibility('PRIVATE')}
            className={`p-4 rounded-2xl border transition-all cursor-pointer ${
              profileVisibility === 'PRIVATE'
                ? 'border-[#243B5A] bg-[#243B5A]/5 ring-1 ring-[#243B5A]'
                : 'border-[#E9E4E5] bg-white hover:bg-[#FFFCFA]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#243B5A]">
                <Lock className="w-4 h-4 text-[#A84F70]" />
                <span>Private / Incognito</span>
              </div>
              <input
                type="radio"
                name="visibility"
                checked={profileVisibility === 'PRIVATE'}
                onChange={() => handleUpdateVisibility('PRIVATE')}
                className="w-4 h-4 text-[#243B5A] border-[#E9E4E5] focus:ring-[#D58AA0]"
              />
            </div>
            <p className="text-[11px] text-[#777985] leading-relaxed">
              Complete incognito mode. Only you and your AI Comeback Coach can access your career milestones.
            </p>
          </div>
        </div>
      </div>
      </>
      )}
      </>
      )}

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
