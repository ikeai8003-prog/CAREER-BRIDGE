import { LifeSituation } from '../../../types';

/**
 * Unfinished onboarding answers, kept on this device only and per user. They may include health details, so they
 * are not sent to the server before the user accepts the privacy policy (step 5), and are cleared on completion,
 * on logout and after 7 days.
 */
export interface OnboardingDraft {
  step: number;
  lifeSituation: LifeSituation | '';
  pregnancyStage: string;
  expectedDeliveryDate: string;
  leaveStartDate: string;
  expectedReturnDate: string;
  selectedNeeds: string[];
  location: string;
  education: string;
  workPreference: string;
  mainGoal: string;
}

const PREFIX = 'cb_onboarding_draft_';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function saveOnboardingDraft(userId: string, draft: OnboardingDraft): void {
  try { localStorage.setItem(PREFIX + userId, JSON.stringify({ savedAt: Date.now(), draft })); } catch { /* storage blocked */ }
}

export function loadOnboardingDraft(userId?: string): OnboardingDraft | null {
  if (!userId) return null;
  try {
    const raw = JSON.parse(localStorage.getItem(PREFIX + userId) || 'null');
    if (!raw?.draft || Date.now() - raw.savedAt > MAX_AGE_MS) { clearOnboardingDraft(userId); return null; }
    const d = raw.draft as OnboardingDraft;
    return { ...d, step: Math.min(5, Math.max(2, Number(d.step) || 2)), selectedNeeds: Array.isArray(d.selectedNeeds) ? d.selectedNeeds : [] };
  } catch { return null; }
}

export function clearOnboardingDraft(userId?: string): void {
  if (!userId) return;
  try { localStorage.removeItem(PREFIX + userId); } catch { /* storage blocked */ }
}
