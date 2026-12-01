import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  X,
  Sparkles,
  GraduationCap,
  Briefcase,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Mail,
  CheckCircle2,
  Lock,
  Baby,
  HeartHandshake,
  Compass,
  Phone,
  User,
  Calendar,
  MapPin,
  Building2,
  AlertCircle,
  Clock,
  Laptop,
  Upload,
  FileText,
  Check,
} from 'lucide-react';
import { CareerBridgeLogo } from '../layout/CareerBridgeLogo';
import { UserRole, LifeSituation, CAREER_BREAK_REASONS } from '../../types';
import api from '../../services/api';
import { SignupWizard } from './wizard/SignupWizard';
import { OtpVerificationPanel } from './OtpVerificationPanel';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
  initialRole?: UserRole;
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
  initialRole = 'RETURNER',
  onSuccess,
}) => {
  const { login, verifyOtpLogin, register, demoLogin, recruiterNotice, clearRecruiterNotice } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot_password'>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [resetSent, setResetSent] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');
  const [loginOtpPhone, setLoginOtpPhone] = useState('');
  const [loginMaskedPhone, setLoginMaskedPhone] = useState('');
  const [loginOtpCode, setLoginOtpCode] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginOtpMode, setLoginOtpMode] = useState<'DEMO' | 'SMS' | undefined>(undefined);
  const [loginDemoOtp, setLoginDemoOtp] = useState<string | null>(null);
  const [loginOtpExpiresIn, setLoginOtpExpiresIn] = useState(300);
  const [loginOtpCooldown, setLoginOtpCooldown] = useState(30);
  const [loginOtpNonce, setLoginOtpNonce] = useState(0);
  const [loginOtpExpired, setLoginOtpExpired] = useState(false);
  const [loginOtpMessage, setLoginOtpMessage] = useState<string | null>(null);

  // Dynamic Registration Step (1: Basic Details, 2: Situation Selection, 3: Category Profile, 4: Review & Confirm)
  const [regStep, setRegStep] = useState<1 | 2 | 3 | 4>(1);

  // Field-level validation errors
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const clearFieldError = (fieldName: string) => {
    setFieldErrors((prev) => {
      if (!prev[fieldName]) return prev;
      const copy = { ...prev };
      delete copy[fieldName];
      return copy;
    });
  };

  // Step 1: Common Mandatory Account Details
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Step 2: Selected Category (strictly 3 categories only - Placed Employees managed separately)
  const [lifeSituation, setLifeSituation] = useState<'PREGNANT' | 'MATERNITY_LEAVE' | 'CAREER_BREAK_RETURN'>('CAREER_BREAK_RETURN');

  // Step 3 Category 1: Pregnant Women Mandatory Fields
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [pregnancyStage, setPregnancyStage] = useState('Second Trimester (Weeks 13-26)');
  const [pregnantLocation, setPregnantLocation] = useState('');
  const [healthcareSupportPreferences, setHealthcareSupportPreferences] = useState('Prenatal Nutrition & Wellness Guidance');
  const [pregnantAdditionalSupport, setPregnantAdditionalSupport] = useState('');

  // Step 3 Category 2: Maternity Leave Mandatory Fields
  const [leaveStartDate, setLeaveStartDate] = useState('');
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [maternityLocation, setMaternityLocation] = useState('');
  const [childcarePreference, setChildcarePreference] = useState('Near-office creche & hybrid schedule');
  const [postpartumSupportPreferences, setPostpartumSupportPreferences] = useState('Postpartum Recovery & Mental Health');
  const [maternityAdditionalSupport, setMaternityAdditionalSupport] = useState('');

  // Step 3 Category 3: Career Break Mandatory Fields
  const [previousRole, setPreviousRole] = useState('');
  const [previousCompany, setPreviousCompany] = useState('');
  const [previousIndustry, setPreviousIndustry] = useState('Technology / IT');
  const [yearsExperience, setYearsExperience] = useState('');
  const [previousEmploymentDetails, setPreviousEmploymentDetails] = useState('');
  const [breakStartDate, setBreakStartDate] = useState('');
  const [breakDuration, setBreakDuration] = useState('');
  const [breakReason, setBreakReason] = useState('Childcare');
  const [breakReasonOther, setBreakReasonOther] = useState('');
  const [skills, setSkills] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [workPreference, setWorkPreference] = useState<'REMOTE' | 'HYBRID' | 'ONSITE' | 'FLEXIBLE'>('HYBRID');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [careerGoals, setCareerGoals] = useState('');

  // Consent & UI State
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dedicated Hospital Signup State
  const [hospName, setHospName] = useState('');
  const [hospRegNumber, setHospRegNumber] = useState('');
  const [hospContactPerson, setHospContactPerson] = useState('');
  const [hospEmail, setHospEmail] = useState('');
  const [hospPhone, setHospPhone] = useState('');
  const [hospAddress, setHospAddress] = useState('');
  const [hospCity, setHospCity] = useState('');
  const [hospState, setHospState] = useState('');
  const [hospUsername, setHospUsername] = useState('');
  const [hospPassword, setHospPassword] = useState('');
  const [hospConfirmPassword, setHospConfirmPassword] = useState('');
  const [hospCertFile, setHospCertFile] = useState<string | null>(null);
  const [hospCertFileName, setHospCertFileName] = useState('');
  const [hospOtherDocsFile, setHospOtherDocsFile] = useState<string | null>(null);
  const [hospOtherDocsFileName, setHospOtherDocsFileName] = useState('');
  const [hospConsent, setHospConsent] = useState(true);
  const [hospSubmittedSuccess, setHospSubmittedSuccess] = useState<any | null>(null);

  const handleCertFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setHospCertFileName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setHospCertFile(reader.result as string);
        clearFieldError('hospCert');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleOtherDocsUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setHospOtherDocsFileName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setHospOtherDocsFile(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleHospitalSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const errors: Record<string, string> = {};

    if (!hospName.trim() || hospName.trim().length < 2) {
      errors.hospName = 'Hospital Name is required (minimum 2 characters).';
    }
    if (!hospRegNumber.trim()) {
      errors.hospRegNumber = 'Hospital Registration Number is required.';
    }
    if (!hospContactPerson.trim() || hospContactPerson.trim().length < 2) {
      errors.hospContactPerson = 'Contact Person Name is required.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!hospEmail.trim() || !emailRegex.test(hospEmail.trim())) {
      errors.hospEmail = 'Valid official hospital email address is required.';
    }
    const cleanPhone = hospPhone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      errors.hospPhone = 'Contact phone number must have at least 10 digits.';
    }
    if (!hospAddress.trim()) {
      errors.hospAddress = 'Hospital street address is required.';
    }
    if (!hospCity.trim()) {
      errors.hospCity = 'City is required.';
    }
    if (!hospState.trim()) {
      errors.hospState = 'State is required.';
    }
    if (!hospUsername.trim() || hospUsername.trim().length < 3) {
      errors.hospUsername = 'Username is required (minimum 3 characters).';
    }
    if (!hospPassword || hospPassword.length < 6) {
      errors.hospPassword = 'Password must be at least 6 characters.';
    }
    if (hospPassword !== hospConfirmPassword) {
      errors.hospConfirmPassword = 'Passwords do not match.';
    }
    if (!hospCertFile) {
      errors.hospCert = 'Hospital Registration Certificate upload is required.';
    }
    if (!hospConsent) {
      errors.hospConsent = 'You must authorize and certify registration accuracy.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please fill in all mandatory fields with valid information.');
      return;
    }

    try {
      setLoading(true);
      const res = await api.registerHospitalAccount({
        hospitalName: hospName.trim(),
        registrationNumber: hospRegNumber.trim(),
        contactPersonName: hospContactPerson.trim(),
        email: hospEmail.trim(),
        phone: hospPhone.trim(),
        location: hospAddress.trim(),
        city: hospCity.trim(),
        state: hospState.trim(),
        username: hospUsername.trim(),
        password: hospPassword,
        confirmPassword: hospConfirmPassword,
        registrationCertificateUrl: hospCertFile || '',
        verificationDocumentsUrl: hospOtherDocsFile || undefined,
      });

      setHospSubmittedSuccess(res);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to submit hospital registration. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (isOpen) {
      if (initialMode) setMode(initialMode);
      if (initialRole) setRole(initialRole);
      setError(null);
      setFieldErrors({});
      setResetSent(false);
      setRegStep(1);
      setLoginOtpSent(false);
      setLoginOtpCode('');
      setLoginOtpMessage(null);
      setLoginDemoOtp(null);
      setLoginOtpMode(undefined);
      setLoginOtpExpired(false);
    }
  }, [isOpen, initialMode, initialRole]);

  if (!isOpen) return null;

  // Step 1 Validation -> Proceed to Step 2
  const handleValidateStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const errors: Record<string, string> = {};

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      errors.fullName = 'Full Name is required.';
    } else if (trimmedName.length < 2) {
      errors.fullName = 'Full Name must be at least 2 characters.';
    }

    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail) {
      errors.email = 'Email Address is required.';
    } else if (!emailRegex.test(trimmedEmail)) {
      errors.email = 'Please provide a valid email address (e.g. name@example.com).';
    }

    const trimmedPhone = phone.trim();
    const digitsOnly = trimmedPhone.replace(/\D/g, '');
    if (!trimmedPhone) {
      errors.phone = 'Mobile Number is required.';
    } else if (digitsOnly.length < 10) {
      errors.phone = 'Please provide a valid mobile number with at least 10 digits.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match. Please verify your password.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please resolve the required fields highlighted below.');
      return;
    }

    setFieldErrors({});
    if (role === 'EMPLOYER') {
      setRegStep(4);
    } else {
      setRegStep(2);
    }
  };

  // Step 2 -> Step 3
  const handleSelectSituationAndProceed = () => {
    setError(null);
    setFieldErrors({});
    setRegStep(3);
  };

  // Step 3 Validation -> Step 4
  const handleValidateStep3 = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    const errors: Record<string, string> = {};

    if (lifeSituation === 'PREGNANT') {
      if (!expectedDeliveryDate.trim()) {
        errors.expectedDeliveryDate = 'Expected delivery date is required.';
      } else if (isNaN(Date.parse(expectedDeliveryDate))) {
        errors.expectedDeliveryDate = 'Please enter a valid date.';
      }
      if (!pregnancyStage.trim()) {
        errors.pregnancyStage = 'Please select your current pregnancy stage.';
      }
      if (!pregnantLocation.trim()) {
        errors.pregnantLocation = 'City or location is required.';
      }
      if (!healthcareSupportPreferences.trim()) {
        errors.healthcareSupportPreferences = 'Healthcare support preferences are required.';
      }
      if (!pregnantAdditionalSupport.trim()) {
        errors.pregnantAdditionalSupport = 'Additional support requirements are required.';
      }
    } else if (lifeSituation === 'MATERNITY_LEAVE') {
      if (!leaveStartDate.trim()) {
        errors.leaveStartDate = 'Maternity leave start date is required.';
      } else if (isNaN(Date.parse(leaveStartDate))) {
        errors.leaveStartDate = 'Please enter a valid start date.';
      }
      if (!expectedReturnDate.trim()) {
        errors.expectedReturnDate = 'Expected return-to-work date is required.';
      } else if (isNaN(Date.parse(expectedReturnDate))) {
        errors.expectedReturnDate = 'Please enter a valid return date.';
      } else if (leaveStartDate && new Date(expectedReturnDate) <= new Date(leaveStartDate)) {
        errors.expectedReturnDate = 'Expected return date must be after the maternity leave start date.';
      }
      if (!maternityLocation.trim()) {
        errors.maternityLocation = 'City or location is required.';
      }
      if (!childcarePreference.trim()) {
        errors.childcarePreference = 'Childcare support requirements are required.';
      }
      if (!postpartumSupportPreferences.trim()) {
        errors.postpartumSupportPreferences = 'Healthcare and postpartum support preferences are required.';
      }
      if (!maternityAdditionalSupport.trim()) {
        errors.maternityAdditionalSupport = 'Additional support requirements are required.';
      }
    } else if (lifeSituation === 'CAREER_BREAK_RETURN') {
      if (!previousRole.trim()) {
        errors.previousRole = 'Previous job title is required.';
      }
      if (!previousCompany.trim()) {
        errors.previousCompany = 'Previous company is required.';
      }
      if (!previousIndustry.trim()) {
        errors.previousIndustry = 'Industry is required.';
      }
      if (!yearsExperience.trim()) {
        errors.yearsExperience = 'Total work experience in years is required.';
      } else if (isNaN(Number(yearsExperience)) || Number(yearsExperience) < 0) {
        errors.yearsExperience = 'Please enter a valid non-negative number of years.';
      }
      if (!breakStartDate.trim()) {
        errors.breakStartDate = 'Career-break start date is required.';
      } else if (isNaN(Date.parse(breakStartDate))) {
        errors.breakStartDate = 'Please enter a valid start date.';
      }
      if (!breakReason.trim()) {
        errors.breakReason = 'Career-break reason is required.';
      } else if (breakReason === 'Other' && !breakReasonOther.trim()) {
        errors.breakReasonOther = 'Please specify your career-break reason.';
      }
      if (!skills.trim()) {
        errors.skills = 'Current skills are required.';
      }
      if (!preferredLocation.trim()) {
        errors.preferredLocation = 'Preferred job location is required.';
      }
      if (!workPreference) {
        errors.workPreference = 'Preferred work mode is required.';
      }
      if (!expectedSalary.trim()) {
        errors.expectedSalary = 'Expected salary is required.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('All fields for your selected category are mandatory. Please fill in the highlighted fields.');
      return;
    }

    setFieldErrors({});
    setRegStep(4);
  };

  // Final Submit
  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (mode === 'forgot_password') {
      if (!email.trim()) {
        setError('Please provide your account email address.');
        return;
      }
      setLoading(true);
      try {
        await api.forgotPassword(email.trim());
        setResetSent(true);
      } catch (err: any) {
        setError(err.message || 'Failed to dispatch password reset link.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'login') {
      setLoading(true);
      try {
        if (role === 'ADMIN') {
          const loggedUser = await login(email.trim(), password, 'ADMIN');
          if (loggedUser.role !== 'ADMIN') {
            throw new Error('Access denied: You must be an authorized Administrator to enter.');
          }
        } else {
          await login(email.trim(), password, role);
        }
        onClose();
        if (onSuccess) onSuccess();
      } catch (err: any) {
        setError(err.message || 'Invalid credentials. Please verify and try again.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // mode === 'register'
    if (!consentAccepted) {
      setError('Please review and accept our data privacy consent to proceed.');
      return;
    }

    setLoading(true);
    try {
      const payload: any = {
        email: email.trim().toLowerCase(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
        role,
      };

      if (role === 'RETURNER') {
        payload.lifeSituation = lifeSituation;

        if (lifeSituation === 'PREGNANT') {
          payload.expectedDeliveryDate = expectedDeliveryDate.trim();
          payload.pregnancyStage = pregnancyStage.trim();
          payload.preferredLocation = pregnantLocation.trim();
          payload.healthcareSupportPreferences = healthcareSupportPreferences.trim();
          payload.additionalSupportRequirements = pregnantAdditionalSupport.trim();
        } else if (lifeSituation === 'MATERNITY_LEAVE') {
          payload.leaveStartDate = leaveStartDate.trim();
          payload.expectedReturnDate = expectedReturnDate.trim();
          payload.preferredLocation = maternityLocation.trim();
          payload.childcarePreference = childcarePreference.trim();
          payload.postpartumSupportPreferences = postpartumSupportPreferences.trim();
          payload.additionalSupportRequirements = maternityAdditionalSupport.trim();
        } else if (lifeSituation === 'CAREER_BREAK_RETURN') {
          payload.previousRole = previousRole.trim();
          payload.previousCompany = previousCompany.trim();
          payload.previousIndustry = previousIndustry.trim();
          payload.yearsExperience = parseInt(yearsExperience, 10);
          payload.previousEmploymentDetails = previousEmploymentDetails.trim() || undefined;
          payload.breakStartDate = breakStartDate.trim();
          payload.breakDuration = breakDuration.trim() || undefined;
          payload.breakReason = breakReason === 'Other' && breakReasonOther.trim()
            ? `Other: ${breakReasonOther.trim()}`
            : breakReason.trim();
          payload.breakReasonOther = breakReason === 'Other' ? breakReasonOther.trim() : undefined;
          payload.skills = skills.trim();
          payload.preferredLocation = preferredLocation.trim();
          payload.workPreference = workPreference;
          payload.previousCTC = expectedSalary.trim();
          payload.careerGoals = careerGoals.trim() || expectedSalary.trim();
          payload.targetRole = previousRole.trim();
        }
      }

      await register(payload);
      onClose();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      if (err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setError(err.message || 'Registration failed. Please verify required fields.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (
    targetRole: UserRole,
    journey?: 'PREGNANT' | 'MATERNITY_LEAVE' | 'CAREER_BREAK' | 'MATERNITY_RETURN'
  ) => {
    setError(null);
    setLoading(true);
    try {
      await demoLogin(targetRole, journey);
      onClose();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-[#E9E4E5] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header decoration */}
        <div className="p-5 sm:p-6 bg-gradient-to-br from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shrink-0 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="mb-2">
            <CareerBridgeLogo size="sm" showText={true} showTagline={false} />
          </div>

          <h3 className="font-playfair text-xl sm:text-2xl font-bold text-white">
            {role === 'ADMIN'
              ? 'Administrator Sign In'
              : mode === 'forgot_password'
                ? 'Reset Your Password'
                : mode === 'login'
                  ? 'Welcome Back!'
                  : 'Join Career Bridge'}
          </h3>
          <p className="text-xs text-white/80 mt-1 leading-relaxed">
            {role === 'ADMIN'
              ? 'Enter your administrator credentials to access platform governance and audit controls.'
              : mode === 'forgot_password'
                ? 'Enter your registered email and we will dispatch a password recovery link.'
                : mode === 'login'
                  ? 'Sign in to access your personalized dashboard and career comeback resources.'
                  : 'Every woman’s journey is unique. Select your situation to receive a personalized registration experience.'}
          </p>

          {/* Mode Switcher Tabs - Strictly Hidden for Admin */}
          {role !== 'ADMIN' && (
            mode !== 'forgot_password' ? (
              <div className="flex bg-white/15 p-1 rounded-xl mt-4 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(null); }}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${mode === 'login' ? 'bg-white text-[#243B5A] shadow-sm font-bold' : 'text-white/90 hover:text-white'
                    }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(null); setRegStep(1); }}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${mode === 'register' ? 'bg-white text-[#243B5A] shadow-sm font-bold' : 'text-white/90 hover:text-white'
                    }`}
                >
                  Create Account
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); setResetSent(false); }}
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-white/90 hover:text-white font-medium hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            )
          )}

          {/* Registration Step Progress Indicator (for Employer legacy flow) */}
          {mode === 'register' && role === 'EMPLOYER' && (
            <div className="mt-4 pt-3 border-t border-white/15">
              <div className="flex items-center justify-between text-[11px] font-bold text-white/90 mb-1.5">
                <span>
                  Step {regStep} of 4:{' '}
                  {regStep === 1
                    ? 'Basic Account Details'
                    : regStep === 2
                      ? 'Select Current Situation'
                      : regStep === 3
                        ? 'Category Profile'
                        : 'Review & Confirm'}
                </span>
                <span className="text-white/95 font-bold">{regStep * 25}%</span>
              </div>
              <div className="w-full bg-white/20 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-400 h-full rounded-full transition-all duration-300"
                  style={{ width: `${regStep * 25}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* 1-Click Demo Login Bar */}
        {mode !== 'forgot_password' && (
          <div className="px-6 py-2 bg-[#F8E8ED]/30 border-b border-[#E9E4E5] shrink-0">
            <div className="text-[10px] font-bold text-[#525666] uppercase tracking-wider mb-1.5 flex items-center justify-between">
              <span>{role === 'ADMIN' ? 'Admin Access:' : 'Instant Demo Sign In (Evaluator Testing):'}</span>
              <span className="text-[10px] text-[#A84F70] font-semibold">1-Click</span>
            </div>
            {role === 'ADMIN' ? (
              <button
                type="button"
                onClick={() => handleDemo('ADMIN')}
                className="w-full px-3 py-1.5 rounded-xl border border-[#A84F70]/40 bg-white hover:bg-[#F8E8ED] text-[#243B5A] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#A84F70]" />
                Elena Rostova (Administrator)
              </button>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDemo('RETURNER', 'PREGNANT')}
                    className="px-2 py-1.5 rounded-xl border border-pink-200 bg-white hover:bg-pink-50 text-[#243B5A] text-[10px] font-bold transition-colors flex items-center justify-center gap-1 shadow-2xs"
                    title="1-Click Login: Currently Pregnant (Ananya Rao)"
                  >
                    <span>🤰 Pregnant</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('RETURNER', 'MATERNITY_LEAVE')}
                    className="px-2 py-1.5 rounded-xl border border-purple-200 bg-white hover:bg-purple-50 text-[#243B5A] text-[10px] font-bold transition-colors flex items-center justify-center gap-1 shadow-2xs"
                    title="1-Click Login: On Maternity Leave (Meera Patel)"
                  >
                    <span>👶 Maternity Leave</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('RETURNER', 'CAREER_BREAK')}
                    className="px-2 py-1.5 rounded-xl border border-amber-200 bg-white hover:bg-amber-50 text-[#243B5A] text-[10px] font-bold transition-colors flex items-center justify-center gap-1 shadow-2xs"
                    title="1-Click Login: Career Break (Priya Sharma)"
                  >
                    <span>💼 Career Break</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('RETURNER', 'MATERNITY_RETURN')}
                    className="px-2 py-1.5 rounded-xl border border-sky-200 bg-white hover:bg-sky-50 text-[#243B5A] text-[10px] font-bold transition-colors flex items-center justify-center gap-1 shadow-2xs"
                    title="1-Click Login: Returning After Maternity Leave (Ritu Sharma)"
                  >
                    <span>✨ Maternity Return</span>
                  </button>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#E9E4E5]/60">
                  <button
                    type="button"
                    onClick={() => handleDemo('EMPLOYER')}
                    className="px-2.5 py-1 rounded-lg border border-[#7696B8]/40 bg-white hover:bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold transition-colors flex items-center gap-1 shadow-2xs"
                  >
                    <Briefcase className="w-3 h-3 text-[#46617E]" />
                    <span>Recruiter Demo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('HOSPITAL_ADMIN')}
                    className="px-2.5 py-1 rounded-lg border border-teal-500/40 bg-white hover:bg-teal-50 text-[#243B5A] text-[10px] font-bold transition-colors flex items-center gap-1 shadow-2xs"
                  >
                    <Building2 className="w-3 h-3 text-teal-600" />
                    <span>Hospital Demo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('ADMIN')}
                    className="px-2.5 py-1 rounded-lg border border-[#A84F70]/40 bg-white hover:bg-[#F8E8ED] text-[#243B5A] text-[10px] font-bold transition-colors flex items-center gap-1 shadow-2xs"
                  >
                    <ShieldCheck className="w-3 h-3 text-[#A84F70]" />
                    <span>Admin Demo</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Modal Scrollable Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {/* Recruiter Status Banners */}
          {role === 'EMPLOYER' && recruiterNotice?.type === 'REJECTED' && (
            <div className="mb-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-[#243B5A] animate-fade-in shadow-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-rose-100 text-rose-700 shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-rose-900">Recruiter Registration Rejected</h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-200/80 text-rose-800">
                      Account Blocked
                    </span>
                  </div>
                  <p className="text-xs text-rose-800 leading-relaxed font-medium">
                    {recruiterNotice.message}
                  </p>
                  {recruiterNotice.reason && (
                    <div className="p-2.5 rounded-xl bg-white/90 border border-rose-200 text-rose-950 text-xs">
                      <span className="font-bold text-rose-900">Reason for Rejection: </span>
                      <span>{recruiterNotice.reason}</span>
                    </div>
                  )}
                  <div className="pt-1 text-[11px] text-rose-700 flex flex-wrap items-center justify-between gap-2 border-t border-rose-200/60 mt-2">
                    <span>Need clarification or wish to appeal?</span>
                    <a
                      href="mailto:admin@careerbridge.com"
                      className="font-bold text-rose-900 underline hover:text-rose-950"
                    >
                      Contact Administrator (admin@careerbridge.com)
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {role === 'EMPLOYER' && recruiterNotice?.type === 'PENDING' && (
            <div className="mb-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-[#243B5A] animate-fade-in shadow-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-amber-900">Verification Pending</h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-800">
                      Under Review
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    {recruiterNotice.message}
                  </p>
                  <p className="text-[11px] text-amber-700">
                    Our administration team typically reviews recruiter applications within 24–48 hours.
                  </p>
                </div>
              </div>
            </div>
          )}

          {error && !(role === 'EMPLOYER' && recruiterNotice) && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2 animate-fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 1. ADMIN LOGIN VIEW (Strictly Username & Password only)                   */}
          {/* ========================================================================= */}
          {role === 'ADMIN' ? (
            <form onSubmit={handleFinalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] uppercase tracking-wider mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter admin username or email"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] font-medium"
                  />
                  <User className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B5A] uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] font-medium"
                  />
                  <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <>
                      <span>Sign In to Admin Dashboard</span>
                      <ArrowRight className="w-4 h-4 text-[#A84F70]" />
                    </>
                  )}
                </button>
              </div>

              <div className="pt-1 text-center">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#525666]">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Administrative Portal • Role-Based Access Control Enforced
                </span>
              </div>
            </form>
          ) : mode === 'forgot_password' ? (
            /* ========================================================================= */
            /* 2. FORGOT PASSWORD VIEW                                                   */
            /* ========================================================================= */
            resetSent ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-playfair font-bold text-base text-[#243B5A]">Password Recovery Dispatched</h4>
                  <p className="text-xs text-[#525666] mt-1.5 leading-relaxed">
                    Password recovery instructions have been dispatched to <strong>{email}</strong>. Please check your inbox.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { setMode('login'); setResetSent(false); }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleFinalSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Account Email Address</label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                    />
                    <Mail className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <span>Send Password Reset Link</span>
                  )}
                </button>
              </form>
            )
          ) : mode === 'login' ? (
            /* ========================================================================= */
            /* 3. RETURNING PROFESSIONAL / RECRUITER SIGN IN                            */
            /* ========================================================================= */
            <div className="space-y-4">
              <div className="flex bg-[#F1EBE7] p-1 rounded-xl text-xs font-bold mb-2">
                <button
                  type="button"
                  onClick={() => { setRole('RETURNER'); setError(null); }}
                  className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all ${role === 'RETURNER'
                      ? 'bg-white text-[#243B5A] shadow-xs'
                      : 'text-[#525666] hover:text-[#243B5A]'
                    }`}
                >
                  <GraduationCap className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Career Returner</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setRole('EMPLOYER'); setLoginMethod('password'); setError(null); }}
                  className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all ${role === 'EMPLOYER'
                      ? 'bg-white text-[#243B5A] shadow-xs'
                      : 'text-[#525666] hover:text-[#243B5A]'
                    }`}
                >
                  <Briefcase className="w-3.5 h-3.5 text-[#46617E]" />
                  <span>Employer / Recruiter</span>
                </button>
              </div>

              {role === 'RETURNER' && (
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => { setLoginMethod('password'); setError(null); }}
                    className={`px-3 py-1.5 rounded-lg border transition-all ${loginMethod === 'password'
                        ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70] font-bold'
                        : 'bg-white border-[#E9E4E5] text-[#525666]'
                      }`}
                  >
                    Password Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => { setLoginMethod('otp'); setError(null); }}
                    className={`px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 ${loginMethod === 'otp'
                        ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70] font-bold'
                        : 'bg-white border-[#E9E4E5] text-[#525666]'
                      }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Mobile OTP Login</span>
                  </button>
                </div>
              )}

              {role === 'RETURNER' && loginMethod === 'otp' ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    if (loginOtpSent && loginOtpExpired) {
                      setError('This OTP has expired. Please request a new code.');
                      return;
                    }
                    if (loginOtpSent && !/^[0-9]{6}$/.test(loginOtpCode.trim())) {
                      setError('Please enter the 6-digit OTP code.');
                      return;
                    }
                    setLoading(true);
                    try {
                      if (!loginOtpSent) {
                        const res = await api.sendOtp(loginOtpPhone.trim(), 'LOGIN');
                        setLoginOtpSent(true);
                        setLoginOtpCode('');
                        setLoginMaskedPhone(res.maskedPhone || loginOtpPhone.trim());
                        setLoginOtpMode(res.otpMode);
                        setLoginDemoOtp(res.otpMode === 'DEMO' ? res.demoOtp || null : null);
                        setLoginOtpExpiresIn(res.expiresInSeconds ?? 300);
                        setLoginOtpCooldown(res.resendCooldownSeconds ?? 30);
                        setLoginOtpExpired(false);
                        setLoginOtpNonce((n) => n + 1);
                        setLoginOtpMessage(res.message || 'OTP sent to your registered mobile number.');
                      } else {
                        await verifyOtpLogin(loginOtpPhone.trim(), loginOtpCode.trim());
                        onClose();
                        if (onSuccess) onSuccess();
                      }
                    } catch (err: any) {
                      setError(err.message || 'OTP authentication failed.');
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="space-y-3.5"
                >
                  {loginOtpMessage && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                      {loginOtpMessage}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">Registered Mobile Number</label>
                    <div className="relative">
                      <input
                        type="tel"
                        required
                        disabled={loginOtpSent}
                        value={loginOtpPhone}
                        onChange={(e) => setLoginOtpPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] disabled:opacity-60"
                      />
                      <Phone className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                    </div>
                  </div>

                  {loginOtpSent && (
                    <OtpVerificationPanel
                      maskedPhone={loginMaskedPhone || loginOtpPhone.trim()}
                      otpCode={loginOtpCode}
                      onOtpCodeChange={setLoginOtpCode}
                      otpMode={loginOtpMode}
                      demoOtp={loginDemoOtp}
                      expiresInSeconds={loginOtpExpiresIn}
                      resendCooldownSeconds={loginOtpCooldown}
                      otpNonce={loginOtpNonce}
                      loading={loading}
                      editButtonLabel="Change Number"
                      labelText="Enter 6-Digit Login OTP"
                      onExpiryChange={setLoginOtpExpired}
                      onResend={async () => {
                        setError(null);
                        setLoading(true);
                        try {
                          const res = await api.sendOtp(loginOtpPhone.trim(), 'LOGIN');
                          setLoginOtpCode('');
                          setLoginMaskedPhone(res.maskedPhone || loginOtpPhone.trim());
                          setLoginOtpMode(res.otpMode);
                          setLoginDemoOtp(res.otpMode === 'DEMO' ? res.demoOtp || null : null);
                          setLoginOtpExpiresIn(res.expiresInSeconds ?? 300);
                          setLoginOtpCooldown(res.resendCooldownSeconds ?? 30);
                          setLoginOtpExpired(false);
                          setLoginOtpNonce((n) => n + 1);
                          setLoginOtpMessage(res.message || 'New OTP dispatched.');
                        } catch (err: any) {
                          setError(err.message || 'Failed to resend OTP.');
                        } finally {
                          setLoading(false);
                        }
                      }}
                      onEditNumber={() => {
                        setLoginOtpSent(false);
                        setLoginOtpCode('');
                        setLoginDemoOtp(null);
                        setLoginOtpMode(undefined);
                        setLoginOtpExpired(false);
                        setLoginOtpMessage(null);
                        setError(null);
                      }}
                    />
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {loading ? (
                      <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                    ) : (
                      <>
                        <span>{loginOtpSent ? 'Verify OTP & Sign In' : 'Send Login OTP'}</span>
                        <ArrowRight className="w-4 h-4 text-[#A84F70]" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleFinalSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">
                      {role === 'EMPLOYER' ? 'Recruiter / Corporate Email Address' : 'Email Address or Mobile Number'}
                    </label>
                    <div className="relative">
                      <input
                        type={role === 'EMPLOYER' ? 'email' : 'text'}
                        required
                        autoComplete="username"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={role === 'EMPLOYER' ? 'you@company.com' : 'you@example.com or +91 9876543210'}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                      />
                      <Mail className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-[#243B5A]">Password</label>
                      <button
                        type="button"
                        onClick={() => { setMode('forgot_password'); setError(null); setResetSent(false); }}
                        className="text-[11px] font-semibold text-[#A84F70] hover:text-[#243B5A] hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type="password"
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                      />
                      <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
                  >
                    {loading ? (
                      <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                    ) : (
                      <>
                        <span>Sign In to Dashboard</span>
                        <ArrowRight className="w-4 h-4 text-[#A84F70]" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* ========================================================================= */
            /* 4. DYNAMIC REGISTRATION STEP-BY-STEP FORM                                  */
            /* ========================================================================= */
            <div>
              {/* STEP 1: BASIC ACCOUNT DETAILS / HOSPITAL REGISTRATION */}
              {regStep === 1 && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between mb-1">
                    <div>
                      <h4 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
                        {role === 'HOSPITAL_ADMIN' ? 'Hospital Partner Registration' : 'Step 1: Account Information'}
                      </h4>
                      <p className="text-[11px] text-[#525666]">
                        {role === 'HOSPITAL_ADMIN'
                          ? 'Register your hospital or medical institution with official credentials and verification documents.'
                          : 'Enter your baseline credentials to create your secure Career Bridge account.'}
                      </p>
                    </div>
                  </div>

                  {/* Role Selector (Returner vs Recruiter vs Hospital Signup) */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#243B5A] mb-1">I am joining as:</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => { setRole('RETURNER'); setError(null); }}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${role === 'RETURNER'
                          ? 'border-[#243B5A] bg-[#243B5A]/5 text-[#243B5A] ring-1 ring-[#243B5A]'
                          : 'border-[#E9E4E5] bg-white text-[#525666] hover:bg-[#FFFCFA]'
                          }`}
                      >
                        <GraduationCap className="w-4 h-4 text-[#A84F70]" />
                        <span>Career Returner</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setRole('EMPLOYER'); setError(null); }}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${role === 'EMPLOYER'
                          ? 'border-[#243B5A] bg-[#243B5A]/5 text-[#243B5A] ring-1 ring-[#243B5A]'
                          : 'border-[#E9E4E5] bg-white text-[#525666] hover:bg-[#FFFCFA]'
                          }`}
                      >
                        <Briefcase className="w-4 h-4 text-[#46617E]" />
                        <span>Employer / Recruiter</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setRole('HOSPITAL_ADMIN'); setError(null); }}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${role === 'HOSPITAL_ADMIN'
                          ? 'border-teal-700 bg-teal-50 text-teal-800 ring-1 ring-teal-700 shadow-2xs'
                          : 'border-[#E9E4E5] bg-white text-[#525666] hover:bg-[#FFFCFA]'
                          }`}
                      >
                        <Building2 className="w-4 h-4 text-teal-600" />
                        <span>Hospital Signup</span>
                      </button>
                    </div>
                  </div>

                  {/* DEDICATED HOSPITAL SIGNUP FLOW */}
                  {role === 'HOSPITAL_ADMIN' ? (
                    hospSubmittedSuccess ? (
                      <div className="p-6 rounded-2xl bg-teal-50/80 border border-teal-200 text-teal-950 space-y-4 animate-fade-in">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                            <Check className="w-6 h-6 stroke-[2.5]" />
                          </div>
                          <div>
                            <h4 className="font-serif font-bold text-sm sm:text-base text-teal-950">
                              Hospital Registration Submitted
                            </h4>
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                              Status: PENDING ADMIN VERIFICATION
                            </span>
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-white/90 border border-teal-100 text-xs text-[#243B5A] space-y-2">
                          <p className="font-semibold text-teal-900 text-xs leading-relaxed">
                            "Your hospital registration has been submitted successfully. Your account is awaiting Admin verification."
                          </p>
                          <div className="pt-2 border-t border-teal-100/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[#525666]">
                            <div>
                              <span className="font-bold text-[#243B5A]">Hospital:</span>{' '}
                              {hospSubmittedSuccess?.hospitalName || hospName}
                            </div>
                            <div>
                              <span className="font-bold text-[#243B5A]">Reg No:</span>{' '}
                              {hospSubmittedSuccess?.registrationNumber || hospRegNumber}
                            </div>
                            <div>
                              <span className="font-bold text-[#243B5A]">Portal Username:</span>{' '}
                              <span className="font-mono font-bold text-[#243B5A]">{hospSubmittedSuccess?.username || hospUsername}</span>
                            </div>
                            <div>
                              <span className="font-bold text-[#243B5A]">Contact Person:</span>{' '}
                              {hospContactPerson}
                            </div>
                          </div>
                        </div>

                        <p className="text-[11px] text-teal-800 leading-relaxed">
                          For security and patient safety, operational portal access (patients, appointments, prescriptions, and messaging) will be enabled once our Platform Administrators verify your hospital registration certificate.
                        </p>

                        <div className="pt-2 flex flex-col sm:flex-row gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setMode('login');
                              setRole('HOSPITAL_ADMIN');
                              setEmail(hospUsername);
                              setHospSubmittedSuccess(null);
                            }}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-sm text-center"
                          >
                            Sign In to Check Status
                          </button>
                          <button
                            type="button"
                            onClick={onClose}
                            className="py-2.5 px-4 rounded-xl border border-teal-300 bg-white hover:bg-teal-50 text-teal-900 font-bold text-xs transition-all text-center"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleHospitalSignupSubmit} className="space-y-3.5 animate-fade-in">
                        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs">
                          <div className="font-bold flex items-center gap-1.5 text-teal-950">
                            <Building2 className="w-3.5 h-3.5 text-teal-700" />
                            <span>Institutional Hospital Portal Account</span>
                          </div>
                          <p className="text-[11px] text-teal-800 mt-0.5">
                            Each registered hospital receives one centralized Hospital Portal administration account. Complete all 13 required verification fields below.
                          </p>
                        </div>

                        {/* Field 1: Hospital Name */}
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            1. Hospital Name <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={hospName}
                              onChange={(e) => {
                                setHospName(e.target.value);
                                clearFieldError('hospName');
                              }}
                              placeholder="e.g., St. Jude Memorial Healthcare"
                              className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospName ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            <Building2 className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                          </div>
                          {fieldErrors.hospName && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.hospName}
                            </p>
                          )}
                        </div>

                        {/* Field 2 & 3: Registration Number & Contact Person Name */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#243B5A] mb-1">
                              2. Registration Number <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <input
                                type="text"
                                value={hospRegNumber}
                                onChange={(e) => {
                                  setHospRegNumber(e.target.value);
                                  clearFieldError('hospRegNumber');
                                }}
                                placeholder="e.g., MED-REG-2026-908"
                                className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] font-mono transition-colors ${fieldErrors.hospRegNumber ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                  }`}
                              />
                              <FileText className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                            </div>
                            {fieldErrors.hospRegNumber && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.hospRegNumber}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#243B5A] mb-1">
                              3. Contact Person Name <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <input
                                type="text"
                                value={hospContactPerson}
                                onChange={(e) => {
                                  setHospContactPerson(e.target.value);
                                  clearFieldError('hospContactPerson');
                                }}
                                placeholder="e.g., Dr. Rajesh Kumar, Medical Director"
                                className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospContactPerson ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                  }`}
                              />
                              <User className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                            </div>
                            {fieldErrors.hospContactPerson && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.hospContactPerson}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Field 4 & 5: Official Email & Contact Phone */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#243B5A] mb-1">
                              4. Official Email Address <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <input
                                type="email"
                                value={hospEmail}
                                onChange={(e) => {
                                  setHospEmail(e.target.value);
                                  clearFieldError('hospEmail');
                                }}
                                placeholder="administration@hospital.org"
                                className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospEmail ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                  }`}
                              />
                              <Mail className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                            </div>
                            {fieldErrors.hospEmail && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.hospEmail}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#243B5A] mb-1">
                              5. Contact Phone Number <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <input
                                type="tel"
                                value={hospPhone}
                                onChange={(e) => {
                                  setHospPhone(e.target.value);
                                  clearFieldError('hospPhone');
                                }}
                                placeholder="+91 98765 43210 (Min 10 digits)"
                                className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospPhone ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                  }`}
                              />
                              <Phone className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                            </div>
                            {fieldErrors.hospPhone && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.hospPhone}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Field 6: Hospital Address */}
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            6. Hospital Address <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={hospAddress}
                              onChange={(e) => {
                                setHospAddress(e.target.value);
                                clearFieldError('hospAddress');
                              }}
                              placeholder="Plot No, Street, Landmark, Area"
                              className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospAddress ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            <MapPin className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                          </div>
                          {fieldErrors.hospAddress && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.hospAddress}
                            </p>
                          )}
                        </div>

                        {/* Field 7 & 8: City & State */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#243B5A] mb-1">
                              7. City <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={hospCity}
                              onChange={(e) => {
                                setHospCity(e.target.value);
                                clearFieldError('hospCity');
                              }}
                              placeholder="e.g., Bengaluru"
                              className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospCity ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            {fieldErrors.hospCity && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.hospCity}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#243B5A] mb-1">
                              8. State <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={hospState}
                              onChange={(e) => {
                                setHospState(e.target.value);
                                clearFieldError('hospState');
                              }}
                              placeholder="e.g., Karnataka"
                              className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospState ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            {fieldErrors.hospState && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.hospState}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Field 9: Portal Username */}
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            9. Username <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={hospUsername}
                              onChange={(e) => {
                                setHospUsername(e.target.value);
                                clearFieldError('hospUsername');
                              }}
                              placeholder="e.g., admin.stjude (min 3 characters)"
                              className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] font-mono transition-colors ${fieldErrors.hospUsername ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            <User className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                          </div>
                          {fieldErrors.hospUsername && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.hospUsername}
                            </p>
                          )}
                        </div>

                        {/* Field 10 & 11: Password & Confirm Password */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#243B5A] mb-1">
                              10. Password <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <input
                                type="password"
                                value={hospPassword}
                                onChange={(e) => {
                                  setHospPassword(e.target.value);
                                  clearFieldError('hospPassword');
                                }}
                                placeholder="Min 6 characters"
                                className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospPassword ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                  }`}
                              />
                              <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                            </div>
                            {fieldErrors.hospPassword && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.hospPassword}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#243B5A] mb-1">
                              11. Confirm Password <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <input
                                type="password"
                                value={hospConfirmPassword}
                                onChange={(e) => {
                                  setHospConfirmPassword(e.target.value);
                                  clearFieldError('hospConfirmPassword');
                                }}
                                placeholder="Re-enter password"
                                className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-teal-600 bg-[#FFFCFA] transition-colors ${fieldErrors.hospConfirmPassword ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                  }`}
                              />
                              <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                            </div>
                            {fieldErrors.hospConfirmPassword && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.hospConfirmPassword}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Field 12: Hospital Registration Certificate Upload */}
                        <div className="p-3.5 rounded-xl border border-dashed border-[#D58AA0] bg-[#F8E8ED]/20 space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="block text-xs font-bold text-[#243B5A]">
                              12. Hospital Registration Certificate Upload <span className="text-rose-500">*</span>
                            </label>
                            <span className="text-[10px] text-[#525666]">PDF, PNG, JPG (Max 5MB)</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0">
                              <Upload className="w-3.5 h-3.5" />
                              <span>Select Certificate</span>
                              <input
                                type="file"
                                accept=".pdf,image/png,image/jpeg,image/jpg"
                                onChange={handleCertFileUpload}
                                className="hidden"
                              />
                            </label>
                            <span className="text-xs text-[#525666] truncate">
                              {hospCertFileName ? (
                                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  {hospCertFileName}
                                </span>
                              ) : (
                                'No certificate selected yet'
                              )}
                            </span>
                          </div>
                          {fieldErrors.hospCert && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.hospCert}
                            </p>
                          )}
                        </div>

                        {/* Field 13: Other Applicable Verification Documents */}
                        <div className="p-3.5 rounded-xl border border-dashed border-[#E9E4E5] bg-[#FFFCFA] space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="block text-xs font-bold text-[#243B5A]">
                              13. Other Applicable Verification Documents (Optional)
                            </label>
                            <span className="text-[10px] text-[#525666]">NABH / ISO / State Clinical Reg</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white border border-[#E9E4E5] hover:bg-[#F8E8ED] text-[#243B5A] text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0">
                              <Upload className="w-3.5 h-3.5 text-[#525666]" />
                              <span>Attach Documents</span>
                              <input
                                type="file"
                                accept=".pdf,image/png,image/jpeg,image/jpg"
                                onChange={handleOtherDocsUpload}
                                className="hidden"
                              />
                            </label>
                            <span className="text-xs text-[#525666] truncate">
                              {hospOtherDocsFileName ? (
                                <span className="text-teal-700 font-semibold flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5 text-teal-600" />
                                  {hospOtherDocsFileName}
                                </span>
                              ) : (
                                'Optional supporting document'
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Declarations & Accuracy Checkbox */}
                        <div className="pt-1">
                          <label className="flex items-start gap-2 text-xs text-[#525666] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={hospConsent}
                              onChange={(e) => {
                                setHospConsent(e.target.checked);
                                clearFieldError('hospConsent');
                              }}
                              className="mt-0.5 rounded border-[#E9E4E5] text-teal-600 focus:ring-teal-500"
                            />
                            <span>
                              I certify that all hospital credentials and registration documents uploaded are genuine, official, and authorized by the institution.
                            </span>
                          </label>
                          {fieldErrors.hospConsent && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.hospConsent}
                            </p>
                          )}
                        </div>

                        <div className="pt-2">
                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                          >
                            {loading ? (
                              <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                            ) : (
                              <>
                                <Building2 className="w-4 h-4 text-teal-200" />
                                <span>Submit Hospital Registration</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    )
                  ) : role === 'RETURNER' ? (
                    <SignupWizard
                      initialStep={1}
                      onCompleted={() => {
                        onClose();
                        if (onSuccess) onSuccess();
                      }}
                    />
                  ) : (
                    /* REGULAR EMPLOYER STEP 1 FIELDS */
                    <form onSubmit={handleValidateStep1} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          Full Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={fullName}
                            onChange={(e) => {
                              setFullName(e.target.value);
                              clearFieldError('fullName');
                            }}
                            placeholder="Enter your full name"
                            className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.fullName ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          <User className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                        </div>
                        {fieldErrors.fullName && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.fullName}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Email Address <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="email"
                              value={email}
                              onChange={(e) => {
                                setEmail(e.target.value);
                                clearFieldError('email');
                              }}
                              placeholder="name@example.com"
                              className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.email ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            <Mail className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                          </div>
                          {fieldErrors.email && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.email}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Mobile Number <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="tel"
                              value={phone}
                              onChange={(e) => {
                                setPhone(e.target.value);
                                clearFieldError('phone');
                              }}
                              placeholder="+91 98765 43210"
                              className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.phone ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            <Phone className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                          </div>
                          {fieldErrors.phone && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.phone}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Password <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="password"
                              value={password}
                              onChange={(e) => {
                                setPassword(e.target.value);
                                clearFieldError('password');
                              }}
                              placeholder="Min 8 characters"
                              className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.password ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                          </div>
                          {fieldErrors.password && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.password}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Confirm Password <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="password"
                              value={confirmPassword}
                              onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                clearFieldError('confirmPassword');
                              }}
                              placeholder="Re-enter password"
                              className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.confirmPassword ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
                          </div>
                          {fieldErrors.confirmPassword && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.confirmPassword}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          className="w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2"
                        >
                          <span>Continue: Select Situation</span>
                          <ArrowRight className="w-4 h-4 text-[#D58AA0]" />
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* STEP 2: SELECT SITUATION (STRICTLY 3 CATEGORIES ONLY - NO PLACED EMPLOYEES) */}
              {regStep === 2 && (
                <div className="space-y-4 animate-fade-in">
                  <div>
                    <h4 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
                      Step 2: What is your current situation?
                    </h4>
                    <p className="text-[11px] text-[#525666] mt-0.5">
                      Select the category that reflects your current situation. Your signup questions and dashboard will adapt specifically to your choice.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {/* Category 1: Pregnant Women */}
                    <div
                      onClick={() => setLifeSituation('PREGNANT')}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${lifeSituation === 'PREGNANT'
                        ? 'border-[#243B5A] bg-[#243B5A]/5 ring-2 ring-[#243B5A]/20 shadow-xs'
                        : 'border-[#E9E4E5] bg-white hover:bg-[#FFFCFA]'
                        }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center shrink-0 border border-[#D58AA0]/30 mt-0.5">
                        <Baby className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h5 className="text-xs font-bold text-[#243B5A]">1. Pregnant Women</h5>
                          {lifeSituation === 'PREGNANT' && (
                            <CheckCircle2 className="w-4 h-4 text-[#A84F70] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-[#525666] mt-0.5 leading-relaxed">
                          Healthcare support, prenatal nutrition, maternity leave rights, delivery budgeting & government benefits.
                        </p>
                      </div>
                    </div>

                    {/* Category 2: Women on Maternity Leave */}
                    <div
                      onClick={() => setLifeSituation('MATERNITY_LEAVE')}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${lifeSituation === 'MATERNITY_LEAVE'
                        ? 'border-[#243B5A] bg-[#243B5A]/5 ring-2 ring-[#243B5A]/20 shadow-xs'
                        : 'border-[#E9E4E5] bg-white hover:bg-[#FFFCFA]'
                        }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center shrink-0 border border-[#7696B8]/30 mt-0.5">
                        <HeartHandshake className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h5 className="text-xs font-bold text-[#243B5A]">2. Women on Maternity Leave</h5>
                          {lifeSituation === 'MATERNITY_LEAVE' && (
                            <CheckCircle2 className="w-4 h-4 text-[#243B5A] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-[#525666] mt-0.5 leading-relaxed">
                          Childcare planning, paid leave tracking, postpartum recovery, creche search & gradual return planning.
                        </p>
                      </div>
                    </div>

                    {/* Category 3: Women on Career Break */}
                    <div
                      onClick={() => setLifeSituation('CAREER_BREAK_RETURN')}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${lifeSituation === 'CAREER_BREAK_RETURN'
                        ? 'border-[#243B5A] bg-[#243B5A]/5 ring-2 ring-[#243B5A]/20 shadow-xs'
                        : 'border-[#E9E4E5] bg-white hover:bg-[#FFFCFA]'
                        }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#F8E8ED] text-[#243B5A] flex items-center justify-center shrink-0 border border-[#D58AA0]/30 mt-0.5">
                        <Briefcase className="w-5 h-5 text-[#243B5A]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h5 className="text-xs font-bold text-[#243B5A]">3. Women on Career Break</h5>
                          {lifeSituation === 'CAREER_BREAK_RETURN' && (
                            <CheckCircle2 className="w-4 h-4 text-[#A84F70] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-[#525666] mt-0.5 leading-relaxed">
                          Career Gap Passport™, transferable skills reframing, AI interview coach, returnships & flexible job roles.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[10px] text-slate-600 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      <strong>Note:</strong> Placed alumni are managed separately after securing employment and do not register here.
                    </span>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setRegStep(1)}
                      className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA] transition-colors flex items-center gap-1.5"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectSituationAndProceed}
                      className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
                    >
                      <span>Next: Category Details</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#D58AA0]" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: CATEGORY-SPECIFIC MANDATORY PROFILE QUESTIONS */}
              {regStep === 3 && (
                <div className="space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
                        Step 3: {lifeSituation === 'PREGNANT' ? 'Pregnancy Healthcare Details' : lifeSituation === 'MATERNITY_LEAVE' ? 'Maternity Leave & Return Timeline' : 'Pre-Break Career Experience'}
                      </h4>
                      <p className="text-[11px] text-[#525666]">
                        All fields in this step are mandatory for your selected category to customize your support.
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                      All Fields Mandatory
                    </span>
                  </div>

                  {/* ------------------------------------------------------------- */}
                  {/* CATEGORY 1: PREGNANT WOMEN MANDATORY FIELDS                   */}
                  {/* ------------------------------------------------------------- */}
                  {lifeSituation === 'PREGNANT' && (
                    <div className="space-y-3 p-4 rounded-2xl bg-[#F8E8ED]/20 border border-[#D58AA0]/30">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Expected Delivery Date <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="date"
                            value={expectedDeliveryDate}
                            onChange={(e) => {
                              setExpectedDeliveryDate(e.target.value);
                              clearFieldError('expectedDeliveryDate');
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.expectedDeliveryDate ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.expectedDeliveryDate && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.expectedDeliveryDate}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Current Pregnancy Stage <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={pregnancyStage}
                            onChange={(e) => {
                              setPregnancyStage(e.target.value);
                              clearFieldError('pregnancyStage');
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.pregnancyStage ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          >
                            <option value="First Trimester (Weeks 1-12)">First Trimester (Weeks 1-12)</option>
                            <option value="Second Trimester (Weeks 13-26)">Second Trimester (Weeks 13-26)</option>
                            <option value="Third Trimester (Weeks 27-40)">Third Trimester (Weeks 27-40)</option>
                          </select>
                          {fieldErrors.pregnancyStage && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.pregnancyStage}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          City or Location <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={pregnantLocation}
                          onChange={(e) => {
                            setPregnantLocation(e.target.value);
                            clearFieldError('pregnantLocation');
                          }}
                          placeholder="e.g. Bengaluru, Hyderabad, Pune, Mumbai"
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.pregnantLocation ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        />
                        {fieldErrors.pregnantLocation && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.pregnantLocation}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          Healthcare Support Preferences <span className="text-rose-500">*</span>
                        </label>
                        <select
                          value={healthcareSupportPreferences}
                          onChange={(e) => {
                            setHealthcareSupportPreferences(e.target.value);
                            clearFieldError('healthcareSupportPreferences');
                          }}
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.healthcareSupportPreferences ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        >
                          <option value="Prenatal Nutrition & Wellness Guidance">Prenatal Nutrition & Wellness Guidance</option>
                          <option value="Antenatal Yoga & Physical Therapy">Antenatal Yoga & Physical Therapy</option>
                          <option value="Maternity Rights & Corporate Benefit Advisory">Maternity Rights & Corporate Benefit Advisory</option>
                          <option value="Clinical Consultations & Hospital Comparison">Clinical Consultations & Hospital Comparison</option>
                        </select>
                        {fieldErrors.healthcareSupportPreferences && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.healthcareSupportPreferences}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          Additional Support Requirements <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={pregnantAdditionalSupport}
                          onChange={(e) => {
                            setPregnantAdditionalSupport(e.target.value);
                            clearFieldError('pregnantAdditionalSupport');
                          }}
                          placeholder="e.g. Guidance on PMMVY government maternity aid, emotional counseling, flexible hours"
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.pregnantAdditionalSupport ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        />
                        {fieldErrors.pregnantAdditionalSupport && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.pregnantAdditionalSupport}
                          </p>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-white border border-[#E9E4E5] text-[11px] text-[#525666] flex items-start gap-2">
                        <span className="text-base">🏥</span>
                        <span>
                          <strong>Hospital details are not requested during signup.</strong> You can explore and register accredited maternity hospitals separately through the <em>Find Hospitals & Healthcare Facilities</em> dashboard section.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* ------------------------------------------------------------- */}
                  {/* CATEGORY 2: WOMEN ON MATERNITY LEAVE MANDATORY FIELDS          */}
                  {/* ------------------------------------------------------------- */}
                  {lifeSituation === 'MATERNITY_LEAVE' && (
                    <div className="space-y-3 p-4 rounded-2xl bg-[#E8F0F8]/30 border border-[#7696B8]/30">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Maternity Leave Start Date <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="date"
                            value={leaveStartDate}
                            onChange={(e) => {
                              setLeaveStartDate(e.target.value);
                              clearFieldError('leaveStartDate');
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.leaveStartDate ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.leaveStartDate && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.leaveStartDate}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Expected Return-to-Work Date <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="date"
                            value={expectedReturnDate}
                            onChange={(e) => {
                              setExpectedReturnDate(e.target.value);
                              clearFieldError('expectedReturnDate');
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.expectedReturnDate ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.expectedReturnDate && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.expectedReturnDate}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          City or Location <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={maternityLocation}
                          onChange={(e) => {
                            setMaternityLocation(e.target.value);
                            clearFieldError('maternityLocation');
                          }}
                          placeholder="e.g. Delhi NCR, Chennai, Kolkata, Pune"
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.maternityLocation ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        />
                        {fieldErrors.maternityLocation && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.maternityLocation}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          Childcare Support Requirements <span className="text-rose-500">*</span>
                        </label>
                        <select
                          value={childcarePreference}
                          onChange={(e) => {
                            setChildcarePreference(e.target.value);
                            clearFieldError('childcarePreference');
                          }}
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.childcarePreference ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        >
                          <option value="Near-office creche & hybrid schedule">Near-office creche & hybrid schedule</option>
                          <option value="Home daycare / certified nanny support">Home daycare / certified nanny support</option>
                          <option value="Flexible part-time gradual re-entry">Flexible part-time gradual re-entry</option>
                          <option value="Fully remote working arrangement">Fully remote working arrangement</option>
                        </select>
                        {fieldErrors.childcarePreference && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.childcarePreference}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          Healthcare and Postpartum Support Preferences <span className="text-rose-500">*</span>
                        </label>
                        <select
                          value={postpartumSupportPreferences}
                          onChange={(e) => {
                            setPostpartumSupportPreferences(e.target.value);
                            clearFieldError('postpartumSupportPreferences');
                          }}
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.postpartumSupportPreferences ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        >
                          <option value="Postpartum Recovery & Mental Health">Postpartum Recovery & Mental Health</option>
                          <option value="Lactation & Infant Care Guidance">Lactation & Infant Care Guidance</option>
                          <option value="Parental Coaching & Stress Management">Parental Coaching & Stress Management</option>
                        </select>
                        {fieldErrors.postpartumSupportPreferences && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.postpartumSupportPreferences}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          Additional Support Requirements <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={maternityAdditionalSupport}
                          onChange={(e) => {
                            setMaternityAdditionalSupport(e.target.value);
                            clearFieldError('maternityAdditionalSupport');
                          }}
                          placeholder="e.g. Legal advice on Maternity Benefit Act 26-week compliance, gradual comeback"
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white transition-colors ${fieldErrors.maternityAdditionalSupport ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        />
                        {fieldErrors.maternityAdditionalSupport && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.maternityAdditionalSupport}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ------------------------------------------------------------- */}
                  {/* CATEGORY 3: WOMEN ON CAREER BREAK MANDATORY FIELDS            */}
                  {/* ------------------------------------------------------------- */}
                  {lifeSituation === 'CAREER_BREAK_RETURN' && (
                    <div className="space-y-3 p-4 rounded-2xl bg-white border border-[#E9E4E5]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Previous Job Title <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={previousRole}
                            onChange={(e) => {
                              setPreviousRole(e.target.value);
                              clearFieldError('previousRole');
                            }}
                            placeholder="e.g. Software Engineer, Financial Analyst"
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.previousRole ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.previousRole && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.previousRole}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Previous Company <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={previousCompany}
                            onChange={(e) => {
                              setPreviousCompany(e.target.value);
                              clearFieldError('previousCompany');
                            }}
                            placeholder="e.g. Infosys, TCS, TechCorp"
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.previousCompany ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.previousCompany && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.previousCompany}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Industry <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={previousIndustry}
                            onChange={(e) => {
                              setPreviousIndustry(e.target.value);
                              clearFieldError('previousIndustry');
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.previousIndustry ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          >
                            <option value="Technology / IT">Technology / IT</option>
                            <option value="Finance & Banking">Finance & Banking</option>
                            <option value="Healthcare & Pharma">Healthcare & Pharma</option>
                            <option value="Education & EdTech">Education & EdTech</option>
                            <option value="Design & Marketing">Design & Marketing</option>
                            <option value="Human Resources">Human Resources</option>
                            <option value="Other">Other</option>
                          </select>
                          {fieldErrors.previousIndustry && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.previousIndustry}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Total Work Experience (Years) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="40"
                            value={yearsExperience}
                            onChange={(e) => {
                              setYearsExperience(e.target.value);
                              clearFieldError('yearsExperience');
                            }}
                            placeholder="e.g. 5"
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.yearsExperience ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.yearsExperience && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.yearsExperience}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Career-Break Start Date <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="date"
                            value={breakStartDate}
                            onChange={(e) => {
                              setBreakStartDate(e.target.value);
                              clearFieldError('breakStartDate');
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.breakStartDate ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.breakStartDate && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.breakStartDate}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Expected Salary <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={expectedSalary}
                            onChange={(e) => {
                              setExpectedSalary(e.target.value);
                              clearFieldError('expectedSalary');
                            }}
                            placeholder="e.g. ₹12,00,000 / year (12 LPA)"
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.expectedSalary ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.expectedSalary && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.expectedSalary}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Primary Reason for Career Break */}
                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          Reason for Career Break <span className="text-rose-500">*</span>
                        </label>
                        <select
                          value={breakReason}
                          onChange={(e) => {
                            setBreakReason(e.target.value);
                            clearFieldError('breakReason');
                          }}
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-white font-medium transition-colors ${fieldErrors.breakReason ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        >
                          {CAREER_BREAK_REASONS.map((reason) => (
                            <option key={reason} value={reason}>
                              {reason}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.breakReason && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.breakReason}
                          </p>
                        )}

                        {breakReason === 'Other' && (
                          <div className="mt-2 animate-fade-in">
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Please specify your reason <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={breakReasonOther}
                              onChange={(e) => {
                                setBreakReasonOther(e.target.value);
                                clearFieldError('breakReasonOther');
                              }}
                              placeholder="e.g. Relocated to another city, family health sabbatical"
                              className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] transition-colors ${fieldErrors.breakReasonOther ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                                }`}
                            />
                            {fieldErrors.breakReasonOther && (
                              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                {fieldErrors.breakReasonOther}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#243B5A] mb-1">
                          Current Skills <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={skills}
                          onChange={(e) => {
                            setSkills(e.target.value);
                            clearFieldError('skills');
                          }}
                          placeholder="e.g. React, JavaScript, Node.js, Project Management, Agile"
                          className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.skills ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                            }`}
                        />
                        {fieldErrors.skills && (
                          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {fieldErrors.skills}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Preferred Job Location <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={preferredLocation}
                            onChange={(e) => {
                              setPreferredLocation(e.target.value);
                              clearFieldError('preferredLocation');
                            }}
                            placeholder="e.g. Bengaluru, Remote, Pune"
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.preferredLocation ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          />
                          {fieldErrors.preferredLocation && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.preferredLocation}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#243B5A] mb-1">
                            Preferred Work Mode <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={workPreference}
                            onChange={(e) => {
                              setWorkPreference(e.target.value as any);
                              clearFieldError('workPreference');
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-1 focus:ring-[#243B5A] bg-[#FFFCFA] transition-colors ${fieldErrors.workPreference ? 'border-rose-400 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#E9E4E5]'
                              }`}
                          >
                            <option value="HYBRID">Hybrid (Flexible office/WFH)</option>
                            <option value="REMOTE">Remote (100% Work from Home)</option>
                            <option value="ONSITE">On-Site Office</option>
                            <option value="FLEXIBLE">Flexible Hours</option>
                          </select>
                          {fieldErrors.workPreference && (
                            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-fade-in">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {fieldErrors.workPreference}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setRegStep(2)}
                      className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA] transition-colors flex items-center gap-1.5"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleValidateStep3()}
                      className="px-6 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
                    >
                      <span>Review & Confirm</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#D58AA0]" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4: REVIEW AND CONFIRM */}
              {regStep === 4 && (
                <form onSubmit={handleFinalSubmit} className="space-y-4 animate-fade-in">
                  <div>
                    <h4 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
                      Step 4: Review & Confirm Registration
                    </h4>
                    <p className="text-[11px] text-[#525666] mt-0.5">
                      Verify your details before completing registration. Your information is securely encrypted and role-protected.
                    </p>
                  </div>

                  {/* Summary Card */}
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-[#E9E4E5]">
                      <div>
                        <div className="text-sm font-bold text-[#243B5A]">{fullName || 'Candidate'}</div>
                        <div className="text-xs text-[#525666]">{email} • {phone}</div>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30">
                        {role === 'EMPLOYER'
                          ? 'Recruiting Partner'
                          : lifeSituation === 'PREGNANT'
                            ? 'Pregnant Women'
                            : lifeSituation === 'MATERNITY_LEAVE'
                              ? 'Women on Maternity Leave'
                              : 'Women on Career Break'}
                      </span>
                    </div>

                    {role === 'RETURNER' && (
                      <div className="space-y-1.5 text-xs">
                        {lifeSituation === 'PREGNANT' && (
                          <>
                            <div className="flex justify-between text-[#525666]">
                              <span>Pregnancy Stage:</span>
                              <span className="font-semibold text-[#243B5A]">{pregnancyStage}</span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Due Date:</span>
                              <span className="font-semibold text-[#243B5A]">{expectedDeliveryDate}</span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Location:</span>
                              <span className="font-semibold text-[#243B5A]">{pregnantLocation}</span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Support Focus:</span>
                              <span className="font-semibold text-[#243B5A] truncate max-w-[200px]">{healthcareSupportPreferences}</span>
                            </div>
                          </>
                        )}

                        {lifeSituation === 'MATERNITY_LEAVE' && (
                          <>
                            <div className="flex justify-between text-[#525666]">
                              <span>Leave Started:</span>
                              <span className="font-semibold text-[#243B5A]">{leaveStartDate}</span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Expected Return:</span>
                              <span className="font-semibold text-[#243B5A]">{expectedReturnDate}</span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Location:</span>
                              <span className="font-semibold text-[#243B5A]">{maternityLocation}</span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Childcare Preference:</span>
                              <span className="font-semibold text-[#243B5A] truncate max-w-[200px]">{childcarePreference}</span>
                            </div>
                          </>
                        )}

                        {lifeSituation === 'CAREER_BREAK_RETURN' && (
                          <>
                            <div className="flex justify-between text-[#525666]">
                              <span>Primary Break Reason:</span>
                              <span className="font-semibold text-[#243B5A]">{breakReason === 'Other' && breakReasonOther ? breakReasonOther : breakReason}</span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Prior Role / Company:</span>
                              <span className="font-semibold text-[#243B5A]">
                                {previousRole} @ {previousCompany}
                              </span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Experience & Industry:</span>
                              <span className="font-semibold text-[#243B5A]">
                                {yearsExperience} Years • {previousIndustry}
                              </span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Expected Salary:</span>
                              <span className="font-semibold text-[#243B5A]">{expectedSalary}</span>
                            </div>
                            <div className="flex justify-between text-[#525666]">
                              <span>Work Preference & Location:</span>
                              <span className="font-semibold text-[#243B5A]">{workPreference} • {preferredLocation}</span>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Consent Checkbox */}
                  <div className="p-3 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/20 flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id="dataConsentCheck"
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                      className="mt-1 w-4 h-4 text-[#243B5A] rounded border-[#E9E4E5] focus:ring-[#D58AA0]"
                    />
                    <label htmlFor="dataConsentCheck" className="text-[11px] text-[#525666] leading-relaxed cursor-pointer">
                      I agree to Career Bridge terms and privacy policies. My sensitive healthcare, leave dates, and personal details are encrypted and protected under role-based access control.
                    </label>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setRegStep(role === 'EMPLOYER' ? 1 : 3)}
                      className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA] transition-colors flex items-center gap-1.5"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Edit</span>
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !consentAccepted}
                      className="px-6 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold uppercase tracking-wider shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {loading ? (
                        <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                      ) : (
                        <>
                          <span>Complete Registration</span>
                          <CheckCircle2 className="w-4 h-4 text-[#A84F70]" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-[#E9E4E5] text-center">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#525666]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Role-Based Access Control • Transparent Data Privacy Protected
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
