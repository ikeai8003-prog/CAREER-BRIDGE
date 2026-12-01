import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Building2, Lock, User as UserIcon, ArrowRight, ArrowLeft, AlertCircle, Eye, EyeOff, ShieldCheck, CheckCircle2, KeyRound } from 'lucide-react';
import { CareerBridgeLogo } from '../../components/layout/CareerBridgeLogo';

interface HospitalLoginPageProps {
  onLoginSuccess: () => void;
  onBackToHome?: () => void;
}

export const HospitalLoginPage: React.FC<HospitalLoginPageProps> = ({
  onLoginSuccess,
  onBackToHome,
}) => {
  const { hospitalLogin } = useAuth();
  const [step, setStep] = useState<'login' | 'change_password'>('login');
  
  // Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forced password change fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setError('Please enter your hospital administrator or staff username.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await hospitalLogin(cleanUsername, password);
      if (res.mustChangePassword) {
        setCurrentPassword(password);
        setStep('change_password');
        setSuccessMessage('Temporary credentials verified. Please create your permanent password to complete setup.');
      } else {
        onLoginSuccess();
      }
    } catch (err: any) {
      const message = err.message || '';
      if (message.includes('suspended') || message.includes('deactivated') || message.includes('inactive')) {
        setError('This hospital account has been suspended or deactivated by the Platform Administrator. Please reach out to CareerBridge Platform Support.');
      } else {
        setError(message || 'Hospital authentication failed. Please verify your username and temporary password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!currentPassword) {
      setError('Current temporary password is required.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password cannot be identical to the temporary password.');
      return;
    }

    setLoading(true);
    try {
      await api.hospitalChangePassword({
        currentPassword,
        newPassword,
      });
      setSuccessMessage('Password changed successfully! Entering Hospital Portal...');
      setTimeout(() => {
        onLoginSuccess();
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Failed to update hospital password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        {/* Back Link */}
        {onBackToHome && (
          <div className="mb-4">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525666] hover:text-[#243B5A] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Public Platform</span>
            </button>
          </div>
        )}

        {/* Card Container */}
        <div className="bg-white rounded-3xl shadow-xl border border-[#E9E4E5] overflow-hidden">
          {/* Header Banner */}
          <div className="p-6 sm:p-7 bg-gradient-to-br from-[#0F4C5C] via-[#1F3F49] to-[#243B5A] text-white relative">
            <div className="flex items-center justify-between mb-3">
              <CareerBridgeLogo size="sm" showText={true} showTagline={false} variant="dark" />
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[10px] font-bold text-[#E0F2FE] border border-white/20">
                <Building2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                Hospital Portal
              </span>
            </div>

            <h2 className="font-playfair text-2xl font-bold tracking-tight text-white">
              {step === 'login' ? 'Hospital Sign In' : 'Set Permanent Password'}
            </h2>
            <p className="text-xs text-[#E0F2FE] mt-1.5 leading-relaxed">
              {step === 'login'
                ? 'Sign in with your administrator-issued hospital credentials to manage patient care, maternal visits, and clinical records.'
                : 'First-time login security: Create a secure permanent password to protect hospital and patient clinical records.'}
            </p>
          </div>

          {/* Admin Provisioning Notice */}
          <div className="px-6 py-2.5 bg-[#F0FDF4] border-b border-[#DCFCE7] flex items-center gap-2 text-[11px] font-medium text-[#166534]">
            <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
            <span>Admin-Controlled Registration: Hospital accounts are provisioned exclusively by CareerBridge Platform Administrators.</span>
          </div>

          {/* Error / Success Alerts */}
          {error && (
            <div className="mx-6 mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">{error}</div>
            </div>
          )}

          {successMessage && (
            <div className="mx-6 mt-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">{successMessage}</div>
            </div>
          )}

          {/* STEP 1: LOGIN FORM */}
          {step === 'login' && (
            <form onSubmit={handleLoginSubmit} className="p-6 sm:p-7 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#4B4D5A] mb-1.5">
                  Hospital Username or Admin Email
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#525666] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. cloudnine.admin or fortis.admin"
                    autoComplete="username"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF9F9] border border-[#E9E4E5] rounded-xl text-sm text-[#243B5A] placeholder-[#5E6475] focus:outline-none focus:border-[#0F4C5C] focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#4B4D5A]">
                    Password
                  </label>
                  <span className="text-[11px] text-[#525666]">
                    Issued by Platform Admin
                  </span>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#525666] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    required
                    className="w-full pl-10 pr-10 py-2.5 bg-[#FAF9F9] border border-[#E9E4E5] rounded-xl text-sm text-[#243B5A] placeholder-[#5E6475] focus:outline-none focus:border-[#0F4C5C] focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#525666] hover:text-[#4B4D5A]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-[#0F4C5C] to-[#243B5A] hover:from-[#0B3944] hover:to-[#1B2E46] text-white text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <span>Authenticating Hospital...</span>
                ) : (
                  <>
                    <span>Enter Hospital Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center text-xs text-[#525666]">
                Need credentials or account reset?{' '}
                <span className="font-semibold text-[#0F4C5C]">
                  Contact CareerBridge Platform Administrator
                </span>
              </div>
            </form>
          )}

          {/* STEP 2: FORCED FIRST-TIME PASSWORD CHANGE */}
          {step === 'change_password' && (
            <form onSubmit={handlePasswordChangeSubmit} className="p-6 sm:p-7 space-y-4">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>First-Time Login Required:</strong> You are logging in with a temporary password issued by the Admin. Please set your own secure permanent password to continue.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4B4D5A] mb-1.5">
                  Current Temporary Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#525666] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF9F9] border border-[#E9E4E5] rounded-xl text-sm text-[#243B5A] focus:outline-none focus:border-[#0F4C5C] focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4B4D5A] mb-1.5">
                  New Permanent Password (min 6 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#525666] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new strong password"
                    required
                    minLength={6}
                    className="w-full pl-10 pr-10 py-2.5 bg-[#FAF9F9] border border-[#E9E4E5] rounded-xl text-sm text-[#243B5A] focus:outline-none focus:border-[#0F4C5C] focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#525666] hover:text-[#4B4D5A]"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4B4D5A] mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#525666] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    required
                    minLength={6}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF9F9] border border-[#E9E4E5] rounded-xl text-sm text-[#243B5A] focus:outline-none focus:border-[#0F4C5C] focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('login')}
                  className="w-1/3 py-2.5 px-3 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#4B4D5A] hover:bg-[#FAF9F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0F4C5C] to-[#243B5A] hover:from-[#0B3944] hover:to-[#1B2E46] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {loading ? 'Saving...' : 'Set Permanent Password & Enter'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

