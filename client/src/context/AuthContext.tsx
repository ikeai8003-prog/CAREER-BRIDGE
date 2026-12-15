import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { User, UserRole, PersonalizedDashboardConfig } from '../types';

export interface RecruiterNotice {
  type: 'REJECTED' | 'PENDING';
  message: string;
  reason?: string;
  timestamp?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  dashboardConfig: PersonalizedDashboardConfig | null;
  recruiterNotice: RecruiterNotice | null;
  setRecruiterNotice: (notice: RecruiterNotice | null) => void;
  clearRecruiterNotice: () => void;
  login: (emailOrUsername: string, password: string, role?: UserRole) => Promise<User>;
  verifyOtpLogin: (phone: string, otp: string) => Promise<User>;
  registerWithMobile: (data: {
    fullName: string;
    phone: string;
    otpVerificationToken: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    countryIso?: string;
    phoneCountryCode?: string;
    phoneNationalNumber?: string;
  }) => Promise<User>;
  adminLogin: (username: string, password: string) => Promise<User>;
  hospitalLogin: (username: string, password: string) => Promise<{ user: User; hospital: any; mustChangePassword?: boolean }>;
  register: (data: any) => Promise<void>;
  demoLogin: (
    role: UserRole,
    journey?: string
  ) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshDashboard: () => Promise<PersonalizedDashboardConfig | null>;
  updateProfileState: (updatedProfile: any) => void;
}

const defaultAuthContext: AuthContextType = {
  user: null,
  token: null,
  isLoading: false,
  dashboardConfig: null,
  recruiterNotice: null,
  setRecruiterNotice: () => {},
  clearRecruiterNotice: () => {},
  login: async () => ({ id: '', email: '', role: 'RETURNER' }),
  verifyOtpLogin: async () => ({ id: '', email: '', role: 'RETURNER' }),
  registerWithMobile: async () => ({ id: '', email: '', role: 'RETURNER' }),
  adminLogin: async () => ({ id: '', email: '', role: 'ADMIN' }),
  hospitalLogin: async () => ({ user: { id: '', email: '', role: 'HOSPITAL_ADMIN' }, hospital: null, mustChangePassword: false }),
  register: async () => {},
  demoLogin: async () => {},
  logout: () => {},
  refreshUser: async () => {},
  refreshDashboard: async () => null,
  updateProfileState: () => {},
};

export const AuthContext = createContext<AuthContextType>(defaultAuthContext);

function clearLocalSession() {
  localStorage.removeItem('careerbridge_token');
  localStorage.removeItem('careerbridge_user_id');
  localStorage.removeItem('careerbridge_user_email');
  localStorage.removeItem('careerbridge_user_name');
  Object.keys(localStorage).forEach((key) => {
    if (key.startsWith('careerbridge_user_situation_')) {
      localStorage.removeItem(key);
    }
  });
}

let inFlightMePromise: Promise<{ user: any }> | null = null;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('careerbridge_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [dashboardConfig, setDashboardConfig] = useState<PersonalizedDashboardConfig | null>(null);
  const [recruiterNotice, setRecruiterNotice] = useState<RecruiterNotice | null>(null);

  const clearRecruiterNotice = () => setRecruiterNotice(null);

  const fetchDashboardConfig = async (): Promise<PersonalizedDashboardConfig | null> => {
    try {
      const currentToken = localStorage.getItem('careerbridge_token');
      if (!currentToken) {
        setDashboardConfig(null);
        return null;
      }
      const config = await api.getPersonalizedDashboard();
      setDashboardConfig(config);
      return config;
    } catch (err) {
      console.warn('Failed to load personalized dashboard configuration:', err);
      return null;
    }
  };

  useEffect(() => {
    const handleRecruiterRejected = (event: any) => {
      const detail = event?.detail || {};
      clearLocalSession();
      setToken(null);
      setUser(null);
      setDashboardConfig(null);
      setRecruiterNotice({
        type: 'REJECTED',
        message:
          detail.message ||
          'Your recruiter registration has been rejected by the CareerBridge administration team. You cannot access your recruiter account. Please contact the administrator for further clarification.',
        reason: detail.rejectionReason,
        timestamp: detail.rejectionTimestamp,
      });
    };
    window.addEventListener('careerbridge:recruiter-rejected', handleRecruiterRejected);
    return () => {
      window.removeEventListener('careerbridge:recruiter-rejected', handleRecruiterRejected);
    };
  }, []);

  const fetchCurrentUser = async () => {
    try {
      const currentToken = localStorage.getItem('careerbridge_token');
      if (currentToken) {
        if (!inFlightMePromise) {
          inFlightMePromise = api.getMe().finally(() => {
            inFlightMePromise = null;
          });
        }
        const data = await inFlightMePromise;
        if (
          !data?.user ||
          data.user.status === 'DELETED' ||
          data.user.status === 'SUSPENDED' ||
          data.user.status === 'DEACTIVATED'
        ) {
          throw new Error('Account inactive or deleted');
        }
        setUser(data.user);
        setToken(currentToken);
        if (data.user?.email) localStorage.setItem('careerbridge_user_email', data.user.email);
        if (data.user?.profile?.fullName) localStorage.setItem('careerbridge_user_name', data.user.profile.fullName);
        await fetchDashboardConfig();
      } else {
        setToken(null);
        setUser(null);
        setDashboardConfig(null);
      }
    } catch {
      clearLocalSession();
      setToken(null);
      setUser(null);
      setDashboardConfig(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (emailOrUsername: string, password: string, role?: UserRole): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await api.login({ username: emailOrUsername, email: emailOrUsername, password, role });
      setToken(res.token);
      setUser(res.user);
      setRecruiterNotice(null);
      await fetchDashboardConfig();
      return res.user;
    } catch (err: any) {
      if (
        role === 'EMPLOYER' ||
        err.code === 'RECRUITER_REJECTED' ||
        err.verificationStatus === 'REJECTED'
      ) {
        if (
          err.code === 'RECRUITER_REJECTED' ||
          err.verificationStatus === 'REJECTED' ||
          (typeof err.message === 'string' && err.message.includes('rejected by the CareerBridge administration team'))
        ) {
          setRecruiterNotice({
            type: 'REJECTED',
            message:
              err.message ||
              'Your recruiter registration has been rejected by the CareerBridge administration team. You cannot access your recruiter account. Please contact the administrator for further clarification.',
            reason: err.rejectionReason,
          });
        } else if (err.code === 'RECRUITER_PENDING' || err.verificationStatus === 'PENDING') {
          setRecruiterNotice({
            type: 'PENDING',
            message: err.message || 'Your recruiter registration is currently under review by our administration team.',
          });
        }
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const adminLogin = async (username: string, password: string): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await api.adminLogin({ username, password });
      setToken(res.token);
      setUser(res.user);
      setRecruiterNotice(null);
      await fetchDashboardConfig();
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const hospitalLogin = async (username: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await api.loginHospitalAccount({ email: username, password });
      setToken(res.token);
      setUser(res.user);
      setRecruiterNotice(null);
      await fetchDashboardConfig();
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: any) => {
    setIsLoading(true);
    try {
      const res = await api.register(data);
      setToken(res.token);
      setUser(res.user);
      setRecruiterNotice(null);
      await fetchDashboardConfig();
    } finally {
      setIsLoading(false);
    }
  };

  const verifyOtpLogin = async (phone: string, otp: string): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await api.verifyOtp(phone, otp, 'LOGIN');
      if (!res.token || !res.user) {
        throw new Error('OTP login response missing session token.');
      }
      setToken(res.token);
      setUser(res.user);
      setRecruiterNotice(null);
      await fetchDashboardConfig();
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const registerWithMobile = async (data: {
    fullName: string;
    phone: string;
    otpVerificationToken: string;
    email?: string;
    password?: string;
  }): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await api.registerWithMobile(data);
      setToken(res.token);
      setUser(res.user);
      setRecruiterNotice(null);
      await fetchDashboardConfig();
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const demoLogin = async (
    role: UserRole,
    journey?: string
  ) => {
    setIsLoading(true);
    try {
      const res = await api.demoLogin(role, journey);
      setToken(res.token);
      setUser(res.user);
      setRecruiterNotice(null);
      await fetchDashboardConfig();
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    clearLocalSession();
    setToken(null);
    setUser(null);
    setDashboardConfig(null);
    setRecruiterNotice(null);
  };

  const refreshUser = async () => {
    await fetchCurrentUser();
    await fetchDashboardConfig();
  };

  const updateProfileState = (updatedProfile: any) => {
    if (user) {
      setUser({
        ...user,
        profile: {
          ...user.profile,
          ...updatedProfile,
        },
      });
      fetchDashboardConfig();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        dashboardConfig,
        recruiterNotice,
        setRecruiterNotice,
        clearRecruiterNotice,
        login,
        verifyOtpLogin,
        registerWithMobile,
        adminLogin,
        hospitalLogin,
        register,
        demoLogin,
        logout,
        refreshUser,
        refreshDashboard: fetchDashboardConfig,
        updateProfileState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    return defaultAuthContext;
  }
  return context;
};
