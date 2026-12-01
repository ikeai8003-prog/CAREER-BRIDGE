import React, { useEffect, useState } from 'react';
import { ShieldCheck, Clock, RefreshCw } from 'lucide-react';

interface OtpVerificationPanelProps {
  maskedPhone: string;
  otpCode: string;
  onOtpCodeChange: (value: string) => void;
  otpMode?: 'DEMO' | 'SMS' | string;
  demoOtp?: string | null;
  expiresInSeconds?: number;
  resendCooldownSeconds?: number;
  otpNonce?: number;
  onResend: () => void;
  onEditNumber: () => void;
  editButtonLabel?: string;
  labelText?: string;
  loading?: boolean;
  onExpiryChange?: (isExpired: boolean) => void;
}

const formatCountdown = (totalSeconds: number): string => {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const OtpVerificationPanel: React.FC<OtpVerificationPanelProps> = ({
  maskedPhone,
  otpCode,
  onOtpCodeChange,
  otpMode,
  demoOtp,
  expiresInSeconds = 300,
  resendCooldownSeconds = 30,
  otpNonce = 0,
  onResend,
  onEditNumber,
  editButtonLabel = 'Edit Number',
  labelText = 'Enter 6-Digit Mobile OTP',
  loading = false,
  onExpiryChange,
}) => {
  const [remainingExpiry, setRemainingExpiry] = useState<number>(Math.max(1, expiresInSeconds));
  const [remainingCooldown, setRemainingCooldown] = useState<number>(Math.max(0, resendCooldownSeconds));

  useEffect(() => {
    setRemainingExpiry(Math.max(1, expiresInSeconds));
    setRemainingCooldown(Math.max(0, resendCooldownSeconds));
    onExpiryChange?.(false);
  }, [otpNonce, expiresInSeconds, resendCooldownSeconds]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemainingExpiry((prev) => {
        const next = Math.max(0, prev - 1);
        if (next === 0 && prev > 0) {
          onExpiryChange?.(true);
        }
        return next;
      });
      setRemainingCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpNonce]);

  const isExpired = remainingExpiry <= 0;
  const showDemoOtp = otpMode === 'DEMO' && Boolean(demoOtp);

  return (
    <div className="p-4 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/40 space-y-3 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#A84F70] shrink-0" />
          <span>
            {labelText} ({maskedPhone})
          </span>
        </label>
        <button
          type="button"
          onClick={onEditNumber}
          className="text-[11px] font-bold text-[#A84F70] hover:underline"
        >
          {editButtonLabel}
        </button>
      </div>

      <input
        type="text"
        inputMode="numeric"
        maxLength={6}
        required
        disabled={loading}
        value={otpCode}
        onChange={(e) => onOtpCodeChange(e.target.value.replace(/[^0-9]/g, ''))}
        placeholder="Enter 6-digit OTP"
        aria-label="Enter 6-digit OTP"
        className="w-full px-4 py-2.5 rounded-xl border border-[#D58AA0] text-sm font-mono tracking-widest text-center bg-white text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#A84F70] disabled:opacity-60"
      />

      {showDemoOtp && (
        <div
          data-testid="demo-otp-box"
          className="p-3 rounded-xl bg-amber-50/90 border-2 border-dashed border-amber-400 text-left space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-700 text-white">
              DEMO OTP
            </span>
            <span
              data-testid="demo-otp-value"
              className="text-base sm:text-lg font-mono font-bold tracking-[0.25em] text-[#243B5A] select-all"
            >
              {demoOtp}
            </span>
          </div>
          <p className="text-[11px] font-medium text-amber-900">
            Demo Mode: Use the OTP displayed above to verify your mobile number.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
        <span
          data-testid="otp-expiry-countdown"
          className={`inline-flex items-center gap-1 font-semibold ${
            isExpired
              ? 'text-rose-700'
              : remainingExpiry <= 60
              ? 'text-amber-700'
              : 'text-[#243B5A]'
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {isExpired ? 'OTP expired. Please resend a new code.' : `Expires in ${formatCountdown(remainingExpiry)}`}
        </span>

        <button
          type="button"
          disabled={loading || remainingCooldown > 0}
          onClick={onResend}
          className="inline-flex items-center gap-1 font-semibold text-[#243B5A] hover:underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed"
        >
          <RefreshCw className="w-3 h-3 shrink-0" />
          <span>
            {remainingCooldown > 0 ? `Resend OTP (${remainingCooldown}s)` : 'Resend OTP'}
          </span>
        </button>
      </div>
    </div>
  );
};
