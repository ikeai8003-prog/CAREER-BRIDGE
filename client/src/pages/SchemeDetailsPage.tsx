import React, { useEffect, useState } from 'react';
import { GovernmentScheme } from '../types';
import api from '../services/api';
import {
  ArrowLeft,
  Landmark,
  ShieldCheck,
  Calendar,
  FileText,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Clock,
  Phone,
  Sparkles,
  Building2,
  Baby,
  Scale,
  Briefcase,
  GraduationCap,
  Save,
  Check,
  Info,
  Loader2,
} from 'lucide-react';

interface SchemeDetailsPageProps {
  schemeId: string | null;
  onNavigate: (tab: string) => void;
}

export const SchemeDetailsPage: React.FC<SchemeDetailsPageProps> = ({
  schemeId,
  onNavigate,
}) => {
  const [scheme, setScheme] = useState<GovernmentScheme | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Status tracking state
  const [appStatus, setAppStatus] = useState<string>('NOT_APPLIED');
  const [appNotes, setAppNotes] = useState<string>('');
  const [appliedDate, setAppliedDate] = useState<string>('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusSuccessMsg, setStatusSuccessMsg] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchScheme = async () => {
      if (!schemeId) {
        setError('No scheme selected.');
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        setError(null);
        const res: any = await api.getSchemeById(schemeId);
        if (isMounted) {
          const schemeObj = res?.scheme || (res?.id ? res : null);
          if (schemeObj) {
            setScheme(schemeObj);
            setAppStatus(schemeObj.applicationStatus || 'NOT_APPLIED');
            setAppNotes(schemeObj.userNotes || '');
            setAppliedDate(schemeObj.appliedDate || '');
          } else {
            setError('Scheme not found.');
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || 'Failed to load government scheme details.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchScheme();
    return () => {
      isMounted = false;
    };
  }, [schemeId]);

  const handleApplyNow = async () => {
    if (!scheme?.applicationAvailable || !scheme?.applicationUrl) return;

    try {
      setApplying(true);
      const res = await api.recordSchemeApplyClick(scheme.id);
      if (res?.status) {
        setAppStatus(res.status);
      }
      window.open(scheme.applicationUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      console.error('Failed to record apply click:', err);
      if (scheme.applicationUrl) {
        window.open(scheme.applicationUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setApplying(false);
    }
  };

  const handleOfficialWebsite = () => {
    if (scheme?.officialUrl) {
      window.open(scheme.officialUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleSaveStatus = async (newStatus: string) => {
    if (!scheme) return;
    try {
      setSavingStatus(true);
      setStatusSuccessMsg(null);
      await api.updateSchemeApplicationStatus(scheme.id, newStatus, appNotes, appliedDate);
      setAppStatus(newStatus);
      setStatusSuccessMsg(`Application status updated to ${newStatus.replace('_', ' ')}.`);
      setTimeout(() => setStatusSuccessMsg(null), 3500);
    } catch (err: any) {
      alert(err?.message || 'Failed to update application status.');
    } finally {
      setSavingStatus(false);
    }
  };

  const [singleEligibilityResult, setSingleEligibilityResult] = useState<any | null>(null);
  const [singleEligibilityAnswers, setSingleEligibilityAnswers] = useState<Record<string, any>>({});
  const [checkingSingleEligibility, setCheckingSingleEligibility] = useState(false);

  const handleCheckThisSchemeEligibility = async () => {
    if (!scheme) return;
    setCheckingSingleEligibility(true);
    try {
      const res = await api.checkSingleSchemeEligibility(scheme.id, singleEligibilityAnswers);
      setSingleEligibilityResult(res);
    } catch (err: any) {
      alert(err?.message || 'Unable to verify scheme eligibility right now.');
    } finally {
      setCheckingSingleEligibility(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] py-16 space-y-3">
        <Loader2 className="w-8 h-8 text-[#0F766E] animate-spin" />
        <p className="text-xs font-semibold text-[#525666]">Loading verified scheme details...</p>
      </div>
    );
  }

  if (error || !scheme) {
    return (
      <div className="p-8 rounded-3xl bg-white border border-[#E7E5E4] max-w-xl mx-auto my-12 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-[#243B5A]">Government Scheme Details</h2>
        <p className="text-xs text-[#525666]">{error || 'Requested scheme details are unavailable.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
        >
          Return to Financial Planning
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-16 font-sans">
      {/* Breadcrumb Back Button */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-[#E7E5E4] text-xs font-bold text-[#243B5A] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Financial Planning</span>
        </button>

        <div className="flex items-center gap-2 text-[11px] text-[#525666]">
          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
          <span>Verified on {scheme.lastVerifiedDate || '2026-11-15'}</span>
        </div>
      </div>

      {/* Hero Banner with Nordic Calm Palette */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#0F766E] text-white shadow-xl space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md text-[#E0F2FE]">
            <Landmark className="w-3.5 h-3.5 text-[#E0F2FE]" />
            <span>{scheme.category.replace(/_/g, ' ')}</span>
          </span>
          <span className="px-2.5 py-0.5 rounded-md bg-white/20 text-xs font-bold text-white">
            {scheme.level} Scheme
          </span>
        </div>

        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {scheme.name}
          </h1>
          <p className="mt-1 text-sm text-[#E0F2FE]">
            {scheme.shortName} • {scheme.ministry}
          </p>
        </div>

        <p className="text-xs sm:text-sm text-[#F0FDF4] max-w-3xl leading-relaxed">
          {scheme.description}
        </p>

        {/* Source and Verification Pill */}
        <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#E0F2FE]/90">
          <div>
            <strong>Official Source:</strong> {scheme.officialSource || scheme.ministry}
          </div>
          {scheme.helplinePhone && (
            <div className="flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-emerald-300" />
              <span>Toll-Free / Helpline: {scheme.helplinePhone}</span>
            </div>
          )}
        </div>
      </div>

      {/* Grid: Details Left, Action & Application Tracking Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Comprehensive Scheme Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Benefit Highlight Box */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-[#0F766E] uppercase tracking-wider">
                  Direct Government Entitlement
                </span>
                <h3 className="font-serif text-xl font-bold text-[#243B5A] mt-0.5">
                  {scheme.benefitAmount}
                </h3>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-[#E0F2FE] text-[#0369A1] font-bold text-xs border border-[#BAE6FD]">
                {scheme.benefitType}
              </span>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E7E5E4]">
              <h4 className="text-xs font-bold text-[#243B5A]">Key Available Benefits:</h4>
              <ul className="space-y-2 text-xs text-[#52525B]">
                {(scheme.keyBenefits || []).map((benefit, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Eligibility Criteria */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0F766E]" />
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                Eligibility Criteria
              </h3>
            </div>

            <ul className="space-y-2.5 text-xs text-[#52525B]">
              {(scheme.eligibilityCriteria || []).map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 p-3 rounded-2xl bg-stone-50 border border-stone-100">
                  <Check className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
              <div className="p-3 rounded-2xl bg-[#E0F2FE]/30 border border-[#BAE6FD]/40">
                <span className="text-[10px] text-[#525666] block font-semibold">Break Duration Criteria</span>
                <span className="font-bold text-[#0369A1]">{scheme.breakDurationAllowed || 'Flexible'}</span>
              </div>
              <div className="p-3 rounded-2xl bg-[#E0F2FE]/30 border border-[#BAE6FD]/40">
                <span className="text-[10px] text-[#525666] block font-semibold">Age Bracket</span>
                <span className="font-bold text-[#0369A1]">{scheme.ageCriteria || 'All Working Ages'}</span>
              </div>
            </div>
          </div>

          {/* Required Documents Checklist */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#0F766E]" />
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                Required Documents Checklist
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {(scheme.requiredDocuments || []).map((doc, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-white border border-[#E7E5E4] flex items-center gap-2.5 shadow-2xs"
                >
                  <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-medium text-[#243B5A]">{doc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Step-by-Step Application Instructions */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">
              Step-by-Step Application Instructions
            </h3>

            <div className="space-y-3 text-xs">
              {(scheme.applicationSteps || scheme.applicationInstructions || []).map((step, idx) => (
                <div key={idx} className="flex items-start gap-3 p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
                  <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white font-bold flex items-center justify-center shrink-0 text-xs">
                    {idx + 1}
                  </span>
                  <p className="text-[#243B5A] font-medium leading-relaxed mt-0.5">{step}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Apply Actions & Status Tracker */}
        <div className="space-y-6">
          {/* Dynamic Backend Eligibility Check Card */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-base font-bold text-[#243B5A]">
                Eligibility Check
              </h3>
              {singleEligibilityResult && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    singleEligibilityResult.eligibilityStatus === 'ELIGIBLE'
                      ? 'bg-emerald-100 text-emerald-800'
                      : singleEligibilityResult.eligibilityStatus === 'ADDITIONAL_INFORMATION_REQUIRED'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {String(singleEligibilityResult.eligibilityStatus).replace(/_/g, ' ')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#525666]">
              Uses your saved CareerBridge profile first and requests only missing fields for this scheme.
            </p>

            {singleEligibilityResult?.missingFields?.length > 0 && (
              <div className="space-y-2 p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="font-bold text-amber-900">Additional Information Required</div>
                {singleEligibilityResult.missingFields.map((mf: any) => (
                  <div key={mf.key}>
                    <label className="block font-semibold text-[#243B5A] mb-1">{mf.label}</label>
                    {mf.type === 'boolean' ? (
                      <select
                        value={String(singleEligibilityAnswers[mf.key] ?? '')}
                        onChange={(e) =>
                          setSingleEligibilityAnswers((prev) => ({ ...prev, [mf.key]: e.target.value === 'true' }))
                        }
                        className="w-full p-2 rounded-lg border border-amber-300 bg-white"
                      >
                        <option value="">Select Yes / No</option>
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    ) : (
                      <input
                        type={mf.type === 'number' ? 'number' : 'text'}
                        value={singleEligibilityAnswers[mf.key] ?? ''}
                        onChange={(e) =>
                          setSingleEligibilityAnswers((prev) => ({
                            ...prev,
                            [mf.key]: mf.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value,
                          }))
                        }
                        className="w-full p-2 rounded-lg border border-amber-300 bg-white"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {singleEligibilityResult && (
              <div className="space-y-1.5 text-[11px]">
                <div className="font-semibold text-[#243B5A]">{singleEligibilityResult.reason}</div>
                {singleEligibilityResult.matchedCriteria?.map((mc: string, idx: number) => (
                  <div key={idx} className="text-emerald-700">✓ {mc}</div>
                ))}
                {singleEligibilityResult.failedCriteria?.map((fc: string, idx: number) => (
                  <div key={idx} className="text-rose-700">✕ {fc}</div>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={checkingSingleEligibility}
              onClick={handleCheckThisSchemeEligibility}
              className="w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs disabled:opacity-50"
            >
              {checkingSingleEligibility ? 'Evaluating...' : 'Check My Eligibility for This Scheme'}
            </button>
          </div>

          {/* Action Box: Apply Now & Official Site */}
          <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4 sticky top-6">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                Official Scheme Redirection
              </h3>
              <p className="text-xs text-[#525666] mt-1">
                Verified government destinations. Never guesswork or third-party intermediaries.
              </p>
            </div>

            {/* Apply Now Button */}
            {scheme.applicationAvailable && scheme.applicationUrl ? (
              <button
                type="button"
                disabled={applying}
                onClick={handleApplyNow}
                className="w-full py-3.5 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{applying ? 'Opening...' : 'Apply Now on Official Portal'}</span>
                <ExternalLink className="w-4 h-4" />
              </button>
            ) : (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                <div className="font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-700" />
                  <span>Application link currently unavailable</span>
                </div>
                <p className="text-amber-800 text-[11px] leading-relaxed">
                  This statutory scheme or entitlement is claimed directly through your employer HR department or local Anganwadi/district office.
                </p>
              </div>
            )}

            {/* Official Website Button */}
            <button
              type="button"
              onClick={handleOfficialWebsite}
              className="w-full py-3 px-4 rounded-2xl bg-[#E0F2FE]/60 hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <span>View Official Scheme Information</span>
              <ExternalLink className="w-4 h-4" />
            </button>

            {/* Application Tracking Module */}
            <div className="pt-4 border-t border-[#E7E5E4] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#243B5A]">Your Application Status</h4>
                <span className="text-[10px] text-[#525666]">Tracked for your profile</span>
              </div>

              {/* Status Segmented Buttons */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(['NOT_APPLIED', 'APPLIED', 'APPROVED', 'REJECTED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={savingStatus}
                    onClick={() => handleSaveStatus(st)}
                    className={`p-2.5 rounded-xl font-bold text-[11px] border transition-all text-center ${
                      appStatus === st
                        ? st === 'APPROVED'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : st === 'APPLIED'
                          ? 'bg-amber-700 text-white border-amber-700 shadow-xs'
                          : st === 'REJECTED'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                          : 'bg-[#243B5A] text-white border-[#243B5A] shadow-xs'
                        : 'bg-stone-50 hover:bg-stone-100 text-[#52525B] border-stone-200'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>

              {statusSuccessMsg && (
                <div className="text-[11px] text-emerald-700 bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 flex items-center gap-1.5 animate-fade-in font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{statusSuccessMsg}</span>
                </div>
              )}

              {/* Notes Input */}
              <div className="space-y-1.5 pt-1">
                <label className="block text-[11px] font-bold text-[#243B5A]">
                  Personal Application Notes:
                </label>
                <textarea
                  rows={2}
                  value={appNotes}
                  onChange={(e) => setAppNotes(e.target.value)}
                  placeholder="e.g. Submitted Form 1A with Cloudnine MCP Card. Awaiting OTP."
                  className="w-full px-3 py-2 rounded-xl border border-[#E7E5E4] text-xs text-[#243B5A] focus:outline-none focus:border-[#0F766E]"
                />
                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={() => handleSaveStatus(appStatus)}
                  className="w-full py-2 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-700 text-xs font-bold transition-colors flex items-center justify-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingStatus ? 'Saving...' : 'Save Notes'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
