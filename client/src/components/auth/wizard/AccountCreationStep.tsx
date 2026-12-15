import React, { useState } from 'react';
import { User, Mail, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { OtpVerificationPanel } from '../OtpVerificationPanel';
import { CountryPhoneInput, validateInternationalPhone } from '../CountryPhoneInput';
import { StrongPasswordFields, validateStrongPasswordPair } from '../StrongPasswordFields';

interface AccountCreationStepProps {
  onAccountCreated: (info: { fullName: string; phone: string; email?: string }) => void;
}

export const AccountCreationStep: React.FC<AccountCreationStepProps> = ({ onAccountCreated }) => {
  const { registerWithMobile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [countryIso, setCountryIso] = useState('IN');
  const [phoneCallingCode, setPhoneCallingCode] = useState('+91');
  const [phoneNationalNumber, setPhoneNationalNumber] = useState('');
  const [phoneE164, setPhoneE164] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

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
    const phoneCheck = validateInternationalPhone(phoneNationalNumber, countryIso);
    if (!phoneCheck.isValid) {
      return phoneCheck.error || 'Please enter a valid mobile number.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address or leave email blank.';
    }
    const pwErr = validateStrongPasswordPair(password, confirmPassword);
    if (pwErr) {
      return pwErr;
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

    const phoneCheck = validateInternationalPhone(phoneNationalNumber, countryIso);
    const resolvedE164 = phoneCheck.e164 || phoneE164;

    setLoading(true);
    try {
      const res = await api.sendOtp(resolvedE164, 'SIGNUP', {
        countryIso,
        phoneCountryCode: phoneCheck.callingCode,
        phoneNationalNumber: phoneCheck.nationalDigits,
      });
      setOtpSent(true);
      setOtpCode('');
      setMaskedPhone(res.maskedPhone || resolvedE164);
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

    const phoneCheck = validateInternationalPhone(phoneNationalNumber, countryIso);
    const resolvedE164 = phoneCheck.e164 || phoneE164;

    setLoading(true);
    try {
      const verifyRes = await api.verifyOtp(resolvedE164, otpCode.trim(), 'SIGNUP', {
        countryIso,
        phoneCountryCode: phoneCheck.callingCode,
        phoneNationalNumber: phoneCheck.nationalDigits,
      });
      if (!verifyRes.verified || !verifyRes.otpVerificationToken) {
        throw new Error('OTP verification failed. Please verify the code and try again.');
      }

      await registerWithMobile({
        fullName: fullName.trim(),
        phone: verifyRes.phone || resolvedE164,
        otpVerificationToken: verifyRes.otpVerificationToken,
        email: email.trim() || undefined,
        password,
        confirmPassword,
        countryIso,
        phoneCountryCode: phoneCheck.callingCode,
        phoneNationalNumber: phoneCheck.nationalDigits,
      });

      onAccountCreated({
        fullName: fullName.trim(),
        phone: verifyRes.phone || resolvedE164,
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

        <CountryPhoneInput
          id="signup-wizard-phone"
          label="Mobile Number"
          required
          disabled={otpSent}
          countryIso={countryIso}
          nationalNumber={phoneNationalNumber}
          onChange={(val) => {
            setCountryIso(val.countryIso);
            setPhoneCallingCode(val.callingCode);
            setPhoneNationalNumber(val.nationalNumber);
            setPhoneE164(val.e164);
          }}
        />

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

        <StrongPasswordFields
          password={password}
          confirmPassword={confirmPassword}
          onPasswordChange={setPassword}
          onConfirmPasswordChange={setConfirmPassword}
          disabled={otpSent}
        />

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
