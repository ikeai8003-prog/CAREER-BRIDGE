import React, { useState, useMemo } from 'react';
import { Lock, Eye, EyeOff, CheckCircle2, Circle, AlertCircle } from 'lucide-react';

export interface PasswordChecks {
  minLength: boolean;
  uppercase: boolean;
  lowercase: boolean;
  digit: boolean;
  special: boolean;
}

export function evaluatePasswordStrength(password: string): {
  checks: PasswordChecks;
  score: number;
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  isValid: boolean;
  error: string | null;
} {
  const pw = password || '';
  const checks: PasswordChecks = {
    minLength: pw.length >= 8,
    uppercase: /[A-Z]/.test(pw),
    lowercase: /[a-z]/.test(pw),
    digit: /[0-9]/.test(pw),
    special: /[^A-Za-z0-9\s]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const label: 'Weak' | 'Fair' | 'Good' | 'Strong' =
    score <= 2 ? 'Weak' : score === 3 ? 'Fair' : score === 4 ? 'Good' : 'Strong';

  let error: string | null = null;
  if (!pw) {
    error = 'Password is required.';
  } else if (!checks.minLength) {
    error = 'Password must be at least 8 characters long.';
  } else if (!checks.uppercase) {
    error = 'Password must contain at least one uppercase letter.';
  } else if (!checks.lowercase) {
    error = 'Password must contain at least one lowercase letter.';
  } else if (!checks.digit) {
    error = 'Password must contain at least one numeric digit.';
  } else if (!checks.special) {
    error = 'Password must contain at least one special character.';
  }

  return { checks, score, label, isValid: score === 5, error };
}

export function validateStrongPasswordPair(password: string, confirmPassword: string): string | null {
  const res = evaluatePasswordStrength(password);
  if (res.error) return res.error;
  if (!confirmPassword) return 'Please confirm your password.';
  if (password !== confirmPassword) return 'Passwords do not match. Please verify your password.';
  return null;
}

interface StrongPasswordFieldsProps {
  password: string;
  confirmPassword: string;
  onPasswordChange: (val: string) => void;
  onConfirmPasswordChange: (val: string) => void;
  disabled?: boolean;
  passwordError?: string | null;
  confirmError?: string | null;
  passwordLabel?: string;
  confirmLabel?: string;
  focusRingClass?: string;
}

export const StrongPasswordFields: React.FC<StrongPasswordFieldsProps> = ({
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmPasswordChange,
  disabled = false,
  passwordError,
  confirmError,
  passwordLabel = 'Password',
  confirmLabel = 'Confirm Password',
  focusRingClass = 'focus:ring-[#243B5A]',
}) => {
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const evaluation = useMemo(() => evaluatePasswordStrength(password), [password]);
  const mismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const strengthColor =
    evaluation.score <= 2
      ? 'bg-rose-500'
      : evaluation.score === 3
      ? 'bg-amber-500'
      : evaluation.score === 4
      ? 'bg-sky-500'
      : 'bg-emerald-600';

  const ruleItems: { ok: boolean; text: string }[] = [
    { ok: evaluation.checks.minLength, text: '8+ characters' },
    { ok: evaluation.checks.uppercase, text: '1 uppercase (A-Z)' },
    { ok: evaluation.checks.lowercase, text: '1 lowercase (a-z)' },
    { ok: evaluation.checks.digit, text: '1 number (0-9)' },
    { ok: evaluation.checks.special, text: '1 special (!@#$...)' },
  ];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-[#243B5A] mb-1">
            {passwordLabel} <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              required
              disabled={disabled}
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder="Strong password (8+ chars)"
              className={`w-full pl-9 pr-9 py-2 rounded-xl border text-xs bg-[#FFFCFA] focus:ring-2 ${focusRingClass} disabled:opacity-60 ${
                passwordError ? 'border-rose-400 bg-rose-50/20' : 'border-[#E9E4E5]'
              }`}
            />
            <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
            <button
              type="button"
              tabIndex={-1}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-2.5 top-2 text-[#525666] hover:text-[#243B5A]"
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {passwordError && (
            <p className="mt-1 text-[11px] text-rose-600 flex items-center gap-1 font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{passwordError}</span>
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-[#243B5A] mb-1">
            {confirmLabel} <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              required
              disabled={disabled}
              value={confirmPassword}
              onChange={(e) => onConfirmPasswordChange(e.target.value)}
              placeholder="Confirm password"
              className={`w-full pl-9 pr-9 py-2 rounded-xl border text-xs bg-[#FFFCFA] focus:ring-2 ${focusRingClass} disabled:opacity-60 ${
                confirmError || mismatch ? 'border-rose-400 bg-rose-50/20' : 'border-[#E9E4E5]'
              }`}
            />
            <Lock className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
            <button
              type="button"
              tabIndex={-1}
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-2.5 top-2 text-[#525666] hover:text-[#243B5A]"
            >
              {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {(confirmError || mismatch) && (
            <p className="mt-1 text-[11px] text-rose-600 flex items-center gap-1 font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{confirmError || 'Passwords do not match.'}</span>
            </p>
          )}
        </div>
      </div>

      {/* Password Strength Meter & Live Requirements Checklist */}
      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#525666]">Password Strength</span>
          <span
            className={`font-bold ${
              evaluation.score === 5
                ? 'text-emerald-700'
                : evaluation.score >= 3
                ? 'text-amber-700'
                : 'text-rose-600'
            }`}
          >
            {password ? evaluation.label : 'Required'}
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${strengthColor}`}
            style={{ width: `${(evaluation.score / 5) * 100}%` }}
          />
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {ruleItems.map((rule) => (
            <span
              key={rule.text}
              className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                rule.ok ? 'text-emerald-700' : 'text-[#525666]'
              }`}
            >
              {rule.ok ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="w-3 h-3 text-slate-400 shrink-0" />
              )}
              <span>{rule.text}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
