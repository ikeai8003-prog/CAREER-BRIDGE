import React from 'react';
import { X, Sparkles } from 'lucide-react';
import {
  LIFE_SITUATION_OPTIONS,
  SUPPORT_REQUIREMENT_OPTIONS,
  WORK_PREFERENCE_OPTIONS,
  EDUCATION_OPTIONS,
  LANGUAGE_OPTIONS,
} from '../../config/onboardingOptions';
import { SignupWizard } from './wizard/SignupWizard';

export {
  LIFE_SITUATION_OPTIONS,
  SUPPORT_REQUIREMENT_OPTIONS,
  WORK_PREFERENCE_OPTIONS,
  EDUCATION_OPTIONS,
  LANGUAGE_OPTIONS,
};

interface InitialExperienceOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleted?: () => void;
}

export const InitialExperienceOnboardingModal: React.FC<InitialExperienceOnboardingModalProps> = ({
  isOpen,
  onClose,
  onCompleted,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-[#E9E4E5] overflow-hidden flex flex-col max-h-[92vh]">
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shrink-0 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close onboarding"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#F8E8ED]" />
            <span>Complete Your Personalized Setup</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-white">
            Tailor Your CareerBridge Dashboard & Navigation
          </h2>
          <p className="text-xs text-white/80 mt-1">
            Finish selecting your life situation, support requirements, and preferences to unlock your personalized experience.
          </p>
        </div>

        <div className="p-5 sm:p-7 overflow-y-auto flex-1">
          <SignupWizard
            initialStep={2}
            onCompleted={() => {
              onClose();
              if (onCompleted) onCompleted();
            }}
          />
        </div>
      </div>
    </div>
  );
};
