import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, FileUp, Loader2, ShieldCheck } from 'lucide-react';
import api from '../../services/api';

/**
 * Hospital onboarding (8 steps). Steps 1-6 are filled by the hospital; 7-8 are Career Bridge's review and activation.
 * The server keeps every hospital feature locked until an admin verifies the application.
 */
const STEPS = ['Registration', 'Verify contact', 'Documents', 'Hospital details', 'Admin account', 'Submit', 'Verification', 'Activation'];
const MAX_FILE = 2 * 1024 * 1024;
const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

type Form = Record<string, string>;
const EMPTY: Form = {
  hospitalName: '', registrationNumber: '', facilityType: 'HOSPITAL', email: '', phone: '', otp: '',
  location: '', city: '', state: '', specialties: '', emergencyPhone: '',
  contactPersonName: '', username: '', password: '', confirmPassword: '',
};

const Field: React.FC<{ label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; hint?: string; autoComplete?: string }> =
  ({ label, value, onChange, type = 'text', placeholder, hint, autoComplete }) => (
    <label className="block">
      <span className="block text-sm font-semibold text-[#243B5A] mb-1">{label}</span>
      <input type={type} value={value} placeholder={placeholder} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2D8DD] bg-white text-base text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#A84F70]/30" />
      {hint && <span className="block text-xs text-[#5E6472] mt-1">{hint}</span>}
    </label>
  );

export const HospitalOnboardingWizard: React.FC<{ onBack: () => void; onSignIn: () => void }> = ({ onBack, onSignIn }) => {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Form>(EMPTY);
  const [cert, setCert] = useState<{ name: string; data: string } | null>(null);
  const [docs, setDocs] = useState<{ name: string; data: string } | null>(null);
  const [otpSent, setOtpSent] = useState<{ demo?: string } | null>(null);
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [certify, setCertify] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: string) => (v: string) => { setF((p) => ({ ...p, [k]: v })); setError(null); if (k === 'phone') { setOtpToken(null); setOtpSent(null); } };

  const readFile = (file: File | undefined, save: (x: { name: string; data: string }) => void) => {
    if (!file) return;
    if (!FILE_TYPES.includes(file.type)) { setError('Please upload a PDF, JPG or PNG file.'); return; }
    if (file.size > MAX_FILE) { setError('Each file must be 2 MB or smaller.'); return; }
    const r = new FileReader();
    r.onload = () => save({ name: file.name, data: String(r.result) });
    r.readAsDataURL(file);
  };

  const check = (): string | null => {
    const digits = f.phone.replace(/\D/g, '');
    switch (step) {
      case 0: return !f.hospitalName.trim() ? 'Enter the hospital name.' : !f.registrationNumber.trim() ? 'Enter the registration number.' : null;
      case 1: return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email) ? 'Enter a valid official email.' : digits.length < 10 ? 'Enter a valid phone number.' : !otpToken ? 'Verify the phone number with the OTP.' : null;
      case 2: return !cert ? 'Upload the hospital registration certificate.' : null;
      case 3: return !f.location.trim() || !f.city.trim() || !f.state.trim() ? 'Enter the address, city and state.' : null;
      case 4: return !f.contactPersonName.trim() ? 'Enter the administrator name.'
        : f.username.trim().length < 3 ? 'Username must be at least 3 characters.'
        : f.password.length < 8 ? 'Password must be at least 8 characters.'
        : f.password !== f.confirmPassword ? 'Passwords do not match.' : null;
      default: return null;
    }
  };

  const next = () => { const e = check(); if (e) setError(e); else { setError(null); setStep((s) => s + 1); } };

  const sendOtp = async () => {
    if (f.phone.replace(/\D/g, '').length < 10) { setError('Enter a valid phone number.'); return; }
    setBusy(true); setError(null);
    try { const r: any = await api.sendOtp(f.phone, 'SIGNUP'); setOtpSent({ demo: r.demoOtp }); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const verifyOtp = async () => {
    setBusy(true); setError(null);
    try { const r: any = await api.verifyOtp(f.phone, f.otp.trim(), 'SIGNUP'); setOtpToken(r.otpVerificationToken); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const submit = async () => {
    if (!certify) { setError('Please confirm the documents are genuine.'); return; }
    setBusy(true); setError(null);
    try {
      await api.registerHospitalAccount({
        hospitalName: f.hospitalName.trim(), registrationNumber: f.registrationNumber.trim(), facilityType: f.facilityType,
        email: f.email.trim(), phone: f.phone.trim(), location: f.location.trim(), city: f.city.trim(), state: f.state.trim(),
        specialties: f.specialties.trim() || undefined, emergencyPhone: f.emergencyPhone.trim() || undefined,
        contactPersonName: f.contactPersonName.trim(), fullName: f.contactPersonName.trim(), username: f.username.trim(),
        password: f.password, confirmPassword: f.confirmPassword,
        registrationCertificateUrl: cert!.data, verificationDocumentsUrl: docs?.data,
        otpVerificationToken: otpToken,
      } as any);
      setStep(6);
    } catch (e: any) { setError(e.message || 'Could not submit the application.'); } finally { setBusy(false); }
  };

  const shown = Math.min(step, 5);
  return (
    <div className="space-y-5">
      {/* progress */}
      <div>
        <div className="flex justify-between text-xs font-semibold text-[#5E6472] mb-2">
          <span>Step {Math.min(step + 1, 8)} of 8 · {STEPS[step]}</span>
          {step < 6 && <button type="button" onClick={onBack} className="text-[#A84F70]">Cancel</button>}
        </div>
        <div className="grid grid-cols-8 gap-1" aria-hidden="true">
          {STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full transition-colors duration-300 ${i <= step ? 'bg-[#A84F70]' : 'bg-[#EADFE4]'}`} />)}
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>}

      {step === 0 && (
        <div className="space-y-4 cb-step-in">
          <Field label="Hospital name" value={f.hospitalName} onChange={set('hospitalName')} placeholder="e.g. Sunrise Maternity Hospital" />
          <Field label="Registration number" value={f.registrationNumber} onChange={set('registrationNumber')} hint="As shown on your state registration certificate." />
          <label className="block">
            <span className="block text-sm font-semibold text-[#243B5A] mb-1">Facility type</span>
            <select value={f.facilityType} onChange={(e) => set('facilityType')(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2D8DD] bg-white text-base">
              <option value="HOSPITAL">Hospital</option><option value="MATERNITY_CENTER">Maternity centre</option><option value="CLINIC">Clinic</option>
            </select>
          </label>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4 cb-step-in">
          <Field label="Official email" type="email" value={f.email} onChange={set('email')} autoComplete="email" />
          <div className="flex gap-2 items-end">
            <div className="flex-1"><Field label="Contact phone" type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="+91 98765 43210" /></div>
            <button type="button" onClick={sendOtp} disabled={busy || !!otpToken} className="min-h-[44px] px-4 rounded-xl border border-[#243B5A] text-[#243B5A] text-sm font-semibold disabled:opacity-50">
              {otpSent ? 'Resend' : 'Send OTP'}
            </button>
          </div>
          {otpSent && !otpToken && (
            <div className="flex gap-2 items-end">
              <div className="flex-1"><Field label="6-digit OTP" value={f.otp} onChange={set('otp')} autoComplete="one-time-code"
                hint={otpSent.demo ? `Demo mode code: ${otpSent.demo}` : 'Sent by SMS. Valid for 5 minutes.'} /></div>
              <button type="button" onClick={verifyOtp} disabled={busy || f.otp.trim().length !== 6} className="min-h-[44px] px-4 rounded-xl bg-[#243B5A] text-white text-sm font-semibold disabled:opacity-50">Verify</button>
            </div>
          )}
          {otpToken && <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Phone verified</p>}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3 cb-step-in">
          {[['Registration certificate (required)', cert, setCert], ['Other documents (optional): licence, NABH accreditation', docs, setDocs]].map(([label, val, save]: any) => (
            <label key={label} className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-[#D9C7CF] bg-white cursor-pointer hover:border-[#A84F70]">
              <FileUp className="w-5 h-5 text-[#A84F70] shrink-0" />
              <span className="flex-1 text-sm"><span className="block font-semibold text-[#243B5A]">{label}</span>
                <span className="block text-xs text-[#5E6472]">{val ? `✓ ${val.name}` : 'PDF, JPG or PNG, up to 2 MB'}</span></span>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => readFile(e.target.files?.[0], save)} />
            </label>
          ))}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4 cb-step-in">
          <Field label="Address" value={f.location} onChange={set('location')} autoComplete="street-address" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="City" value={f.city} onChange={set('city')} autoComplete="address-level2" />
            <Field label="State" value={f.state} onChange={set('state')} autoComplete="address-level1" />
          </div>
          <Field label="Specialities (optional)" value={f.specialties} onChange={set('specialties')} placeholder="Obstetrics, NICU, Lactation support" />
          <Field label="Emergency phone (optional)" type="tel" value={f.emergencyPhone} onChange={set('emergencyPhone')} />
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4 cb-step-in">
          <Field label="Administrator full name" value={f.contactPersonName} onChange={set('contactPersonName')} autoComplete="name" />
          <Field label="Username" value={f.username} onChange={set('username')} autoComplete="username" />
          <Field label="Password" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" hint="At least 8 characters." />
          <Field label="Confirm password" type="password" value={f.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" />
        </div>
      )}

      {step === 5 && (
        <div className="space-y-4 cb-step-in">
          <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-2 text-sm bg-white rounded-xl border border-[#EADFE4] p-4">
            {[['Hospital', f.hospitalName], ['Registration no.', f.registrationNumber], ['Email', f.email], ['Phone', `${f.phone} ✓`],
              ['Address', `${f.location}, ${f.city}, ${f.state}`], ['Documents', [cert?.name, docs?.name].filter(Boolean).join(', ')], ['Administrator', `${f.contactPersonName} (${f.username})`]]
              .map(([k, v]) => <React.Fragment key={k}><dt className="text-[#5E6472]">{k}</dt><dd className="font-semibold text-[#243B5A] break-words">{v}</dd></React.Fragment>)}
          </dl>
          <label className="flex items-start gap-3 text-sm text-[#243B5A]">
            <input type="checkbox" checked={certify} onChange={(e) => setCertify(e.target.checked)} className="mt-1 w-4 h-4" />
            I confirm these details and documents are genuine and I am authorised to register this hospital.
          </label>
        </div>
      )}

      {step >= 6 && (
        <div className="text-center space-y-4 cb-step-in">
          <ShieldCheck className="w-12 h-12 mx-auto text-[#A84F70]" />
          <h3 className="text-lg font-bold text-[#243B5A]">Application submitted</h3>
          <ol className="text-left space-y-3 max-w-sm mx-auto">
            {[['Application received', true], ['Career Bridge verification', false], ['Hospital activation', false]].map(([t, done]: any, i) => (
              <li key={t} className="flex items-center gap-3 text-sm">
                {done ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <Clock className={`w-5 h-5 ${i === 1 ? 'text-[#A84F70] animate-pulse' : 'text-[#B9AEB4]'}`} />}
                <span className={done ? 'font-semibold text-[#243B5A]' : 'text-[#5E6472]'}>{t}</span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-[#5E6472]">Our team checks your documents, usually within 2 working days. You will get an email when your hospital is activated. Until then, hospital features stay locked.</p>
          <button type="button" onClick={onSignIn} className="min-h-[44px] px-6 rounded-xl bg-[#243B5A] text-white font-semibold">Go to sign in</button>
        </div>
      )}

      {step < 6 && (
        <div className="flex justify-between pt-2">
          <button type="button" onClick={() => (step === 0 ? onBack() : setStep(step - 1))} className="min-h-[44px] px-4 rounded-xl border border-[#E2D8DD] text-sm font-semibold text-[#243B5A] inline-flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          {step < 5 ? (
            <button type="button" onClick={next} className="min-h-[44px] px-5 rounded-xl bg-[#243B5A] text-white text-sm font-semibold inline-flex items-center gap-1">
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={busy} className="min-h-[44px] px-5 rounded-xl bg-[#A84F70] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60">
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting…</> : 'Submit application'}
            </button>
          )}
        </div>
      )}
      <span className="sr-only" aria-live="polite">{STEPS[shown]}</span>
    </div>
  );
};
