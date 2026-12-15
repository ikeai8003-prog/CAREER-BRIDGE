import { UserRole, isHospitalRole } from '../types';

/**
 * Route mapping table for Career Bridge application
 * Maps internal activeTab IDs to clean browser URLs and vice-versa
 */
export const TAB_TO_PATH: Record<string, string> = {
  // Public
  'landing': '/',
  'admin-login': '/admin/login',

  // Returning Professional - Core
  'dashboard': '/dashboard',
  'passport': '/passport',
  'resume-builder': '/resume-builder',
  'ai': '/ai',
  'skills-assessment': '/skills-assessment',
  'interview-prep': '/interview-prep',
  'jobs': '/jobs',
  'returnships': '/returnships',
  'jobs-flexible': '/jobs-flexible',
  'gap-employers': '/gap-employers',
  'applications': '/applications',
  'learning': '/learning',
  'learning-path': '/learning/path',
  'learning-all': '/learning/all',
  'learning-catalog': '/learning/catalog',
  'learning-enrolled': '/learning/enrolled',
  'learning-saved': '/learning/saved',
  'schemes': '/schemes',
  'resources': '/resources',
  'healthcare-visits': '/healthcare/visits',
  'childcare-creche': '/childcare-creche',
  'finance': '/finance',
  'community': '/community',
  'tickets': '/tickets',
  'profile': '/profile',
  'settings': '/settings',
  'my-journey': '/my-journey',
  'explore': '/explore',
  'assistant': '/assistant',
  'assistant-career': '/assistant/career',
  'assistant-report': '/assistant/reports',
  'health-records': '/health/reminders',

  // Returning Professional - Placed
  'placed-refer-candidate': '/referrals/new',
  'placed-my-referrals': '/referrals',

  // Returning Professional - Maternal & Life Situation sub-routes
  'pregnancy-tracker': '/pregnancy/tracker',
  'pregnancy-wellness': '/pregnancy/wellness',
  'pregnancy-rights': '/pregnancy/rights',
  'pregnancy-mental-health': '/pregnancy/mental-health',
  'pregnancy-hospitals': '/pregnancy/hospitals',
  'pregnancy-leave-planner': '/pregnancy/leave-planner',
  'pregnancy-childcare-planning': '/pregnancy/childcare',
  'pregnancy-postpartum-prep': '/pregnancy/postpartum',
  'maternity-dashboard': '/maternity/dashboard',
  'maternity-leave-planner': '/maternity/leave-planner',
  'maternity-postpartum': '/maternity/postpartum',
  'maternity-breastfeeding': '/maternity/infant-care',
  'maternity-childcare': '/maternity/childcare',
  'maternity-mental-health': '/maternity/mental-health',
  'maternity-family': '/maternity/family-support',
  'maternity-return-planner': '/maternity/return-planner',
  'scheme-details': '/financial-planning/schemes',

  // Employer / Recruiter Portal
  'employer': '/employer',
  'employer-company': '/employer/company',
  'employer-post-job': '/employer/post-job',
  'employer-jobs': '/employer/jobs',
  'employer-candidates': '/employer/candidates',
  'employer-passport': '/employer/passport',
  'employer-applications': '/employer/applications',
  'employer-shortlist': '/employer/shortlist',
  'employer-interviews': '/employer/interviews',
  'employer-messages': '/employer/messages',
  'employer-analytics': '/employer/analytics',
  'employer-settings': '/employer/settings',

  // Administrator Portal
  'admin': '/admin',
  'admin-users': '/admin/users',
  'admin-recruiters': '/admin/recruiters',
  'admin-jobs': '/admin/jobs',
  'admin-learning': '/admin/learning',
  'admin-schemes': '/admin/schemes',
  'admin-facilities': '/admin/healthcare',
  'admin-profile-approvals': '/admin/profile-approvals',
  'admin-tickets': '/admin/tickets',
  'admin-referrals': '/admin/referrals',
  'admin-journeys': '/admin/journeys',
  'admin-community': '/admin/community',
  'admin-analytics': '/admin/analytics',
  'admin-feedback': '/admin/feedback',
  'admin-settings': '/admin/settings',
  'admin-profile': '/admin/profile',

  // Hospital Portal (13 dedicated sidebar pages)
  'hospital': '/hospital',
  'hospital-profile': '/hospital/profile',
  'hospital-patients': '/hospital/patients',
  'hospital-appointments': '/hospital/appointments',
  'hospital-staff': '/hospital/staff',
  'hospital-care': '/hospital/care',
  'hospital-medications': '/hospital/medications',
  'hospital-diet-plans': '/hospital/diet-plans',
  'hospital-communication': '/hospital/messages',
  'hospital-records': '/hospital/records',
  'hospital-services': '/hospital/services',
  'hospital-notifications': '/hospital/notifications',
  'hospital-analytics': '/hospital/analytics',
  'hospital-settings': '/hospital/settings',
};

// Reverse lookup map built from TAB_TO_PATH
const PATH_TO_TAB: Record<string, string> = {};
Object.entries(TAB_TO_PATH).forEach(([tab, path]) => {
  PATH_TO_TAB[path] = tab;
});

// Additional path aliases for robust deep linking
PATH_TO_TAB['/admin/overview'] = 'admin';
PATH_TO_TAB['/admin/dashboard'] = 'admin';
PATH_TO_TAB['/admin/facilities'] = 'admin-facilities';
PATH_TO_TAB['/admin/healthcare'] = 'admin-facilities';
PATH_TO_TAB['/admin/placement'] = 'admin-referrals';
PATH_TO_TAB['/admin/placement-verification'] = 'admin-referrals';
PATH_TO_TAB['/admin/reports'] = 'admin-analytics';
PATH_TO_TAB['/employer/overview'] = 'employer';
PATH_TO_TAB['/employer/dashboard'] = 'employer';
PATH_TO_TAB['/employer/manage-jobs'] = 'employer-jobs';
PATH_TO_TAB['/employer/browse-candidates'] = 'employer-candidates';
PATH_TO_TAB['/employer/shortlisted'] = 'employer-shortlist';
PATH_TO_TAB['/my-applications'] = 'applications';
PATH_TO_TAB['/support-tickets'] = 'tickets';

// Pregnancy Portal aliases for direct deep-linking
PATH_TO_TAB['/pregnancy'] = 'dashboard';
PATH_TO_TAB['/pregnancy/dashboard'] = 'dashboard';
PATH_TO_TAB['/pregnancy/journey-tracker'] = 'pregnancy-tracker';
PATH_TO_TAB['/pregnancy/healthcare'] = 'resources';
PATH_TO_TAB['/pregnancy/healthcare-visits'] = 'resources';
PATH_TO_TAB['/assistant/finance'] = 'finance'; // old link to the removed finance assistant
PATH_TO_TAB['/pregnancy/finance'] = 'finance';
PATH_TO_TAB['/pregnancy/financial-planning'] = 'finance';
PATH_TO_TAB['/pregnancy/schemes'] = 'schemes';
PATH_TO_TAB['/pregnancy/maternity-rights'] = 'pregnancy-rights';
PATH_TO_TAB['/pregnancy/childcare-planning'] = 'pregnancy-childcare-planning';
PATH_TO_TAB['/pregnancy/postpartum-prep'] = 'pregnancy-postpartum-prep';

// Maternity Portal aliases for direct deep-linking
PATH_TO_TAB['/maternity'] = 'dashboard';
PATH_TO_TAB['/maternity/dashboard'] = 'dashboard';
PATH_TO_TAB['/maternity/finance'] = 'finance';
PATH_TO_TAB['/maternity/financial-planning'] = 'finance';
PATH_TO_TAB['/maternity/schemes'] = 'schemes';
PATH_TO_TAB['/financial-planning'] = 'finance';

/**
 * Extracts schemeId from path if viewing a scheme details route
 */
export const getSchemeIdFromLocation = (): string | null => {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  const path = hash && hash.length > 1 ? normalizePath(hash) : normalizePath(window.location.pathname);
  const match = path.match(/^\/(?:financial-planning\/)?schemes\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
};

/**
 * Normalizes a URL pathname or hash to clean path representation
 */
export const normalizePath = (rawPath: string): string => {
  if (!rawPath) return '/';
  let path = rawPath.trim();

  // Strip hash prefix if present (e.g., "#/admin/jobs" -> "/admin/jobs")
  if (path.startsWith('#/')) {
    path = path.slice(1);
  } else if (path.startsWith('#')) {
    path = '/' + path.slice(1);
  }

  // Remove query string if attached to pathname
  const queryIdx = path.indexOf('?');
  if (queryIdx !== -1) {
    path = path.slice(0, queryIdx);
  }

  // Remove trailing slash if length > 1
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }

  return path || '/';
};

/**
 * Extracts activeTab ID from window location (pathname or hash)
 */
export const getTabFromLocation = (): string => {
  if (typeof window === 'undefined') return 'landing';

  // Check hash first (if app was opened via hash link), otherwise pathname
  const hash = window.location.hash;
  const path = hash && hash.length > 1 ? normalizePath(hash) : normalizePath(window.location.pathname);

  // Public badge verification: /verify/:badgeId
  if (/^\/verify\/[A-Za-z0-9_-]+$/.test(path)) return 'verify-badge';

  // Check schemes details dynamic subpath: /financial-planning/schemes/:schemeId or /schemes/:schemeId
  if (path.match(/^\/(?:financial-planning\/)?schemes\/([a-zA-Z0-9_-]+)/)) {
    return 'scheme-details';
  }

  // Exact lookup
  if (PATH_TO_TAB[path]) {
    return PATH_TO_TAB[path];
  }

  // Check admin subpaths (e.g. /admin/whatever -> admin-whatever)
  if (path.startsWith('/admin/')) {
    const sub = path.replace('/admin/', '');
    const tab = `admin-${sub}`;
    if (TAB_TO_PATH[tab]) return tab;
    return 'admin';
  }

  // Check employer subpaths (e.g. /employer/whatever -> employer-whatever)
  if (path.startsWith('/employer/')) {
    const sub = path.replace('/employer/', '');
    const tab = `employer-${sub}`;
    if (TAB_TO_PATH[tab]) return tab;
    return 'employer';
  }

  // Check hospital subpaths
  if (path.startsWith('/hospital/')) {
    const sub = path.replace('/hospital/', '');
    const tab = `hospital-${sub}`;
    if (TAB_TO_PATH[tab]) return tab;
    return 'hospital';
  }

  // Fallback direct tab name match (e.g. /jobs -> jobs)
  const directTab = path.replace('/', '');
  if (directTab && TAB_TO_PATH[directTab]) {
    return directTab;
  }

  return 'landing';
};

/**
 * Converts a tab ID to a clean URL path
 */
export const getPathForTab = (tab: string): string => {
  if (tab === 'verify-badge' && typeof window !== 'undefined') return normalizePath(window.location.pathname);
  if (TAB_TO_PATH[tab]) {
    return TAB_TO_PATH[tab];
  }
  if (tab.startsWith('admin-')) {
    return `/admin/${tab.replace('admin-', '')}`;
  }
  if (tab.startsWith('employer-')) {
    return `/employer/${tab.replace('employer-', '')}`;
  }
  if (tab.startsWith('hospital-')) {
    return `/hospital/${tab.replace('hospital-', '')}`;
  }
  return `/${tab}`;
};

/**
 * Push new route to browser history and dispatch popstate event
 */
export const navigateTo = (tab: string, replace = false): void => {
  if (typeof window === 'undefined') return;

  const targetPath = getPathForTab(tab);
  const currentPath = normalizePath(window.location.pathname);

  if (currentPath !== targetPath) {
    if (replace) {
      window.history.replaceState({ tab }, '', targetPath);
    } else {
      window.history.pushState({ tab }, '', targetPath);
    }
  }

  // Dispatch custom event for synchronized listening
  window.dispatchEvent(new CustomEvent('careerbridge:navigate', { detail: { tab, path: targetPath } }));
};

/**
 * Navigates to a specific scheme details page with browser URL synchronization
 */
export const navigateToSchemeDetails = (schemeId: string, replace = false): void => {
  if (typeof window === 'undefined') return;

  const targetPath = `/financial-planning/schemes/${schemeId}`;
  const currentPath = normalizePath(window.location.pathname);

  if (currentPath !== targetPath) {
    if (replace) {
      window.history.replaceState({ tab: 'scheme-details', schemeId }, '', targetPath);
    } else {
      window.history.pushState({ tab: 'scheme-details', schemeId }, '', targetPath);
    }
  }

  window.dispatchEvent(
    new CustomEvent('careerbridge:navigate', {
      detail: { tab: 'scheme-details', schemeId, path: targetPath },
    })
  );
};

/**
 * Validates whether a user role is permitted to access a given tab
 */
export const canRoleAccessTab = (role: UserRole | undefined, tab: string): boolean => {
  // Public tabs
  if (tab === 'landing' || tab === 'admin-login' || tab === 'verify-badge') return true;

  // Unauthenticated user cannot access internal tabs
  if (!role) return false;

  // Admin tabs
  if (tab.startsWith('admin')) {
    return role === 'ADMIN';
  }

  // Employer tabs
  if (tab.startsWith('employer')) {
    return role === 'EMPLOYER' || role === 'ADMIN';
  }

  // Hospital tabs
  if (tab.startsWith('hospital')) {
    return isHospitalRole(role) || role === 'ADMIN';
  }

  // Returner tabs - accessible to returners and admins
  return true;
};

/**
 * Returns default tab for a role
 */
export const getDefaultTabForRole = (role?: UserRole): string => {
  if (!role) return 'landing';
  if (role === 'ADMIN') return 'admin';
  if (role === 'EMPLOYER') return 'employer';
  if (isHospitalRole(role)) return 'hospital';
  return 'dashboard';
};
