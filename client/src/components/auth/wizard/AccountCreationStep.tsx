import React, { useState } from 'react';
import { User, Phone, Mail, Lock, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { OtpVerificationPanel } from '../OtpVerificationPanel';

interface AccountCreationStepProps {
  onAccountCreated: (info: { fullName: string; phone: string; email?: string }) => void;
}

export const AccountCreationStep: React.FC<AccountCreationStepProps> = ({ onAccountCreated }) => {
  const { registerWithMobile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [otpMode, setOtpMode] = useState<'DEMO' | 'SMS' | undefined>(undefined);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [expiresInSeconds, setExpiresInSeconds] = useState(300);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(30);
  const [otpNonce, setOtpNonce] = useState(0);
  const [otpExpired, setOtpExpired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const validateFields = (): string | null => {
    if (fullName.trim().length < 2) {
      return 'Full name is required (at least 2 characters).';
    }
    const digits = phone.replace(/[\s\-()]/g, '').replace(/^\+/, '');
    if (!/^[0-9]{10,15}$/.test(digits)) {
      return 'Please enter a valid 10-digit or international mobile number.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address or leave email blank.';
    }
    if (password.trim() && password.trim().length < 6) {
      return 'Password must be at least 6 characters when provided.';
    }
    return null;
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const validationError = validateFields();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const res = await api.sendOtp(phone.trim(), 'SIGNUP');
      setOtpSent(true);
      setOtpCode('');
      setMaskedPhone(res.maskedPhone || phone.trim());
      setOtpMode(res.otpMode);
      setDemoOtp(res.otpMode === 'DEMO' ? res.demoOtp || null : null);
      setExpiresInSeconds(res.expiresInSeconds ?? 300);
      setResendCooldownSeconds(res.resendCooldownSeconds ?? 30);
      setOtpExpired(false);
      setOtpNonce((n) => n + 1);
      setStatusMessage(res.message || 'Verification code sent to your mobile number.');
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch OTP. Please check your mobile number.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (otpExpired) {
      setError('This OTP has expired. Please resend a new code.');
      return;
    }

    if (!/^[0-9]{6}$/.test(otpCode.trim())) {
      setError('Please enter the 6-digit verification code sent to your mobile number.');
      return;
    }

    setLoading(true);
    try {
      const verifyRes = await api.verifyOtp(phone.trim(), otpCode.trim(), 'SIGNUP');
      if (!verifyRes.verified || !verifyRes.otpVerificationToken) {
        throw new Error('OTP verification failed. Please verify the code and try again.');
      }

      await registerWithMobile({
        fullName: fullName.trim(),
        phone: verifyRes.phone || phone.trim(),
        otpVerificationToken: verifyRes.otpVerificationToken,
        email: email.trim() || undefined,
        password: password.trim() || undefined,
      });

      onAccountCreated({
        fullName: fullName.trim(),
        phone: verifyRes.phone || phone.trim(),
        email: email.trim() || undefined,
      });
    } catch (err: any) {
      setError(err.message || 'Verification or account creation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      <form onSubmit={otpSent ? handleVerifyAndCreate : handleSendOtp} className="space-y-3.5">
        <div>
          <label className="block text-xs font-bold text-[#243B5A] mb-1">
            Full Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              required
              disabled={otpSent}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ananya Sharma"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] disabled:opacity-60"
            />
            <User className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#243B5A] mb-1">
            Mobile Number <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="tel"
              required
              disabled={otpSent}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 9876543210 or +91 9876543210"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] disabled:opacity-60"
            />
            <Phone className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">
              Email Address <span className="text-[10px] font-medium text-[#525666]">(Optional)</span>
            </label>
            <div className="relative">
              <input
                type="email"
                disabled={otpSent}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] disabled:opacity-60"
              />
              <Mail className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">
              Password <span className="text-[10px] font-medium text-[#525666]">(Optional for OTP login)</span>
            </label>
            <div className="relative">
              <input
                type="password"
                disabled={otpSent}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA] disabled:opacity-60"
              />
              <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
            </div>
          </div>
        </div>

        {otpSent && (
          <OtpVerificationPanel
            maskedPhone={maskedPhone}
            otpCode={otpCode}
            onOtpCodeChange={setOtpCode}
            otpMode={otpMode}
            demoOtp={demoOtp}
            expiresInSeconds={expiresInSeconds}
            resendCooldownSeconds={resendCooldownSeconds}
            otpNonce={otpNonce}
            loading={loading}
            onExpiryChange={setOtpExpired}
            onResend={() => handleSendOtp()}
            onEditNumber={() => {
              setOtpSent(false);
              setOtpCode('');
              setDemoOtp(null);
              setOtpMode(undefined);
              setOtpExpired(false);
              setStatusMessage(null);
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
          ) : otpSent ? (
            <>
              <span>Verify OTP & Continue</span>
              <ArrowRight className="w-4 h-4 text-[#A84F70]" />
            </>
          ) : (
            <>
              <span>Send Mobile Verification OTP</span>
              <ArrowRight className="w-4 h-4 text-[#A84F70]" />
            </>
          )}
        </button>
      </form>
    </div>
  );
};
