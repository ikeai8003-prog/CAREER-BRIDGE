import { clearOnboardingDraft, loadOnboardingDraft, saveOnboardingDraft } from './onboardingDraft';
import React, { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import api from '../../../services/api';
import { LifeSituation } from '../../../types';
import { AccountCreationStep } from './AccountCreationStep';
import { LifeSituationStep } from './LifeSituationStep';
import { SupportRequirementsStep } from './SupportRequirementsStep';
import { BasicPreferencesStep } from './BasicPreferencesStep';
import { SignupReviewStep } from './SignupReviewStep';

interface SignupWizardProps {
  initialStep?: number;
  onCompleted: () => void;
}

export const SignupWizard: React.FC<SignupWizardProps> = ({
  initialStep = 1,
  onCompleted,
}) => {
  const { user, refreshUser, refreshDashboard } = useAuth();
  // Answers are only pre-filled from a COMPLETED profile or the user's own unfinished draft; nothing is guessed.
  const done = !!(user?.profile as any)?.onboardingCompleted;
  const draft = React.useMemo(() => loadOnboardingDraft(user?.id), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [step, setStep] = useState<number>(draft && initialStep > 1 ? Math.max(initialStep, draft.step) : initialStep);
  const [accountInfo, setAccountInfo] = useState<{ fullName: string; phone?: string | null; email?: string | null }>({
    fullName: user?.profile?.fullName || '',
    phone: user?.phone || user?.profile?.phone || '',
    email: user?.email || '',
  });

  const [lifeSituation, setLifeSituation] = useState<LifeSituation | ''>(
    draft?.lifeSituation ?? (done ? (user?.profile?.lifeSituation as LifeSituation) : '') ?? ''
  );
  const [pregnancyStage, setPregnancyStage] = useState(draft?.pregnancyStage ?? user?.profile?.pregnancyStage ?? '');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(draft?.expectedDeliveryDate ?? user?.profile?.expectedDeliveryDate ?? '');
  const [leaveStartDate, setLeaveStartDate] = useState(draft?.leaveStartDate ?? user?.profile?.leaveStartDate ?? '');
  const [expectedReturnDate, setExpectedReturnDate] = useState(draft?.expectedReturnDate ?? user?.profile?.expectedReturnDate ?? '');

  const [selectedNeeds, setSelectedNeeds] = useState<string[]>(draft?.selectedNeeds ?? []);
  const [location, setLocation] = useState(draft?.location ?? user?.profile?.preferredLocation ?? '');
  const [education, setEducation] = useState(draft?.education ?? user?.profile?.education ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState(user?.profile?.preferredLanguage || 'en');
  const [workPreference, setWorkPreference] = useState<string>(draft?.workPreference ?? (done ? user?.profile?.workPreference || '' : ''));
  const [mainGoal, setMainGoal] = useState(draft?.mainGoal ?? user?.profile?.careerGoals ?? '');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setAccountInfo({
        fullName: user.profile?.fullName || 'CareerBridge Member',
        phone: user.phone || user.profile?.phone || '',
        email: user.email || '',
      });
    }
  }, [user]);

  // Save progress after every change (on this device only; sent to the server after consent in step 5).
  useEffect(() => {
    if (!user?.id || step < 2) return;
    saveOnboardingDraft(user.id, {
      step, lifeSituation, pregnancyStage, expectedDeliveryDate, leaveStartDate, expectedReturnDate,
      selectedNeeds, location, education, workPreference, mainGoal,
    });
  }, [user?.id, step, lifeSituation, pregnancyStage, expectedDeliveryDate, leaveStartDate, expectedReturnDate,
    selectedNeeds, location, education, workPreference, mainGoal]);

  const handleToggleNeed = (id: string) => {
    setError(null);
    setSelectedNeeds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleNext = () => {
    setError(null);
    if (step === 2 && !lifeSituation) {
      setError('Please select one primary option describing your current situation.');
      return;
    }
    if (step === 3 && selectedNeeds.length === 0) {
      setError('Please select at least one support requirement to personalize your dashboard and sidebar.');
      return;
    }
    if (step === 4) {
      if (!location.trim()) {
        setError('Please enter or choose your current city / location.');
        return;
      }
      if (!education) {
        setError('Please select your highest education level.');
        return;
      }
      if (!workPreference) {
        setError('Please select your preferred work mode.');
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  };

  const handleComplete = async () => {
    setError(null);
    if (!privacyAccepted || !termsAccepted) {
      setError('Please accept both the Privacy Policy and Terms and Conditions to complete registration.');
      return;
    }

    setSubmitting(true);
    try {
      await api.completeOnboarding({
        lifeSituation: lifeSituation as LifeSituation,
        selectedNeeds,
        location: location.trim(),
        education,
        preferredLanguage,
        workPreference,
        mainGoal: mainGoal.trim() || undefined,
        privacyAccepted,
        termsAccepted,
        pregnancyStage: lifeSituation === 'PREGNANT' && pregnancyStage ? pregnancyStage : undefined,
        expectedDeliveryDate: lifeSituation === 'PREGNANT' && expectedDeliveryDate ? expectedDeliveryDate : undefined,
        leaveStartDate: lifeSituation === 'MATERNITY_LEAVE' && leaveStartDate ? leaveStartDate : undefined,
        expectedReturnDate: lifeSituation === 'MATERNITY_LEAVE' && expectedReturnDate ? expectedReturnDate : undefined,
      });

      clearOnboardingDraft(user?.id);
      await refreshUser();
      await refreshDashboard();
      onCompleted();
    } catch (err: any) {
      setError(err.message || 'Failed to complete onboarding. Please verify your entries.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Stepper Indicator */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E9E4E5]">
        {[
          { num: 1, label: 'Account & OTP' },
          { num: 2, label: 'Situation' },
          { num: 3, label: 'Support Needs' },
          { num: 4, label: 'Preferences' },
          { num: 5, label: 'Review' },
        ].map((item) => {
          const isPast = item.num < step;
          const isCurrent = item.num === step;
          return (
            <div key={item.num} className="flex-1">
              <div
                className={`h-1.5 rounded-full transition-all ${
                  isPast ? 'bg-emerald-500' : isCurrent ? 'bg-[#A84F70]' : 'bg-slate-200'
                }`}
              />
              <span
                className={`text-[10px] mt-1 block truncate ${
                  isCurrent ? 'font-bold text-[#243B5A]' : isPast ? 'font-semibold text-emerald-700' : 'text-[#525666]'
                }`}
              >
                {item.num}. {item.label}
              </span>
            </div>
          );
        })}
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {step === 1 && (
        <AccountCreationStep
          onAccountCreated={(info) => {
            setAccountInfo(info);
            setStep(2);
          }}
        />
      )}

      {step === 2 && (
        <LifeSituationStep
          value={lifeSituation}
          onChange={setLifeSituation}
          pregnancyStage={pregnancyStage}
          onPregnancyStageChange={setPregnancyStage}
          expectedDeliveryDate={expectedDeliveryDate}
          onExpectedDeliveryDateChange={setExpectedDeliveryDate}
          leaveStartDate={leaveStartDate}
          onLeaveStartDateChange={setLeaveStartDate}
          expectedReturnDate={expectedReturnDate}
          onExpectedReturnDateChange={setExpectedReturnDate}
        />
      )}

      {step === 3 && (
        <SupportRequirementsStep
          selectedNeeds={selectedNeeds}
          onToggleNeed={handleToggleNeed}
        />
      )}

      {step === 4 && (
        <BasicPreferencesStep
          location={location}
          onLocationChange={setLocation}
          education={education}
          onEducationChange={setEducation}
          preferredLanguage={preferredLanguage}
          onPreferredLanguageChange={setPreferredLanguage}
          workPreference={workPreference}
          onWorkPreferenceChange={setWorkPreference}
          mainGoal={mainGoal}
          onMainGoalChange={setMainGoal}
        />
      )}

      {step === 5 && (
        <SignupReviewStep
          accountInfo={accountInfo}
          lifeSituation={lifeSituation as LifeSituation}
          selectedNeeds={selectedNeeds}
          location={location}
          education={education}
          preferredLanguage={preferredLanguage}
          workPreference={workPreference}
          mainGoal={mainGoal}
          privacyAccepted={privacyAccepted}
          onPrivacyChange={setPrivacyAccepted}
          termsAccepted={termsAccepted}
          onTermsChange={setTermsAccepted}
          onEditStep={(target) => setStep(target)}
        />
      )}

      {step > 1 && (
        <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between gap-3">
          {step > (initialStep > 1 ? 2 : 2) ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((s) => Math.max(2, s - 1));
              }}
              className="px-4 py-2.5 rounded-xl border border-[#E9E4E5] hover:bg-slate-50 text-xs font-bold text-[#243B5A] flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <span>Continue</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#D58AA0]" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleComplete}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#243B5A] to-[#A84F70] text-white text-xs font-bold flex items-center gap-2 shadow-md disabled:opacity-50"
            >
              {submitting ? (
                <span>Completing Registration...</span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Complete Registration</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
