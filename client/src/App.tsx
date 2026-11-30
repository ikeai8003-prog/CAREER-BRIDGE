import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { Footer } from './components/layout/Footer';
import { AuthModal } from './components/auth/AuthModal';
import { ShieldCheck, Building2 } from 'lucide-react';

import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CareerGapPassportPage } from './pages/CareerGapPassportPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { JobsPage } from './pages/JobsPage';
import { LearningPage } from './pages/LearningPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { FinancePage } from './pages/FinancePage';
import { CommunityPage } from './pages/CommunityPage';
import { EmployerPage } from './pages/EmployerPage';
import { AdminPage } from './pages/AdminPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { GovernmentSchemesPage } from './pages/GovernmentSchemesPage';
import { PregnancyJourneyTrackerPage } from './pages/PregnancyJourneyTrackerPage';
import { PregnancyWellnessPage } from './pages/PregnancyWellnessPage';
import { MaternityRightsPage } from './pages/MaternityRightsPage';
import { PregnancyHospitalsPage } from './pages/PregnancyHospitalsPage';
import { MaternityLeavePlannerPage } from './pages/MaternityLeavePlannerPage';
import { PostpartumPrepPage } from './pages/PostpartumPrepPage';
import { ProfilePage } from './pages/ProfilePage';
import { HospitalDashboardPage } from './pages/hospital/HospitalDashboardPage';
import { HospitalProfilePage } from './pages/hospital/HospitalProfilePage';
import { HospitalPatientsPage } from './pages/hospital/HospitalPatientsPage';
import { HospitalAppointmentsPage } from './pages/hospital/HospitalAppointmentsPage';
import { HospitalStaffPage } from './pages/hospital/HospitalStaffPage';
import { HospitalMedicationsPage } from './pages/hospital/HospitalMedicationsPage';
import { HospitalDietPlansPage } from './pages/hospital/HospitalDietPlansPage';
import { HospitalCommunicationPage } from './pages/hospital/HospitalCommunicationPage';
import { HospitalMedicalRecordsPage } from './pages/hospital/HospitalMedicalRecordsPage';
import { HospitalServicesPage } from './pages/hospital/HospitalServicesPage';
import { HospitalNotificationsPage } from './pages/hospital/HospitalNotificationsPage';
import { HospitalAnalyticsPage } from './pages/hospital/HospitalAnalyticsPage';
import { HospitalSettingsPage } from './pages/hospital/HospitalSettingsPage';
import { HospitalForceChangePasswordModal } from './components/auth/HospitalForceChangePasswordModal';
import { isHospitalRole } from './types';
import { InitialExperienceOnboardingModal } from './components/auth/InitialExperienceOnboardingModal';
import { SettingsModal } from './components/layout/SettingsModal';
import { UserRole } from './types';
import {
  getTabFromLocation,
  navigateTo,
  getDefaultTabForRole,
} from './services/router';

const MainApp: React.FC = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<string>(() => {
    const fromUrl = getTabFromLocation();
    if (fromUrl !== 'landing') return fromUrl;
    return user ? getDefaultTabForRole(user.role) : 'landing';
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

  // Synchronize browser URL history with activeTab
  useEffect(() => {
    const handlePopState = () => {
      const tab = getTabFromLocation();
      setActiveTab(tab);
    };

    const handleCustomNavigate = (e: any) => {
      if (e.detail?.tab) {
        setActiveTab(e.detail.tab);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('careerbridge:navigate', handleCustomNavigate as EventListener);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('careerbridge:navigate', handleCustomNavigate as EventListener);
    };
  }, []);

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

  // Initial sign-in check for onboarding profile setup (only once per user, strictly for returners)
  useEffect(() => {
    if (user && user.role === 'RETURNER') {
      const hasCompleted = localStorage.getItem(`careerbridge_onboarding_done_${user.id}`);
      if (!hasCompleted) {
        setIsOnboardingModalOpen(true);
      }
    } else {
      setIsOnboardingModalOpen(false);
    }
  }, [user]);

  const renderActiveView = () => {
    // Public unauthenticated guard: render LandingPage or AdminLoginPage
    if (!user) {
      if (activeTab === 'admin' || activeTab === 'admin-login' || activeTab.startsWith('admin')) {
        return (
          <AdminLoginPage
            onLoginSuccess={() => handleNavigate('admin')}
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
            <p className="text-sm text-[#777985] mt-2 leading-relaxed">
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
            <p className="text-sm text-[#777985] mt-2 leading-relaxed">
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
            <p className="text-sm text-[#777985] mt-2 leading-relaxed">
              You must be signed in as verified hospital staff to access clinical records, appointments, and maternity care workflows.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => handleNavigate(user ? getDefaultTabForRole(user.role) : 'landing')}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                Return to Accessible Area
              </button>
            </div>
          </div>
        );
      }

      switch (activeTab) {
        case 'hospital':
          return <HospitalDashboardPage onNavigate={handleNavigate} />;
        case 'hospital-profile':
          return <HospitalProfilePage />;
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
      case 'profile':
        if (user?.role === 'ADMIN') {
          return <AdminPage initialSection="admin-profile" onNavigate={handleNavigate} />;
        }
        if (user?.role === 'EMPLOYER') {
          return <EmployerPage initialSection="employer-company" onNavigate={handleNavigate} />;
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
      case 'pregnancy-hospitals':
        return <PregnancyHospitalsPage onNavigate={handleNavigate} />;
      case 'pregnancy-leave-planner':
        return <MaternityLeavePlannerPage onNavigate={handleNavigate} />;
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
        return <CareerGapPassportPage initialSection="passport" />;
      case 'resume-builder':
        return <CareerGapPassportPage initialSection="resume" />;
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
      case 'resources':
      case 'maternity-breastfeeding':
        return <ResourcesPage initialSection="MATERNAL" />;
      case 'childcare-creche':
      case 'maternity-childcare':
      case 'pregnancy-childcare-planning':
        return <ResourcesPage initialSection="DIRECTORY" initialCategory="CHILDCARE" />;
      case 'maternity-mental-health':
      case 'pregnancy-mental-health':
        return <ResourcesPage initialSection="DIRECTORY" initialCategory="MENTAL_WELLBEING" />;
      case 'maternity-family':
        return <ResourcesPage initialSection="DIRECTORY" initialCategory="ELDERCARE" />;
      case 'finance':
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
          if (effectiveRole === 'RETURNER') {
            setIsOnboardingModalOpen(true);
          } else {
            setIsOnboardingModalOpen(false);
          }
        }}
      />

      <InitialExperienceOnboardingModal
        isOpen={isOnboardingModalOpen}
        onClose={() => setIsOnboardingModalOpen(false)}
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
