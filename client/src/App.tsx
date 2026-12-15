import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { Footer } from './components/layout/Footer';
import { AuthModal } from './components/auth/AuthModal';
import { ShieldCheck, Building2 } from 'lucide-react';

import { LandingPage } from './pages/LandingPage';
// Lazy-loaded pages for optimized bundle splitting & route performance
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const CareerGapPassportPage = lazy(() => import('./pages/CareerGapPassportPage').then((m) => ({ default: m.CareerGapPassportPage })));
const AIAssistantPage = lazy(() => import('./pages/AIAssistantPage').then((m) => ({ default: m.AIAssistantPage })));
const JobsPage = lazy(() => import('./pages/JobsPage').then((m) => ({ default: m.JobsPage })));
const LearningPage = lazy(() => import('./pages/LearningPage').then((m) => ({ default: m.LearningPage })));
const ResourcesPage = lazy(() => import('./pages/ResourcesPage').then((m) => ({ default: m.ResourcesPage })));
const FinancePage = lazy(() => import('./pages/FinancePage').then((m) => ({ default: m.FinancePage })));
const CommunityPage = lazy(() => import('./pages/CommunityPage').then((m) => ({ default: m.CommunityPage })));
const EmployerPage = lazy(() => import('./pages/EmployerPage').then((m) => ({ default: m.EmployerPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })));
const GovernmentSchemesPage = lazy(() => import('./pages/GovernmentSchemesPage').then((m) => ({ default: m.GovernmentSchemesPage })));
const PregnancyDashboardPage = lazy(() => import('./pages/PregnancyDashboardPage').then((m) => ({ default: m.PregnancyDashboardPage })));
const MaternityLeaveDashboardPage = lazy(() => import('./pages/MaternityLeaveDashboardPage').then((m) => ({ default: m.MaternityLeaveDashboardPage })));
const PregnancyJourneyTrackerPage = lazy(() => import('./pages/PregnancyJourneyTrackerPage').then((m) => ({ default: m.PregnancyJourneyTrackerPage })));
const PregnancyHealthcareVisitsPage = lazy(() => import('./pages/PregnancyHealthcareVisitsPage').then((m) => ({ default: m.PregnancyHealthcareVisitsPage })));
const AppointmentsPage = lazy(() => import('./pages/AppointmentsPage').then((m) => ({ default: m.AppointmentsPage })));
const PregnancyWellnessPage = lazy(() => import('./pages/PregnancyWellnessPage').then((m) => ({ default: m.PregnancyWellnessPage })));
const PregnancyFinancialPlanningPage = lazy(() => import('./pages/PregnancyFinancialPlanningPage').then((m) => ({ default: m.PregnancyFinancialPlanningPage })));
const MaternityFinancialPlanningPage = lazy(() => import('./pages/MaternityFinancialPlanningPage').then((m) => ({ default: m.MaternityFinancialPlanningPage })));
const SchemeDetailsPage = lazy(() => import('./pages/SchemeDetailsPage').then((m) => ({ default: m.SchemeDetailsPage })));
const MaternityRightsPage = lazy(() => import('./pages/MaternityRightsPage').then((m) => ({ default: m.MaternityRightsPage })));
const PregnancyMentalHealthPage = lazy(() => import('./pages/PregnancyMentalHealthPage').then((m) => ({ default: m.PregnancyMentalHealthPage })));
const PregnancyHospitalsPage = lazy(() => import('./pages/PregnancyHospitalsPage').then((m) => ({ default: m.PregnancyHospitalsPage })));
const MaternityLeavePlannerPage = lazy(() => import('./pages/MaternityLeavePlannerPage').then((m) => ({ default: m.MaternityLeavePlannerPage })));
const PregnancyChildcarePlanningPage = lazy(() => import('./pages/PregnancyChildcarePlanningPage').then((m) => ({ default: m.PregnancyChildcarePlanningPage })));
const PostpartumPrepPage = lazy(() => import('./pages/PostpartumPrepPage').then((m) => ({ default: m.PostpartumPrepPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));

// Hospital Portal pages
const HospitalDashboardPage = lazy(() => import('./pages/hospital/HospitalDashboardPage').then((m) => ({ default: m.HospitalDashboardPage })));
const HospitalPatientsPage = lazy(() => import('./pages/hospital/HospitalPatientsPage').then((m) => ({ default: m.HospitalPatientsPage })));
const HospitalAppointmentsPage = lazy(() => import('./pages/hospital/HospitalAppointmentsPage').then((m) => ({ default: m.HospitalAppointmentsPage })));
const HospitalStaffPage = lazy(() => import('./pages/hospital/HospitalStaffPage').then((m) => ({ default: m.HospitalStaffPage })));
const HospitalMedicationsPage = lazy(() => import('./pages/hospital/HospitalMedicationsPage').then((m) => ({ default: m.HospitalMedicationsPage })));
const HospitalDietPlansPage = lazy(() => import('./pages/hospital/HospitalDietPlansPage').then((m) => ({ default: m.HospitalDietPlansPage })));
const HospitalCommunicationPage = lazy(() => import('./pages/hospital/HospitalCommunicationPage').then((m) => ({ default: m.HospitalCommunicationPage })));
const HospitalMedicalRecordsPage = lazy(() => import('./pages/hospital/HospitalMedicalRecordsPage').then((m) => ({ default: m.HospitalMedicalRecordsPage })));
const HospitalServicesPage = lazy(() => import('./pages/hospital/HospitalServicesPage').then((m) => ({ default: m.HospitalServicesPage })));
const HospitalNotificationsPage = lazy(() => import('./pages/hospital/HospitalNotificationsPage').then((m) => ({ default: m.HospitalNotificationsPage })));
const HospitalAnalyticsPage = lazy(() => import('./pages/hospital/HospitalAnalyticsPage').then((m) => ({ default: m.HospitalAnalyticsPage })));
const HospitalSettingsPage = lazy(() => import('./pages/hospital/HospitalSettingsPage').then((m) => ({ default: m.HospitalSettingsPage })));
const HospitalLoginPage = lazy(() => import('./pages/hospital/HospitalLoginPage').then((m) => ({ default: m.HospitalLoginPage })));
import { HospitalForceChangePasswordModal } from './components/auth/HospitalForceChangePasswordModal';
import { isHospitalRole } from './types';
import { InitialExperienceOnboardingModal } from './components/auth/InitialExperienceOnboardingModal';
import { SettingsModal } from './components/layout/SettingsModal';
import { ManageSupportNeedsModal } from './components/dashboard/ManageSupportNeedsModal';
import { UserRole } from './types';
import {
  getTabFromLocation,
  getSchemeIdFromLocation,
  navigateTo,
  getDefaultTabForRole,
} from './services/router';

const PageLoadingFallback: React.FC = () => (
  <div className="flex items-center justify-center min-h-[50vh] py-12">
    <div className="text-center space-y-3">
      <div className="w-10 h-10 border-3 border-[#A84F70]/20 border-t-[#A84F70] rounded-full animate-spin mx-auto" />
      <p className="text-xs font-semibold text-[#525666]">Loading section...</p>
    </div>
  </div>
);

const MainApp: React.FC = () => {
  const { user, logout, dashboardConfig, refreshDashboard } = useAuth();
  const [activeTab, setActiveTab] = useState<string>(() => {
    const fromUrl = getTabFromLocation();
    if (fromUrl !== 'landing') return fromUrl;
    return user ? getDefaultTabForRole(user.role) : 'landing';
  });
  const [selectedSchemeId, setSelectedSchemeId] = useState<string | null>(() => {
    return getSchemeIdFromLocation();
  });

  const [authModalState, setAuthModalState] = useState<{
    isOpen: boolean;
    mode: 'login' | 'register';
    role: UserRole;
  }>({
    isOpen: false,
    mode: 'login',
    role: 'RETURNER',
  });
  const [isOnboardingModalOpen, setIsOnboardingModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isManageNeedsOpen, setIsManageNeedsOpen] = useState(false);

  const scrollPositionsRef = useRef<Record<string, number>>({});
  const isPopNavigationRef = useRef<boolean>(false);

  // Synchronize browser URL history with activeTab & global scroll restoration
  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    const handleBeforeNavigate = (e: any) => {
      if (e?.detail?.fromPath) {
        scrollPositionsRef.current[e.detail.fromPath] = typeof e.detail.scrollY === 'number' ? e.detail.scrollY : (window.scrollY || 0);
      }
      isPopNavigationRef.current = false;
    };

    const handlePopState = () => {
      isPopNavigationRef.current = true;
      const tab = getTabFromLocation();
      setActiveTab(tab);
      setSelectedSchemeId(getSchemeIdFromLocation());
    };

    const handleCustomNavigate = (e: any) => {
      isPopNavigationRef.current = false;
      if (e.detail?.tab) {
        setActiveTab(e.detail.tab);
        if (e.detail?.schemeId) {
          setSelectedSchemeId(e.detail.schemeId);
        } else if (e.detail.tab !== 'scheme-details') {
          setSelectedSchemeId(null);
        }
      }
    };

    const handleOpenManageNeedsEvent = () => {
      setIsManageNeedsOpen(true);
    };

    const handleRecruiterRejectedEvent = () => {
      navigateTo('landing');
      setActiveTab('landing');
      setAuthModalState({
        isOpen: true,
        mode: 'login',
        role: 'EMPLOYER',
      });
    };

    window.addEventListener('careerbridge:before-navigate', handleBeforeNavigate as EventListener);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('careerbridge:navigate', handleCustomNavigate as EventListener);
    window.addEventListener('careerbridge:open-manage-needs', handleOpenManageNeedsEvent);
    window.addEventListener('careerbridge:recruiter-rejected', handleRecruiterRejectedEvent);

    return () => {
      window.removeEventListener('careerbridge:before-navigate', handleBeforeNavigate as EventListener);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('careerbridge:navigate', handleCustomNavigate as EventListener);
      window.removeEventListener('careerbridge:open-manage-needs', handleOpenManageNeedsEvent);
      window.removeEventListener('careerbridge:recruiter-rejected', handleRecruiterRejectedEvent);
    };
  }, []);

  // Open destination pages at the top on normal navigation/login/signup; restore recorded scroll position on browser back/forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rafId = window.requestAnimationFrame(() => {
      if (isPopNavigationRef.current) {
        isPopNavigationRef.current = false;
        const savedY = scrollPositionsRef.current[window.location.pathname] ?? 0;
        window.scrollTo({ top: savedY, left: 0, behavior: 'auto' });
        return;
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      const mainEl = document.querySelector('main');
      if (mainEl && typeof (mainEl as HTMLElement).scrollTop === 'number') {
        (mainEl as HTMLElement).scrollTop = 0;
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeTab, selectedSchemeId, user?.id]);

  const handleNavigate = (tab: string) => {
    navigateTo(tab);
    setActiveTab(tab);
  };

  // Route & Auth Guard: If user is not authenticated and requests any internal page, redirect to landing & prompt login
  useEffect(() => {
    if (!user) {
      if (activeTab === 'admin' || activeTab === 'admin-login' || activeTab.startsWith('admin')) {
        if (activeTab !== 'admin-login') {
          handleNavigate('admin-login');
        }
      } else if (activeTab === 'hospital' || activeTab === 'hospital-login' || activeTab.startsWith('hospital')) {
        if (activeTab !== 'hospital-login') {
          handleNavigate('hospital-login');
        }
      } else if (activeTab !== 'landing') {
        handleNavigate('landing');
        handleOpenAuth('login', 'RETURNER');
      }
    } else {
      if (activeTab === 'landing') {
        const homeTab = getDefaultTabForRole(user.role);
        handleNavigate(homeTab);
      }
    }
  }, [user]);

  const handleOpenAuth = (mode: 'login' | 'register' = 'login', role: UserRole = 'RETURNER') => {
    setAuthModalState({ isOpen: true, mode, role });
  };

  // Initial sign-in check for onboarding profile setup (strictly for women/general users)
  useEffect(() => {
    if (user && (user.role === 'RETURNER' || (user.role as string) === 'USER')) {
      if (authModalState.isOpen) {
        setIsOnboardingModalOpen(false);
        return;
      }
      if (dashboardConfig !== null && !dashboardConfig.isOnboardingCompleted) {
        setIsOnboardingModalOpen(true);
      } else if (dashboardConfig?.isOnboardingCompleted) {
        setIsOnboardingModalOpen(false);
      }
    } else {
      setIsOnboardingModalOpen(false);
    }
  }, [user, dashboardConfig, authModalState.isOpen]);

  const renderViewContent = () => {
    // Public unauthenticated guard: render LandingPage, AdminLoginPage or HospitalLoginPage
    if (!user) {
      if (activeTab === 'admin' || activeTab === 'admin-login' || activeTab.startsWith('admin')) {
        return (
          <AdminLoginPage
            onLoginSuccess={() => handleNavigate('admin')}
            onBackToHome={() => handleNavigate('landing')}
          />
        );
      }
      if (activeTab === 'hospital' || activeTab === 'hospital-login' || activeTab.startsWith('hospital')) {
        return (
          <HospitalLoginPage
            onLoginSuccess={() => handleNavigate('hospital')}
            onBackToHome={() => handleNavigate('landing')}
          />
        );
      }
      return (
        <LandingPage
          onGetStarted={() => handleOpenAuth('register', 'RETURNER')}
          onExploreFeature={(tab) => {
            handleOpenAuth('login', 'RETURNER');
          }}
        />
      );
    }

    // Mandatory first-login password change guard for Hospital Admin
    if (user?.role === 'HOSPITAL_ADMIN' && user?.mustChangePassword) {
      return (
        <HospitalForceChangePasswordModal
          onSuccess={() => {
            handleNavigate('hospital');
          }}
        />
      );
    }

    // Route Protection & Admin Tab Handlers
    if (activeTab.startsWith('admin') || activeTab === 'admin-login') {
      if (user?.role !== 'ADMIN') {
        return (
          <div className="p-8 sm:p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs my-6 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mx-auto mb-4 border border-[#D58AA0]/30">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h3 className="font-playfair text-2xl font-bold text-[#243B5A]">Access Restricted</h3>
            <p className="text-sm text-[#525666] mt-2 leading-relaxed">
              You are signed in with a {user.role.toLowerCase()} account. Administrator privileges are required to view and manage platform resources in the Admin Console.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => {
                  logout();
                  handleNavigate('admin-login');
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                Sign In as Administrator
              </button>
              <button
                onClick={() => handleNavigate(user ? (user.role === 'EMPLOYER' ? 'employer' : 'dashboard') : 'landing')}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-[#E9E4E5] text-[#243B5A] text-xs font-bold hover:bg-[#FFFCFA] transition-colors"
              >
                Return to Accessible Area
              </button>
            </div>
          </div>
        );
      }
      return <AdminPage initialSection={activeTab === 'admin-login' ? 'admin' : activeTab} onNavigate={handleNavigate} />;
    }

    // Route Protection & Employer Tab Handlers
    if (activeTab.startsWith('employer')) {
      if (user?.role !== 'EMPLOYER' && user?.role !== 'ADMIN') {
        return (
          <div className="p-8 sm:p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs my-6 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center mx-auto mb-4 border border-[#7696B8]/30">
              <Building2 className="w-8 h-8" />
            </div>
            <h3 className="font-playfair text-2xl font-bold text-[#243B5A]">Recruiter Portal Restricted</h3>
            <p className="text-sm text-[#525666] mt-2 leading-relaxed">
              You must be registered as an Employer / Recruiter to view talent pools and manage hiring pipelines.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => handleNavigate(user ? (user.role === 'ADMIN' ? 'admin' : 'dashboard') : 'landing')}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                Return to Accessible Area
              </button>
            </div>
          </div>
        );
      }
      return <EmployerPage initialSection={activeTab} onNavigate={handleNavigate} />;
    }

    if (activeTab.startsWith('hospital')) {
      if (!isHospitalRole(user?.role) && user?.role !== 'ADMIN') {
        return (
          <div className="p-8 sm:p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs my-6 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center mx-auto mb-4 border border-[#7696B8]/30">
              <Building2 className="w-8 h-8" />
            </div>
            <h3 className="font-playfair text-2xl font-bold text-[#243B5A]">Hospital Portal Restricted</h3>
            <p className="text-sm text-[#525666] mt-2 leading-relaxed">
              You must be signed in as verified hospital staff to access clinical records, appointments, and maternity care workflows.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => {
                  logout();
                  handleNavigate('hospital-login');
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3944] transition-colors"
              >
                Sign In with Hospital Account
              </button>
              <button
                onClick={() => handleNavigate(user ? getDefaultTabForRole(user.role) : 'landing')}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-[#E9E4E5] text-[#243B5A] text-xs font-bold hover:bg-[#FAF9F9] transition-colors"
              >
                Return to Accessible Area
              </button>
            </div>
          </div>
        );
      }

      switch (activeTab) {
        case 'hospital-login':
        case 'hospital':
          return <HospitalDashboardPage onNavigate={handleNavigate} />;
        case 'hospital-profile':
          return <HospitalSettingsPage initialTab="profile" />;
        case 'hospital-patients':
          return <HospitalPatientsPage />;
        case 'hospital-appointments':
          return <HospitalAppointmentsPage />;
        case 'hospital-staff':
          return <HospitalStaffPage />;
        case 'hospital-medications':
          return <HospitalMedicationsPage />;
        case 'hospital-diet-plans':
          return <HospitalDietPlansPage />;
        case 'hospital-communication':
          return <HospitalCommunicationPage />;
        case 'hospital-records':
          return <HospitalMedicalRecordsPage />;
        case 'hospital-services':
          return <HospitalServicesPage />;
        case 'hospital-notifications':
          return <HospitalNotificationsPage onNavigate={handleNavigate} />;
        case 'hospital-analytics':
          return <HospitalAnalyticsPage />;
        case 'hospital-settings':
          return <HospitalSettingsPage />;
        default:
          return <HospitalDashboardPage onNavigate={handleNavigate} />;
      }
    }

    switch (activeTab) {
      case 'landing':
        return (
          <LandingPage
            onGetStarted={() => {
              if (user) {
                handleNavigate(getDefaultTabForRole(user.role));
              } else {
                handleOpenAuth('register', 'RETURNER');
              }
            }}
            onExploreFeature={(tab) => {
              if (user) handleNavigate(tab);
              else handleOpenAuth('login', 'RETURNER');
            }}
          />
        );
      case 'dashboard':
        if (user?.role === 'ADMIN') {
          return <AdminPage initialSection="admin" onNavigate={handleNavigate} />;
        }
        if (user?.role === 'EMPLOYER') {
          return <EmployerPage initialSection="employer" onNavigate={handleNavigate} />;
        }
        if (isHospitalRole(user?.role)) {
          return <HospitalDashboardPage onNavigate={handleNavigate} />;
        }
        return (
          <DashboardPage
            activeSection="overview"
            onNavigate={handleNavigate}
            onOpenOnboarding={() => setIsOnboardingModalOpen(true)}
          />
        );
      case 'pregnancy-dashboard':
        return <PregnancyDashboardPage onNavigate={handleNavigate} />;
      case 'maternity-dashboard':
        return <MaternityLeaveDashboardPage onNavigate={handleNavigate} />;
      case 'profile':
        if (user?.role === 'ADMIN') {
          return <AdminPage initialSection="admin-profile" onNavigate={handleNavigate} />;
        }
        if (user?.role === 'EMPLOYER') {
          return <EmployerPage initialSection="employer-settings" onNavigate={handleNavigate} />;
        }
        if (isHospitalRole(user?.role)) {
          return <HospitalSettingsPage initialTab="profile" />;
        }
        return <ProfilePage onNavigate={handleNavigate} />;
      case 'tickets':
        if (user?.role === 'ADMIN') {
          return <AdminPage initialSection="admin-tickets" onNavigate={handleNavigate} />;
        }
        if (user?.role === 'EMPLOYER') {
          return <EmployerPage initialSection="employer-messages" onNavigate={handleNavigate} />;
        }
        return (
          <DashboardPage
            activeSection="tickets"
            onNavigate={handleNavigate}
            onOpenOnboarding={() => setIsOnboardingModalOpen(true)}
          />
        );
      case 'pregnancy-tracker':
        return <PregnancyJourneyTrackerPage onNavigate={handleNavigate} />;
      case 'pregnancy-wellness':
        return <PregnancyWellnessPage onNavigate={handleNavigate} />;
      case 'pregnancy-rights':
        return <MaternityRightsPage onNavigate={handleNavigate} />;
      case 'pregnancy-mental-health':
        return <PregnancyMentalHealthPage onNavigate={handleNavigate} />;
      case 'pregnancy-hospitals':
        return <PregnancyHospitalsPage onNavigate={handleNavigate} />;
      case 'pregnancy-leave-planner':
        return <MaternityLeavePlannerPage onNavigate={handleNavigate} />;
      case 'pregnancy-childcare-planning':
        return <PregnancyChildcarePlanningPage onNavigate={handleNavigate} />;
      case 'pregnancy-postpartum-prep':
        return <PostpartumPrepPage onNavigate={handleNavigate} />;
      case 'placed-refer-candidate':
      case 'placed-my-referrals':
      case 'maternity-leave-planner':
      case 'maternity-postpartum':
      case 'maternity-return-planner':
        return (
          <DashboardPage
            activeSection={activeTab}
            onNavigate={handleNavigate}
            onOpenOnboarding={() => setIsOnboardingModalOpen(true)}
          />
        );
      case 'passport':
        if (user?.role === 'ADMIN') {
          return <AdminPage initialSection="admin-profile" onNavigate={handleNavigate} />;
        }
        if (user?.role === 'EMPLOYER') {
          return <EmployerPage initialSection="employer-passport" onNavigate={handleNavigate} />;
        }
        return <CareerGapPassportPage initialSection="passport" onNavigate={handleNavigate} />;
      case 'resume-builder':
        return <CareerGapPassportPage initialSection="resume" onNavigate={handleNavigate} />;
      case 'ai':
        return <AIAssistantPage initialTab="chat" onNavigateTab={handleNavigate} />;
      case 'skills-assessment':
        return <AIAssistantPage initialTab="gaps" onNavigateTab={handleNavigate} />;
      case 'interview-prep':
        return <AIAssistantPage initialTab="interview" onNavigateTab={handleNavigate} />;
      case 'jobs':
        return <JobsPage initialTab="explore" onNavigateTab={handleNavigate} />;
      case 'returnships':
        return <JobsPage initialTab="returnships" onNavigateTab={handleNavigate} />;
      case 'gap-employers':
        return <JobsPage initialTab="career-friendly" onNavigateTab={handleNavigate} />;
      case 'jobs-flexible':
        return <JobsPage initialTab="explore" initialWorkMode="REMOTE" onNavigateTab={handleNavigate} />;
      case 'applications':
      case 'my-applications':
        return <JobsPage initialTab="applications" onNavigateTab={handleNavigate} />;
      case 'learning':
      case 'learning-all':
      case 'learning-catalog':
        return <LearningPage initialView="catalog" />;
      case 'learning-enrolled':
        return <LearningPage initialView="enrolled" />;
      case 'learning-saved':
        return <LearningPage initialView="saved" />;
      case 'schemes':
        return <GovernmentSchemesPage />;
      case 'appointments':
        return <AppointmentsPage onNavigate={handleNavigate} />;
      case 'healthcare-visits':
      case 'pregnancy-visits':
      case 'maternal-visits':
        return <PregnancyHealthcareVisitsPage onNavigate={handleNavigate} viewMode="healthcare" />;
      case 'hospital-messages':
        return <PregnancyHealthcareVisitsPage onNavigate={handleNavigate} viewMode="healthcare" defaultSubTab="messages" />;
      case 'resources':
        if (user?.profile?.lifeSituation === 'PREGNANT' || (user?.role as string) === 'RETURNER' || (user?.role as string) === 'USER') {
          return <PregnancyHealthcareVisitsPage onNavigate={handleNavigate} viewMode="healthcare" />;
        }
        return <ResourcesPage initialSection="MATERNAL" />;
      case 'maternity-breastfeeding':
        return <ResourcesPage initialSection="MATERNAL" />;
      case 'childcare-creche':
      case 'maternity-childcare':
        return <ResourcesPage initialSection="DIRECTORY" initialCategory="CHILDCARE" />;
      case 'maternity-mental-health':
        return <ResourcesPage initialSection="DIRECTORY" initialCategory="MENTAL_WELLBEING" />;
      case 'maternity-family':
        return <ResourcesPage initialSection="DIRECTORY" initialCategory="ELDERCARE" />;
      case 'scheme-details':
        return (
          <SchemeDetailsPage
            schemeId={selectedSchemeId || getSchemeIdFromLocation()}
            onNavigate={handleNavigate}
          />
        );
      case 'finance':
      case 'maternity-finance':
      case 'maternity-schemes':
        if (user?.profile?.lifeSituation === 'PREGNANT') {
          return <PregnancyFinancialPlanningPage onNavigate={handleNavigate} />;
        }
        if (user?.profile?.lifeSituation === 'MATERNITY_LEAVE') {
          return <MaternityFinancialPlanningPage onNavigate={handleNavigate} />;
        }
        return <FinancePage />;
      case 'community':
        return <CommunityPage />;
      default:
        return (
          <DashboardPage
            activeSection={activeTab}
            onNavigate={handleNavigate}
            onOpenOnboarding={() => setIsOnboardingModalOpen(true)}
          />
        );
    }
  };

  const renderActiveView = () => (
    <Suspense fallback={<PageLoadingFallback />}>
      {renderViewContent()}
    </Suspense>
  );

  const isLandingOrPublic = !user || activeTab === 'landing';

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFCFA] text-[#292D35]">
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        onOpenAuthModal={(mode, role) => handleOpenAuth(mode, role)}
      />

      {isLandingOrPublic ? (
        <main className="flex-1 w-full overflow-x-hidden">
          {renderActiveView()}
        </main>
      ) : (
        <div className="flex-1 flex w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 overflow-x-hidden">
          <Sidebar
            activeTab={activeTab}
            setActiveTab={handleNavigate}
            isOpenMobile={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenRaiseTicket={() => handleNavigate('tickets')}
          />
          <main className="flex-1 min-w-0 py-6 lg:pl-8 xl:pl-10">
            {renderActiveView()}
          </main>
        </div>
      )}

      <Footer />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onOpenRaiseTicket={() => {
          setIsSettingsOpen(false);
          handleNavigate('tickets');
        }}
        onOpenManageNeeds={() => {
          setIsSettingsOpen(false);
          setIsManageNeedsOpen(true);
        }}
      />

      <ManageSupportNeedsModal
        isOpen={isManageNeedsOpen}
        onClose={() => setIsManageNeedsOpen(false)}
      />

      <AuthModal
        isOpen={authModalState.isOpen}
        initialMode={authModalState.mode}
        initialRole={authModalState.role}
        onClose={() => setAuthModalState((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={() => {
          const effectiveRole = user?.role || authModalState.role;
          const defaultTab = getDefaultTabForRole(effectiveRole);
          handleNavigate(defaultTab);
        }}
      />

      <InitialExperienceOnboardingModal
        isOpen={isOnboardingModalOpen}
        onClose={() => setIsOnboardingModalOpen(false)}
        onCompleted={async () => {
          setIsOnboardingModalOpen(false);
          await refreshDashboard();
        }}
      />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}

export default App;
