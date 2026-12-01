import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, Lock, User as UserIcon, ArrowRight, ArrowLeft, AlertCircle, Eye, EyeOff, Sparkles } from 'lucide-react';
import { CareerBridgeLogo } from '../components/layout/CareerBridgeLogo';

interface AdminLoginPageProps {
  onLoginSuccess: () => void;
  onBackToHome?: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  onLoginSuccess,
  onBackToHome,
}) => {
  const { adminLogin, demoLogin } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setError('Please enter your administrator username or email.');
      return;
    }
    if (!password) {
      setError('Please enter your administrator password.');
      return;
    }

    setLoading(true);
    try {
      const user = await adminLogin(cleanUsername, password);
      if (user.role !== 'ADMIN') {
        throw new Error('Access denied: You must have Administrator privileges to enter this dashboard.');
      }
      onLoginSuccess();
    } catch (err: any) {
      setError(err.message || 'Administrator authentication failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoAdmin = async () => {
    setError(null);
    setLoading(true);
    try {
      await demoLogin('ADMIN');
      onLoginSuccess();
    } catch (err: any) {
      setError(err.message || 'Admin demo authentication failed.');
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
          <div className="p-6 sm:p-7 bg-gradient-to-br from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white relative">
            <div className="flex items-center justify-between mb-3">
              <CareerBridgeLogo size="sm" showText={true} showTagline={false} variant="dark" />
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[10px] font-bold text-[#F8E8ED] border border-white/20">
                <ShieldCheck className="w-3.5 h-3.5 text-[#A84F70]" />
                Admin Portal
              </span>
            </div>

            <h2 className="font-playfair text-2xl font-bold tracking-tight text-white">
              Administrator Sign In
            </h2>
            <p className="text-xs text-[#E8F0F8] mt-1.5 leading-relaxed">
              Enter your authorized credentials to access platform governance, user journey audits, and ecosystem controls.
            </p>
          </div>

          {/* Quick Demo Access Bar */}
          <div className="px-6 py-2.5 bg-[#F8E8ED]/40 border-b border-[#E9E4E5] flex items-center justify-between text-xs">
            <span className="text-[11px] font-bold text-[#525666]">
              Quick Demo Access (Elena Rostova):
            </span>
            <button
              type="button"
              onClick={handleQuickDemoAdmin}
              disabled={loading}
              className="px-2.5 py-1 rounded-lg bg-white border border-[#D58AA0]/40 text-[#243B5A] hover:bg-[#F8E8ED] text-[11px] font-bold transition-all shadow-2xs inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3 text-[#A84F70]" />
              <span>1-Click Admin</span>
            </button>
          </div>

          {/* Form Body - Contains ONLY Username & Password */}
          <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5 animate-shake">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* Field 1: Username */}
            <div>
              <label className="block text-xs font-bold text-[#243B5A] uppercase tracking-wider mb-1.5">
                Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#46617E]">
                  <UserIcon className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter admin username or email"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs text-[#292D35] focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] transition-all font-medium"
                />
              </div>
              <p className="text-[10px] text-[#525666] mt-1">
                Authorized administrator ID (e.g. <span className="font-mono text-[#243B5A]">admin.elena@careerbridge.org</span> or <span className="font-mono text-[#243B5A]">admin</span>)
              </p>
            </div>

            {/* Field 2: Password */}
            <div>
              <label className="block text-xs font-bold text-[#243B5A] uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#46617E]">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#E9E4E5] text-xs text-[#292D35] focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] transition-all font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#525666] hover:text-[#243B5A]"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-[#243B5A]/20 transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 disabled:opacity-50"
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

            {/* Security Notice */}
            <div className="pt-3 border-t border-[#E9E4E5] text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#525666]">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Protected Administrative Area</span>
              </div>
              <p className="text-[10px] text-[#525666] leading-relaxed">
                Role-Based Access Control enforced. Non-admin accounts will be automatically rejected. Public registration is disabled.
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

